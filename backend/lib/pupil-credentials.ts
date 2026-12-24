import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeSchoolCode, normalizeUsername, verifyPassword } from "./school-accounts";

/**
 * The check of a pupil's card (school code, username, password), shared by the pupil's sign-in (`schools/sign-in.ts`)
 * and a parent linking a child to the pupil (`matemo/school-link.ts`), so both count against the same tries: guessing
 * through one path is held back on the other too.
 *
 * Tries are held per school and username (and per school code, for codes tried at random): a few wrong ones, then a
 * pause. Kept in memory, so it starts again when the backend restarts; enough against a child's classmate, not a
 * sign-in service of its own. The password is only compared, never kept or logged.
 */

export const WINDOW_MS = 10 * 60 * 1000;
export const MAX_TRIES = 8;

const tries = new Map<string, { count: number; since: number }>();

function tooMany(key: string, now: number): boolean {
  const entry = tries.get(key);
  if (!entry || now - entry.since > WINDOW_MS) return false;
  return entry.count >= MAX_TRIES;
}

function missed(key: string, now: number): void {
  const entry = tries.get(key);
  if (!entry || now - entry.since > WINDOW_MS) tries.set(key, { count: 1, since: now });
  else entry.count++;
  if (tries.size > 50_000) tries.clear();
}

/** Only for tests. */
export const forgetTries = () => tries.clear();

export interface PupilCard {
  code: string;
  username: string;
  password: string;
}

/** Where the card's pupil is looked up; the caller's database. */
export interface PupilLookup {
  schoolByCode(code: string): Promise<{ id: string } | null>;
  pupil(schoolId: string, username: string): Promise<{ user_id: string; password_hash: string } | null>;
}

/** The card's pupil in the `schools` schema, through the calling service's client; `fail` answers a read error. */
export function schoolsLookup(schools: () => Pick<ReturnType<SupabaseClient["schema"]>, "from">, fail: (what: string, error: unknown) => never): PupilLookup {
  return {
    async schoolByCode(code) {
      const { data, error } = await schools().from("schools").select("id").eq("code", code).maybeSingle();
      if (error) fail("read_school", error);
      return data as { id: string } | null;
    },
    async pupil(schoolId, username) {
      const { data, error } = await schools().from("pupils").select("user_id, password_hash").eq("school_id", schoolId).eq("username", username).maybeSingle();
      if (error) fail("read_pupil", error);
      return data as { user_id: string; password_hash: string } | null;
    },
  };
}

export type CardCheck =
  | { ok: true; schoolId: string; pupilUserId: string }
  | { ok: false; error: "too_many_tries" | "wrong_credentials" };

export async function checkPupilCard(card: PupilCard, lookup: PupilLookup, now = Date.now()): Promise<CardCheck> {
  const schoolCode = normalizeSchoolCode(typeof card.code === "string" ? card.code : "");
  const name = normalizeUsername(typeof card.username === "string" ? card.username : "");
  const password = typeof card.password === "string" ? card.password : "";
  const pupilKey = `${schoolCode}/${name}`;
  if (tooMany(pupilKey, now) || tooMany(schoolCode, now)) return { ok: false, error: "too_many_tries" };
  const wrong = (): CardCheck => {
    missed(pupilKey, now);
    missed(schoolCode, now);
    return { ok: false, error: "wrong_credentials" };
  };
  if (!/^[A-Z2-9]{6}$/.test(schoolCode) || !name || name.length > 40 || !password || password.length > 100) return wrong();

  const school = await lookup.schoolByCode(schoolCode);
  if (!school) return wrong();
  const pupil = await lookup.pupil(school.id, name);
  if (!pupil || !(await verifyPassword(password.trim().toLowerCase(), pupil.password_hash))) return wrong();

  tries.delete(pupilKey);
  return { ok: true, schoolId: school.id, pupilUserId: pupil.user_id };
}

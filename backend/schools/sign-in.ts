import { api, APIError } from "encore.dev/api";
import { secret } from "encore.dev/config";
import { createCustomToken, parseServiceAccount } from "../lib/firebase-custom-token";
import { normalizeSchoolCode, normalizeUsername, schoolAuthId, verifyPassword } from "../lib/school-accounts";
import { failed, schoolsDb } from "./db";

/**
 * A pupil's sign-in: the school's code, the username and the password from the card. Answers a Firebase custom token,
 * like `/auth/speys`; the app signs in with it and from then on is an ordinary signed-in account (kind `school`).
 *
 * Guessing is held back per school and username (and per school code, for codes tried at random): a few wrong
 * tries, then a pause. Kept in memory, so it starts again when the backend restarts; enough against a child's
 * classmate, not a sign-in service of its own.
 */

const firebaseServiceAccount = secret("FirebaseServiceAccount");

const WINDOW_MS = 10 * 60 * 1000;
const MAX_TRIES = 8;
const tries = new Map<string, { count: number; since: number }>();

function tooMany(key: string): boolean {
  const entry = tries.get(key);
  if (!entry || Date.now() - entry.since > WINDOW_MS) return false;
  return entry.count >= MAX_TRIES;
}

function missed(key: string): void {
  const entry = tries.get(key);
  if (!entry || Date.now() - entry.since > WINDOW_MS) tries.set(key, { count: 1, since: Date.now() });
  else entry.count++;
  if (tries.size > 50_000) tries.clear();
}

interface SchoolSignInParams {
  code: string;
  username: string;
  password: string;
}

interface SchoolSignInResponse {
  /** Firebase custom token: `signInWithCustomToken`. */
  firebaseToken: string;
}

export const signInPupil = api(
  { expose: true, auth: false, method: "POST", path: "/auth/school" },
  async ({ code, username, password }: SchoolSignInParams): Promise<SchoolSignInResponse> => {
    const account = parseServiceAccount(firebaseServiceAccount());
    if (!account) throw APIError.unavailable("school_sign_in_not_configured");

    const schoolCode = normalizeSchoolCode(code);
    const name = normalizeUsername(username);
    const pupilKey = `${schoolCode}/${name}`;
    if (tooMany(pupilKey) || tooMany(schoolCode)) throw APIError.resourceExhausted("too_many_tries");
    const wrong = () => {
      missed(pupilKey);
      missed(schoolCode);
      return APIError.unauthenticated("wrong_credentials");
    };
    if (!/^[A-Z2-9]{6}$/.test(schoolCode) || !name || name.length > 40 || !password || password.length > 100) throw wrong();

    const { data: school, error } = await schoolsDb().from("schools").select("id").eq("code", schoolCode).maybeSingle();
    if (error) failed("read_school", error);
    if (!school) throw wrong();

    const { data: pupil, error: pupilError } = await schoolsDb()
      .from("pupils")
      .select("user_id, password_hash")
      .eq("school_id", school.id)
      .eq("username", name)
      .maybeSingle();
    if (pupilError) failed("read_pupil", pupilError);
    if (!pupil || !(await verifyPassword(password.trim().toLowerCase(), pupil.password_hash as string))) throw wrong();

    tries.delete(pupilKey);
    await schoolsDb().from("pupils").update({ last_sign_in_at: new Date().toISOString() }).eq("user_id", pupil.user_id);
    return { firebaseToken: createCustomToken(account, schoolAuthId(pupil.user_id as string)) };
  },
);

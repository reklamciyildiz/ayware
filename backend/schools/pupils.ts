import { api, APIError, type Query } from "encore.dev/api";
import { hashPassword, newPassword, pupilName, schoolAuthId, uniqueUsername } from "../lib/school-accounts";
import { cleanName } from "../lib/firebase";
import { failed, schoolsDb, usersTable } from "./db";
import { access, isUuid, seatsOf, type LicenceRow } from "./model";

/**
 * Pupils' accounts, opened by the school's team. A pupil is a `public.users` row of kind `school` (its Firebase user
 * `school:<id>`, made at its first sign-in) and a `schools.pupils` row: username, password hash, class. The password
 * is answered once, when it is made; the panel prints it on the pupil's card. Opening is held to the licence's seats.
 */

export interface Pupil {
  id: string;
  /** "Ali Y." */
  name: string;
  username: string;
  classId: string | null;
  createdAt: string;
  passwordSetAt: string;
  lastSignInAt: string | null;
}

/** A pupil just opened or given a new password: the only time the password is seen. */
export interface PupilWithPassword extends Pupil {
  password: string;
}

interface PupilRow {
  user_id: string;
  username: string;
  class_id: string | null;
  created_at: string;
  password_set_at: string;
  last_sign_in_at: string | null;
}

const PUPIL_COLUMNS = "user_id, username, class_id, created_at, password_set_at, last_sign_in_at";

async function names(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await usersTable().select("id, display_name").in("id", ids.slice(i, i + 200));
    if (error) failed("read_names", error);
    for (const u of data as { id: string; display_name: string | null }[]) out.set(u.id, u.display_name ?? "");
  }
  return out;
}

const toPupil = (row: PupilRow, name: string): Pupil => ({
  id: row.user_id,
  name,
  username: row.username,
  classId: row.class_id,
  createdAt: row.created_at,
  passwordSetAt: row.password_set_at,
  lastSignInAt: row.last_sign_in_at,
});

async function checkClass(schoolId: string, classId: string | null | undefined): Promise<string | null> {
  if (!classId) return null;
  if (!isUuid(classId)) throw APIError.notFound("class_not_found");
  const { data, error } = await schoolsDb().from("classes").select("id").eq("id", classId).eq("school_id", schoolId).maybeSingle();
  if (error) failed("read_class", error);
  if (!data) throw APIError.notFound("class_not_found");
  return classId;
}

interface ListParams {
  id: string;
  /** Only this class; `none` for pupils without one. */
  class?: Query<string>;
}

interface PupilList {
  pupils: Pupil[];
}

export const listPupils = api(
  { expose: true, auth: true, method: "GET", path: "/schools/:id/pupils" },
  async ({ id, class: classId }: ListParams): Promise<PupilList> => {
    await access(id);
    let query = schoolsDb().from("pupils").select(PUPIL_COLUMNS).eq("school_id", id);
    if (classId === "none") query = query.is("class_id", null);
    else if (classId) query = query.eq("class_id", classId);
    const { data, error } = await query.order("username");
    if (error) failed("read_pupils", error);
    const rows = data as PupilRow[];
    const shown = await names(rows.map((r) => r.user_id));
    const pupils = rows.map((r) => toPupil(r, shown.get(r.user_id) ?? r.username));
    pupils.sort((a, b) => a.name.localeCompare(b.name, "tr"));
    return { pupils };
  },
);

/** At most this many in one go (a class or two pasted at once). */
const MAX_AT_ONCE = 200;

interface AddParams {
  id: string;
  classId?: string | null;
  /** One pupil a line, as the teacher pasted the class list: "Ali Yılmaz". Only the first name and the surname's
   * initial are kept. */
  lines: string[];
}

interface AddedPupils {
  pupils: PupilWithPassword[];
}

export const addPupils = api(
  { expose: true, auth: true, method: "POST", path: "/schools/:id/pupils" },
  async ({ id, classId, lines }: AddParams): Promise<AddedPupils> => {
    await access(id);
    const parsed = lines.map(pupilName).filter((p) => p !== null);
    if (parsed.length === 0) throw APIError.invalidArgument("no_names");
    if (parsed.length > MAX_AT_ONCE) throw APIError.invalidArgument("too_many_at_once");
    const theClass = await checkClass(id, classId);

    const [licences, existing] = await Promise.all([
      schoolsDb().from("licences").select("*").eq("school_id", id),
      schoolsDb().from("pupils").select("username").eq("school_id", id),
    ]);
    if (licences.error) failed("read_licences", licences.error);
    if (existing.error) failed("read_pupils", existing.error);
    const seats = seatsOf(licences.data as LicenceRow[]);
    const taken = new Set((existing.data as { username: string }[]).map((p) => p.username));
    if (seats === 0) throw APIError.failedPrecondition("no_licence");
    if (taken.size + parsed.length > seats) {
      throw APIError.failedPrecondition("no_seats").withDetails({ seats, used: taken.size });
    }

    const added: PupilWithPassword[] = [];
    for (const p of parsed) {
      const username = uniqueUsername(p.username, taken);
      const password = newPassword();
      const userId = crypto.randomUUID();
      const opened = await usersTable().insert({
        id: userId,
        auth_id: schoolAuthId(userId),
        kind: "school",
        display_name: cleanName(p.displayName),
      });
      if (opened.error) failed("open_account", opened.error);
      const { data, error } = await schoolsDb()
        .from("pupils")
        .insert({ user_id: userId, school_id: id, class_id: theClass, username, password_hash: await hashPassword(password) })
        .select(PUPIL_COLUMNS)
        .single();
      if (error) {
        await usersTable().delete().eq("id", userId);
        failed("add_pupil", error);
      }
      added.push({ ...toPupil(data as PupilRow, p.displayName), password });
    }
    return { pupils: added };
  },
);

interface PupilParams {
  id: string;
  pupilId: string;
}

async function pupilRow(schoolId: string, pupilId: string): Promise<PupilRow> {
  if (!isUuid(pupilId)) throw APIError.notFound("pupil_not_found");
  const { data, error } = await schoolsDb().from("pupils").select(PUPIL_COLUMNS).eq("user_id", pupilId).eq("school_id", schoolId).maybeSingle();
  if (error) failed("read_pupil", error);
  if (!data) throw APIError.notFound("pupil_not_found");
  return data as PupilRow;
}

interface UpdateParams extends PupilParams {
  /** As shown: "Ali Y." */
  name?: string;
  classId?: string | null;
}

export const updatePupil = api(
  { expose: true, auth: true, method: "PUT", path: "/schools/:id/pupils/:pupilId" },
  async ({ id, pupilId, name, classId }: UpdateParams): Promise<Pupil> => {
    await access(id);
    await pupilRow(id, pupilId);
    if (name !== undefined) {
      const shown = cleanName(name);
      if (!shown || shown.length > 40) throw APIError.invalidArgument("invalid_name");
      const { error } = await usersTable().update({ display_name: shown }).eq("id", pupilId);
      if (error) failed("rename_pupil", error);
    }
    if (classId !== undefined) {
      const { error } = await schoolsDb().from("pupils").update({ class_id: await checkClass(id, classId) }).eq("user_id", pupilId);
      if (error) failed("move_pupil", error);
    }
    const row = await pupilRow(id, pupilId);
    return toPupil(row, (await names([pupilId])).get(pupilId) ?? row.username);
  },
);

/** "Şifremi unuttum" doesn't exist for pupils: the teacher makes a new one here and gives the new card. */
export const resetPupilPassword = api(
  { expose: true, auth: true, method: "POST", path: "/schools/:id/pupils/:pupilId/password" },
  async ({ id, pupilId }: PupilParams): Promise<PupilWithPassword> => {
    await access(id);
    await pupilRow(id, pupilId);
    const password = newPassword();
    const { error } = await schoolsDb()
      .from("pupils")
      .update({ password_hash: await hashPassword(password), password_set_at: new Date().toISOString() })
      .eq("user_id", pupilId);
    if (error) failed("reset_password", error);
    const row = await pupilRow(id, pupilId);
    return { ...toPupil(row, (await names([pupilId])).get(pupilId) ?? row.username), password };
  },
);

/** The pupil's account goes, with everything the apps kept for it (`on delete cascade`). */
export const removePupil = api(
  { expose: true, auth: true, method: "DELETE", path: "/schools/:id/pupils/:pupilId" },
  async ({ id, pupilId }: PupilParams): Promise<void> => {
    await access(id);
    await pupilRow(id, pupilId);
    const { error } = await usersTable().delete().eq("id", pupilId).eq("kind", "school");
    if (error) failed("remove_pupil", error);
  },
);

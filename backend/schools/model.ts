import { APIError } from "encore.dev/api";
import { requireCaller } from "../lib/auth";
import { failed, schoolsDb, usersTable } from "./db";

/**
 * What every endpoint of the service shares: who may do what in a school, and the school as the panel shows it.
 *
 * Roles: Ayware's admins (`public.users.role = 'admin'`) see and change every school, and alone sell it a licence;
 * a school's `manager` runs its team; `teacher` and `manager` both run its classes and pupils.
 */

export type MemberRole = "manager" | "teacher";
export type SchoolRole = "admin" | MemberRole;

export const MEMBER_ROLES: readonly MemberRole[] = ["manager", "teacher"];

export interface SchoolInfo {
  id: string;
  name: string;
  /** What pupils type next to their username. */
  code: string;
  city: string | null;
  createdAt: string;
}

export interface Licence {
  id: string;
  /** `matemo`. */
  app: string;
  /** What it opens in the app: `premium`. */
  entitlement: string;
  seats: number;
  /** `YYYY-MM-DD`, both days included. */
  startsOn: string;
  endsOn: string;
  note: string | null;
  createdAt: string;
  revokedAt: string | null;
  /** Today is within it and it wasn't taken back. */
  active: boolean;
}

export interface Member {
  userId: string;
  name: string | null;
  email: string | null;
  role: MemberRole;
  createdAt: string;
}

export interface Invite {
  id: string;
  email: string;
  role: MemberRole;
  createdAt: string;
}

export interface SchoolClass {
  id: string;
  name: string;
  grade: number | null;
  pupils: number;
  createdAt: string;
}

export interface SchoolSummary extends SchoolInfo {
  /** The caller's role in it. */
  role: SchoolRole;
  pupils: number;
  /** The active licences' seats, added up; 0 when none is active. */
  seats: number;
  /** The last day of the active licence that lasts longest; null when none is active. */
  licenceEndsOn: string | null;
  /** The last day of the licence that ran out most recently; null while one is active or none ever ran. */
  expiredOn: string | null;
  /** Pupils who signed in during the last seven days. */
  activePupils: number;
}

export interface SchoolDetail {
  school: SchoolInfo;
  role: SchoolRole;
  /** The caller's account. */
  me: string;
  pupils: number;
  seats: number;
  licences: Licence[];
  classes: SchoolClass[];
  members: Member[];
  invites: Invite[];
}

// ---------- rows ----------

interface SchoolRow {
  id: string;
  name: string;
  code: string;
  city: string | null;
  created_at: string;
}

export interface LicenceRow {
  id: string;
  school_id: string;
  app: string;
  entitlement: string;
  seats: number;
  starts_on: string;
  ends_on: string;
  note: string | null;
  created_at: string;
  revoked_at: string | null;
}

export const SCHOOL_COLUMNS = "id, name, code, city, created_at";

export const toSchool = (row: SchoolRow): SchoolInfo => ({
  id: row.id,
  name: row.name,
  code: row.code,
  city: row.city,
  createdAt: row.created_at,
});

/** Today in Turkey (the schools'), `YYYY-MM-DD`. */
export const today = () => new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const licenceActive = (row: LicenceRow, day = today()) => !row.revoked_at && row.starts_on <= day && day <= row.ends_on;

export const toLicence = (row: LicenceRow): Licence => ({
  id: row.id,
  app: row.app,
  entitlement: row.entitlement,
  seats: row.seats,
  startsOn: row.starts_on,
  endsOn: row.ends_on,
  note: row.note,
  createdAt: row.created_at,
  revokedAt: row.revoked_at,
  active: licenceActive(row),
});

/** The active licences' seats, added up (a second licence bought later adds pupils). */
export const seatsOf = (rows: LicenceRow[]) => rows.filter((r) => licenceActive(r)).reduce((sum, r) => sum + r.seats, 0);

// ---------- who may ----------

/** The caller's role in the school; refuses when they have none (or the school doesn't exist). */
export async function access(schoolId: string, need: "member" | "manager" | "admin" = "member"): Promise<{ userID: string; role: SchoolRole }> {
  const caller = requireCaller();
  if (!isUuid(schoolId)) throw APIError.notFound("school_not_found");
  if (caller.admin) {
    const { data, error } = await schoolsDb().from("schools").select("id").eq("id", schoolId).maybeSingle();
    if (error) failed("read_school", error);
    if (!data) throw APIError.notFound("school_not_found");
    return { userID: caller.userID, role: "admin" };
  }
  if (need === "admin") throw APIError.permissionDenied("not_admin");
  const { data, error } = await schoolsDb().from("members").select("role").eq("school_id", schoolId).eq("user_id", caller.userID).maybeSingle();
  if (error) failed("read_member", error);
  if (!data) throw APIError.notFound("school_not_found");
  const role = data.role as MemberRole;
  if (need === "manager" && role !== "manager") throw APIError.permissionDenied("managers_only");
  return { userID: caller.userID, role };
}

export const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

// ---------- the school as the panel shows it ----------

export async function loadDetail(schoolId: string, role: SchoolRole, me: string): Promise<SchoolDetail> {
  const db = schoolsDb();
  const [school, licences, classes, members, invites, pupils] = await Promise.all([
    db.from("schools").select(SCHOOL_COLUMNS).eq("id", schoolId).single(),
    db.from("licences").select("*").eq("school_id", schoolId).order("ends_on", { ascending: false }),
    db.from("classes").select("id, name, grade, created_at").eq("school_id", schoolId),
    db.from("members").select("user_id, role, created_at").eq("school_id", schoolId).order("created_at"),
    db.from("invites").select("id, email, role, created_at").eq("school_id", schoolId).order("created_at"),
    db.from("pupils").select("class_id").eq("school_id", schoolId),
  ]);
  for (const [what, r] of Object.entries({ school, licences, classes, members, invites, pupils })) {
    if (r.error) failed(`read_${what}`, r.error);
  }

  const memberRows = members.data as { user_id: string; role: MemberRole; created_at: string }[];
  const people = new Map<string, { display_name: string | null; email: string | null }>();
  if (memberRows.length > 0) {
    const { data, error } = await usersTable().select("id, display_name, email").in("id", memberRows.map((m) => m.user_id));
    if (error) failed("read_people", error);
    for (const u of data as { id: string; display_name: string | null; email: string | null }[]) people.set(u.id, u);
  }

  const pupilRows = pupils.data as { class_id: string | null }[];
  const perClass = new Map<string, number>();
  for (const p of pupilRows) if (p.class_id) perClass.set(p.class_id, (perClass.get(p.class_id) ?? 0) + 1);
  const licenceRows = licences.data as LicenceRow[];

  return {
    school: toSchool(school.data as SchoolRow),
    role,
    me,
    pupils: pupilRows.length,
    seats: seatsOf(licenceRows),
    licences: licenceRows.map(toLicence),
    classes: (classes.data as { id: string; name: string; grade: number | null; created_at: string }[])
      .map((c) => ({ id: c.id, name: c.name, grade: c.grade, pupils: perClass.get(c.id) ?? 0, createdAt: c.created_at }))
      .sort((a, b) => (a.grade ?? 99) - (b.grade ?? 99) || a.name.localeCompare(b.name, "tr")),
    members: memberRows.map((m) => ({
      userId: m.user_id,
      name: people.get(m.user_id)?.display_name ?? null,
      email: people.get(m.user_id)?.email ?? null,
      role: m.role,
      createdAt: m.created_at,
    })),
    invites: (invites.data as { id: string; email: string; role: MemberRole; created_at: string }[]).map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      createdAt: i.created_at,
    })),
  };
}

/** The list's rows: pupils, seats and licence end of each school. */
export async function summaries(rows: SchoolRow[], roles: Map<string, SchoolRole>): Promise<SchoolSummary[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [licences, pupils] = await Promise.all([
    schoolsDb().from("licences").select("*").in("school_id", ids),
    schoolsDb().from("pupils").select("school_id, last_sign_in_at").in("school_id", ids),
  ]);
  if (licences.error) failed("read_licences", licences.error);
  if (pupils.error) failed("read_pupils", pupils.error);
  const licenceRows = licences.data as LicenceRow[];
  const count = new Map<string, number>();
  const active = new Map<string, number>();
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  for (const p of pupils.data as { school_id: string; last_sign_in_at: string | null }[]) {
    count.set(p.school_id, (count.get(p.school_id) ?? 0) + 1);
    if (p.last_sign_in_at && Date.parse(p.last_sign_in_at) >= weekAgo) active.set(p.school_id, (active.get(p.school_id) ?? 0) + 1);
  }

  return rows.map((row) => {
    const own = licenceRows.filter((l) => l.school_id === row.id);
    const running = own.filter((l) => licenceActive(l));
    const ended = own.filter((l) => !l.revoked_at && l.ends_on < today());
    return {
      ...toSchool(row),
      role: roles.get(row.id) ?? "admin",
      pupils: count.get(row.id) ?? 0,
      seats: seatsOf(own),
      licenceEndsOn: running.length ? running.map((l) => l.ends_on).sort().at(-1)! : null,
      expiredOn: !running.length && ended.length ? ended.map((l) => l.ends_on).sort().at(-1)! : null,
      activePupils: active.get(row.id) ?? 0,
    };
  });
}

// ---------- checks on what comes in ----------

export function cleanText(value: string | null | undefined, max: number, code: string): string | null {
  const clean = value?.trim().replace(/\s+/g, " ") ?? "";
  if (clean.length > max) throw APIError.invalidArgument(code);
  return clean || null;
}

export function requireText(value: string | null | undefined, max: number, code: string): string {
  const clean = cleanText(value, max, code);
  if (!clean) throw APIError.invalidArgument(code);
  return clean;
}

export function checkRole(role: string): MemberRole {
  if (!MEMBER_ROLES.includes(role as MemberRole)) throw APIError.invalidArgument("invalid_role");
  return role as MemberRole;
}

export function checkGrade(grade: number | null | undefined): number | null {
  if (grade === null || grade === undefined) return null;
  if (!Number.isInteger(grade) || grade < 1 || grade > 12) throw APIError.invalidArgument("invalid_grade");
  return grade;
}

export function checkEmail(email: string): string {
  const clean = email.trim().toLowerCase();
  if (clean.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw APIError.invalidArgument("invalid_email");
  return clean;
}

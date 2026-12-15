import { api, APIError } from "encore.dev/api";
import { requireCaller } from "../lib/auth";
import { PG_UNIQUE_VIOLATION } from "../lib/supabase";
import { failed, schoolsDb, usersTable } from "./db";
import {
  access,
  checkEmail,
  checkGrade,
  checkRole,
  isUuid,
  loadDetail,
  requireText,
  SCHOOL_COLUMNS,
  summaries,
  type MemberRole,
  type SchoolDetail,
  type SchoolRole,
  type SchoolSummary,
} from "./model";

/**
 * The panel's side of a school, for its team (and Ayware's admins): the list of one's schools, a school, its team and
 * its classes. Pupils are in `pupils.ts`, what only Ayware does (opening a school, its licence) in `admin.ts`.
 */

interface SchoolList {
  schools: SchoolSummary[];
}

/**
 * The caller's schools; every school for Ayware's admins. Invitations to the caller's e-mail (verified: it comes from
 * Firebase or Speys only when it is) become memberships here, the first time they open the panel.
 */
export const listSchools = api(
  { expose: true, auth: true, method: "GET", path: "/schools" },
  async (): Promise<SchoolList> => {
    const caller = requireCaller();
    if (caller.admin) {
      const { data, error } = await schoolsDb().from("schools").select(SCHOOL_COLUMNS).order("created_at", { ascending: false });
      if (error) failed("read_schools", error);
      return { schools: await summaries(data, new Map()) };
    }

    await claimInvites(caller.userID);
    const { data: memberships, error } = await schoolsDb().from("members").select("school_id, role").eq("user_id", caller.userID);
    if (error) failed("read_memberships", error);
    const roles = new Map<string, SchoolRole>((memberships as { school_id: string; role: MemberRole }[]).map((m) => [m.school_id, m.role]));
    if (roles.size === 0) return { schools: [] };
    const { data, error: schoolsError } = await schoolsDb().from("schools").select(SCHOOL_COLUMNS).in("id", [...roles.keys()]).order("name");
    if (schoolsError) failed("read_schools", schoolsError);
    return { schools: await summaries(data, roles) };
  },
);

async function claimInvites(userID: string): Promise<void> {
  const { data: me, error } = await usersTable().select("email, kind").eq("id", userID).maybeSingle();
  if (error) failed("read_account", error);
  if (!me?.email || me.kind !== "personal") return;
  const { data: invites, error: invitesError } = await schoolsDb().from("invites").select("id, school_id, role").eq("email", me.email.toLowerCase());
  if (invitesError) failed("read_invites", invitesError);
  for (const invite of invites as { id: string; school_id: string; role: MemberRole }[]) {
    const added = await schoolsDb().from("members").insert({ school_id: invite.school_id, user_id: userID, role: invite.role });
    if (added.error && added.error.code !== PG_UNIQUE_VIOLATION) failed("claim_invite", added.error);
    await schoolsDb().from("invites").delete().eq("id", invite.id);
  }
}

interface SchoolParams {
  id: string;
}

export const getSchool = api(
  { expose: true, auth: true, method: "GET", path: "/schools/:id" },
  async ({ id }: SchoolParams): Promise<SchoolDetail> => {
    const { userID, role } = await access(id);
    return loadDetail(id, role, userID);
  },
);

// ---------- the team ----------

interface InviteParams extends SchoolParams {
  email: string;
  role: string;
}

/**
 * Adds someone to the school's team by e-mail. An account with that e-mail already signed in once: a member at once;
 * otherwise an invitation, kept until they first open the panel with it. Managers and Ayware's admins.
 */
export const inviteMember = api(
  { expose: true, auth: true, method: "POST", path: "/schools/:id/invites" },
  async ({ id, email, role }: InviteParams): Promise<SchoolDetail> => {
    const caller = await access(id, "manager");
    const address = checkEmail(email);
    const memberRole = checkRole(role);

    const { data: accounts, error } = await usersTable().select("id").eq("kind", "personal").ilike("email", address);
    if (error) failed("read_accounts", error);
    const found = accounts as { id: string }[];
    if (found.length > 0) {
      const rows = found.map((a) => ({ school_id: id, user_id: a.id, role: memberRole }));
      const { error: addError } = await schoolsDb().from("members").upsert(rows, { onConflict: "school_id,user_id" });
      if (addError) failed("add_member", addError);
    } else {
      const { error: inviteError } = await schoolsDb()
        .from("invites")
        .upsert({ school_id: id, email: address, role: memberRole }, { onConflict: "school_id,email" });
      if (inviteError) failed("invite", inviteError);
    }
    return loadDetail(id, caller.role, caller.userID);
  },
);

interface InviteIdParams extends SchoolParams {
  inviteId: string;
}

export const cancelInvite = api(
  { expose: true, auth: true, method: "DELETE", path: "/schools/:id/invites/:inviteId" },
  async ({ id, inviteId }: InviteIdParams): Promise<SchoolDetail> => {
    const caller = await access(id, "manager");
    if (!isUuid(inviteId)) throw APIError.notFound("invite_not_found");
    const { error } = await schoolsDb().from("invites").delete().eq("id", inviteId).eq("school_id", id);
    if (error) failed("cancel_invite", error);
    return loadDetail(id, caller.role, caller.userID);
  },
);

interface MemberParams extends SchoolParams {
  userId: string;
}

interface MemberRoleParams extends MemberParams {
  role: string;
}

/** A school keeps at least one manager: the last one can't step down or go. */
async function otherManagers(schoolId: string, userId: string): Promise<number> {
  const { count, error } = await schoolsDb()
    .from("members")
    .select("user_id", { count: "exact", head: true })
    .eq("school_id", schoolId)
    .eq("role", "manager")
    .neq("user_id", userId);
  if (error) failed("count_managers", error);
  return count ?? 0;
}

async function memberRole(schoolId: string, userId: string): Promise<MemberRole> {
  if (!isUuid(userId)) throw APIError.notFound("member_not_found");
  const { data, error } = await schoolsDb().from("members").select("role").eq("school_id", schoolId).eq("user_id", userId).maybeSingle();
  if (error) failed("read_member", error);
  if (!data) throw APIError.notFound("member_not_found");
  return data.role as MemberRole;
}

export const setMemberRole = api(
  { expose: true, auth: true, method: "PUT", path: "/schools/:id/members/:userId" },
  async ({ id, userId, role }: MemberRoleParams): Promise<SchoolDetail> => {
    const caller = await access(id, "manager");
    const next = checkRole(role);
    const current = await memberRole(id, userId);
    if (current === "manager" && next !== "manager" && caller.role !== "admin" && (await otherManagers(id, userId)) === 0) {
      throw APIError.failedPrecondition("last_manager");
    }
    const { error } = await schoolsDb().from("members").update({ role: next }).eq("school_id", id).eq("user_id", userId);
    if (error) failed("set_role", error);
    return loadDetail(id, caller.role, caller.userID);
  },
);

export const removeMember = api(
  { expose: true, auth: true, method: "DELETE", path: "/schools/:id/members/:userId" },
  async ({ id, userId }: MemberParams): Promise<SchoolDetail> => {
    const caller = await access(id, "manager");
    const current = await memberRole(id, userId);
    if (current === "manager" && caller.role !== "admin" && (await otherManagers(id, userId)) === 0) {
      throw APIError.failedPrecondition("last_manager");
    }
    const { error } = await schoolsDb().from("members").delete().eq("school_id", id).eq("user_id", userId);
    if (error) failed("remove_member", error);
    return loadDetail(id, caller.role, caller.userID);
  },
);

// ---------- classes ----------

interface ClassParams extends SchoolParams {
  name: string;
  grade?: number | null;
}

interface ClassIdParams extends SchoolParams {
  classId: string;
}

interface UpdateClassParams extends ClassIdParams {
  name: string;
  grade?: number | null;
}

export const addClass = api(
  { expose: true, auth: true, method: "POST", path: "/schools/:id/classes" },
  async ({ id, name, grade }: ClassParams): Promise<SchoolDetail> => {
    const caller = await access(id);
    const { error } = await schoolsDb()
      .from("classes")
      .insert({ school_id: id, name: requireText(name, 40, "invalid_name"), grade: checkGrade(grade) });
    if (error) failed("add_class", error);
    return loadDetail(id, caller.role, caller.userID);
  },
);

export const updateClass = api(
  { expose: true, auth: true, method: "PUT", path: "/schools/:id/classes/:classId" },
  async ({ id, classId, name, grade }: UpdateClassParams): Promise<SchoolDetail> => {
    const caller = await access(id);
    if (!isUuid(classId)) throw APIError.notFound("class_not_found");
    const { data, error } = await schoolsDb()
      .from("classes")
      .update({ name: requireText(name, 40, "invalid_name"), grade: checkGrade(grade) })
      .eq("id", classId)
      .eq("school_id", id)
      .select("id");
    if (error) failed("update_class", error);
    if (!data.length) throw APIError.notFound("class_not_found");
    return loadDetail(id, caller.role, caller.userID);
  },
);

/** The class goes; its pupils stay, without a class. */
export const removeClass = api(
  { expose: true, auth: true, method: "DELETE", path: "/schools/:id/classes/:classId" },
  async ({ id, classId }: ClassIdParams): Promise<SchoolDetail> => {
    const caller = await access(id);
    if (!isUuid(classId)) throw APIError.notFound("class_not_found");
    const { error } = await schoolsDb().from("classes").delete().eq("id", classId).eq("school_id", id);
    if (error) failed("remove_class", error);
    return loadDetail(id, caller.role, caller.userID);
  },
);

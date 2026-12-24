import { APIError } from "encore.dev/api";
import { type ChildOwner, parentOfChild } from "../lib/assignments";
import { requireCaller } from "../lib/auth";
import { savedProgress } from "../lib/progress-summary";
import { matemoDb, schoolsDb } from "./db";

/** What the parent's endpoints of a child share (`school-link.ts`, `assignments.ts`). */

export function failed(what: string, error: unknown): never {
  console.error(`[matemo] ${what} failed:`, error);
  throw APIError.internal(`${what}_failed`);
}

export const isUuid =(value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** The caller, when it is the parent holding the child (`lib/assignments.ts` → `parentOfChild`); refuses otherwise. */
export async function ownChild(childId: string): Promise<{ userID: string; kind: "personal" | "school"; child: ChildOwner }> {
  const caller = requireCaller();
  let child: ChildOwner | null = null;
  if (caller.kind === "personal" && isUuid(childId)) {
    const { data, error } = await matemoDb().from("children").select("id, user_id").eq("id", childId).eq("user_id", caller.userID).maybeSingle();
    if (error) failed("read_child", error);
    child = data as ChildOwner | null;
  }
  const verdict = parentOfChild(caller, child);
  if (verdict === "personal_account_required") throw APIError.permissionDenied(verdict);
  if (verdict === "child_not_found") throw APIError.notFound(verdict);
  return { userID: caller.userID, kind: caller.kind, child: child! };
}

export interface LinkedPupil {
  pupilUserId: string;
  schoolId: string;
  classId: string | null;
  linkedAt: string;
}

/** The school pupil the child is linked to, or null. */
export async function linkedPupil(childId: string): Promise<LinkedPupil | null> {
  const { data: link, error } = await matemoDb().from("child_links").select("pupil_user_id, created_at").eq("child_id", childId).maybeSingle();
  if (error) failed("read_link", error);
  if (!link) return null;
  const { data: pupil, error: pupilError } = await schoolsDb()
    .from("pupils")
    .select("school_id, class_id")
    .eq("user_id", link.pupil_user_id)
    .maybeSingle();
  if (pupilError) failed("read_pupil", pupilError);
  // The link goes with the pupil (on delete cascade); a missing row is a link already on its way out.
  if (!pupil) return null;
  return { pupilUserId: link.pupil_user_id, schoolId: pupil.school_id, classId: pupil.class_id, linkedAt: link.created_at };
}

/** The ids of the lessons an account's child has finished, out of its saved summary (a pupil's one child, a parent's given one). */
export async function finishedLessons(filter: { childId: string } | { userId: string }): Promise<string[]> {
  return (await savedOf(filter)).summary?.lessonIds ?? [];
}

/** An account's child's saved progress (summary and when), out of `child_states`; both null before its first save. */
export async function savedOf(filter: { childId: string } | { userId: string }) {
  const query = matemoDb().from("children").select("id, child_states(summary, updated_at)");
  const { data, error } = await ("childId" in filter ? query.eq("id", filter.childId) : query.eq("user_id", filter.userId).order("created_at").limit(1));
  if (error) failed("read_progress", error);
  return savedProgress((data as { child_states: unknown }[] | null)?.[0]?.child_states);
}

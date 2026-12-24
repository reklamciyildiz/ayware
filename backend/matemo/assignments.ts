import { api, APIError } from "encore.dev/api";
import {
  AssignmentInputError,
  type AssignmentRow,
  type ChildAssignment,
  checkDueOn,
  checkLessons,
  checkNote,
  childAssignments,
  parentMayRemove,
  pupilSees,
  toChildAssignment,
  turkeyToday,
} from "../lib/assignments";
import { requireCaller } from "../lib/auth";
import { schoolsDb } from "./db";
import { failed, finishedLessons, isUuid, linkedPupil, ownChild } from "./parent";

/**
 * Assignments in the app (`schools.assignments`, one table for a school's and a parent's; `lib/assignments.ts`).
 *
 * - A school pupil reads what its teacher gave it (`GET /matemo/assignments`): its class's and its whole school's
 *   open ones. The team writes them in the panel (`schools/assignments.ts`).
 * - A parent gives a child lessons (`POST|DELETE /matemo/children/:id/assignments`) and reads the child's list
 *   (`GET`): its own, and the school's when the child is linked to its school account (`school-link.ts`). Each says
 *   where it came from and which of its lessons are finished, on the account it belongs to.
 */

const COLUMNS = "id, school_id, child_id, class_id, lessons, due_on, note, created_at";
const SCHOOL_COLUMNS = "id, school_id, class_id, lessons, due_on, note, created_at";

export interface PupilAssignment {
  id: string;
  lessons: string[];
  dueOn: string | null;
  note: string | null;
  createdAt: string;
}

interface AssignmentList {
  assignments: PupilAssignment[];
}

export const listAssignments = api(
  { expose: true, auth: true, method: "GET", path: "/matemo/assignments" },
  async (): Promise<AssignmentList> => {
    const { userID, kind } = requireCaller();
    if (kind !== "school") return { assignments: [] };

    const { data: pupil, error } = await schoolsDb().from("pupils").select("school_id, class_id").eq("user_id", userID).maybeSingle();
    if (error) failed("read_pupil", error);
    if (!pupil) return { assignments: [] };
    const rows = await schoolRows(pupil.school_id);
    const day = turkeyToday();
    return {
      assignments: rows
        .filter((r) => pupilSees(r, pupil, day))
        .slice(0, 50)
        .map((r) => ({ id: r.id, lessons: r.lessons, dueOn: r.due_on, note: r.note, createdAt: r.created_at })),
    };
  },
);

/**
 * A school's newest Matemo assignments; which a pupil sees is filtered after (`pupilSees`). `child_id` is not read:
 * a school's row has none, and so the pupil's list keeps working on a database not yet given the shared table.
 */
async function schoolRows(schoolId: string): Promise<AssignmentRow[]> {
  // Filtered in code, not in the query: two `or`s in one request are not worth trusting.
  const { data, error } = await schoolsDb()
    .from("assignments")
    .select(SCHOOL_COLUMNS)
    .eq("school_id", schoolId)
    .eq("app", "matemo")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) failed("read_assignments", error);
  return (data as Omit<AssignmentRow, "child_id">[]).map((r) => ({ ...r, child_id: null }));
}

// ---------- a parent's ----------

interface ChildAssignmentList {
  assignments: ChildAssignment[];
}

export const listChildAssignments = api(
  { expose: true, auth: true, method: "GET", path: "/matemo/children/:id/assignments" },
  async ({ id }: { id: string }): Promise<ChildAssignmentList> => {
    await ownChild(id);
    const link = await linkedPupil(id);
    const [own, childLessons, school, pupilLessons] = await Promise.all([
      schoolsDb().from("assignments").select(COLUMNS).eq("child_id", id).order("created_at", { ascending: false }).limit(100),
      finishedLessons({ childId: id }),
      link ? schoolRows(link.schoolId) : Promise.resolve([] as AssignmentRow[]),
      link ? finishedLessons({ userId: link.pupilUserId }) : Promise.resolve([] as string[]),
    ]);
    if (own.error) failed("read_assignments", own.error);
    return {
      assignments: childAssignments({
        parentRows: own.data as AssignmentRow[],
        childLessons,
        schoolRows: school,
        pupil: link ? { school_id: link.schoolId, class_id: link.classId } : null,
        pupilLessons,
        day: turkeyToday(),
      }),
    };
  },
);

interface CreateParams {
  id: string;
  lessons: string[];
  /** `YYYY-MM-DD`, optional. */
  dueOn?: string | null;
  /** At most 200 characters. */
  note?: string | null;
}

/** The shared checks (`lib/assignments.ts`, the same as a school's), refused as `invalid_argument`. */
function checked<T>(check: () => T): T {
  try {
    return check();
  } catch (e) {
    if (e instanceof AssignmentInputError) throw APIError.invalidArgument(e.code);
    throw e;
  }
}

export const createChildAssignment = api(
  { expose: true, auth: true, method: "POST", path: "/matemo/children/:id/assignments" },
  async ({ id, lessons, dueOn, note }: CreateParams): Promise<ChildAssignment> => {
    const { userID } = await ownChild(id);
    const picked = checked(() => checkLessons(lessons));
    const due = checked(() => checkDueOn(dueOn));
    const text = checked(() => checkNote(note));

    const { data, error } = await schoolsDb()
      .from("assignments")
      .insert({ child_id: id, school_id: null, class_id: null, app: "matemo", lessons: picked, due_on: due, note: text, created_by: userID })
      .select(COLUMNS)
      .single();
    if (error) failed("create_assignment", error);
    return toChildAssignment(data as AssignmentRow, await finishedLessons({ childId: id }));
  },
);

export const deleteChildAssignment = api(
  { expose: true, auth: true, method: "DELETE", path: "/matemo/children/:id/assignments/:assignmentId" },
  async ({ id, assignmentId }: { id: string; assignmentId: string }): Promise<void> => {
    const caller = await ownChild(id);
    if (!isUuid(assignmentId)) throw APIError.notFound("assignment_not_found");
    const { data: row, error: readError } = await schoolsDb().from("assignments").select("school_id, child_id").eq("id", assignmentId).maybeSingle();
    if (readError) failed("read_assignment", readError);
    if (!parentMayRemove(caller, caller.child, row as Pick<AssignmentRow, "school_id" | "child_id"> | null)) {
      throw APIError.notFound("assignment_not_found");
    }
    const { data, error } = await schoolsDb().from("assignments").delete().eq("id", assignmentId).eq("child_id", id).is("school_id", null).select("id");
    if (error) failed("delete_assignment", error);
    if (!data?.length) throw APIError.notFound("assignment_not_found");
  },
);

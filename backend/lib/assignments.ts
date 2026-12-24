/**
 * Assignments, shared by a school and a parent (`schools.assignments`; migration `schools/3_shared_assignments`). A
 * row is either a school's (`school_id`, for one class or the whole school) or a parent's for one child (`child_id`),
 * never both. What comes in is checked here for both, and who may see or remove what is decided here, kept free of
 * Encore and tested on its own (`assignments.test.ts`).
 */

/** What a check refuses with: the endpoint answers it as `invalid_argument` with this code. */
export class AssignmentInputError extends Error {
  constructor(readonly code: "invalid_lessons" | "invalid_due" | "invalid_note") {
    super(code);
  }
}

/** Lesson ids are the app's (`g3_story_two_step`, `count_2`). Whether one exists is the app's to know. */
const LESSON_ID = /^[a-z0-9_]{1,60}$/;
export const MAX_LESSONS = 12;
export const MAX_NOTE = 200;

/** 1-12 distinct lesson ids, in the order given. */
export function checkLessons(lessons: unknown): string[] {
  if (!Array.isArray(lessons)) throw new AssignmentInputError("invalid_lessons");
  const picked = [...new Set(lessons)];
  if (picked.length === 0 || picked.length > MAX_LESSONS || !picked.every((l) => typeof l === "string" && LESSON_ID.test(l))) {
    throw new AssignmentInputError("invalid_lessons");
  }
  return picked as string[];
}

/** `YYYY-MM-DD` or nothing. */
export function checkDueOn(dueOn: unknown): string | null {
  if (!dueOn) return null;
  if (typeof dueOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || Number.isNaN(Date.parse(`${dueOn}T12:00:00Z`))) {
    throw new AssignmentInputError("invalid_due");
  }
  return dueOn;
}

/** Trimmed, at most 200 characters; empty is none. */
export function checkNote(note: unknown): string | null {
  const text = typeof note === "string" ? note.trim() : "";
  if (text.length > MAX_NOTE) throw new AssignmentInputError("invalid_note");
  return text || null;
}

// ---------- rows ----------

export interface AssignmentRow {
  id: string;
  school_id: string | null;
  child_id: string | null;
  class_id: string | null;
  lessons: string[];
  due_on: string | null;
  note: string | null;
  created_at: string;
}

export type AssignmentSource = "parent" | "school";

export const sourceOf = (row: Pick<AssignmentRow, "child_id">): AssignmentSource => (row.child_id ? "parent" : "school");

// ---------- who sees and removes what ----------

export interface Caller {
  userID: string;
  kind: "personal" | "school";
}

export interface ChildOwner {
  id: string;
  user_id: string;
}

/**
 * A child's own assignments (seeing them, giving one, taking one back) are its parent's alone: a personal account
 * holding the child. `not_found` for another's child (or none), so it says nothing of children that aren't yours.
 */
export function parentOfChild(caller: Caller, child: ChildOwner | null): "ok" | "personal_account_required" | "child_not_found" {
  if (caller.kind !== "personal") return "personal_account_required";
  if (!child || child.user_id !== caller.userID) return "child_not_found";
  return "ok";
}

/** The parent removes only what it gave this child; a school's assignment and another child's are not found. */
export function parentMayRemove(caller: Caller, child: ChildOwner | null, row: Pick<AssignmentRow, "school_id" | "child_id"> | null): boolean {
  if (parentOfChild(caller, child) !== "ok" || !row) return false;
  return row.school_id === null && row.child_id === child!.id;
}

/**
 * A school's assignment a pupil sees: its school's, for its class or the whole school, not past its day. A parent's
 * assignment (no school) is never a pupil's.
 */
export function pupilSees(row: Pick<AssignmentRow, "school_id" | "class_id" | "due_on">, pupil: { school_id: string; class_id: string | null }, day: string): boolean {
  if (row.school_id === null || row.school_id !== pupil.school_id) return false;
  return (row.class_id === null || row.class_id === pupil.class_id) && (row.due_on === null || row.due_on >= day);
}

// ---------- as a parent's app shows them ----------

export interface ChildAssignment {
  id: string;
  from: AssignmentSource;
  lessons: string[];
  dueOn: string | null;
  note: string | null;
  createdAt: string;
  /** Of `lessons`, those finished: on the child's own progress for a parent's, on the pupil's for a school's. */
  doneLessons: string[];
}

export function toChildAssignment(row: AssignmentRow, finished: readonly string[] | null | undefined): ChildAssignment {
  const done = new Set(finished ?? []);
  return {
    id: row.id,
    from: sourceOf(row),
    lessons: row.lessons,
    dueOn: row.due_on,
    note: row.note,
    createdAt: row.created_at,
    doneLessons: row.lessons.filter((l) => done.has(l)),
  };
}

/**
 * A child's list: what its parent gave (every one, the parent removes them) and, when it is linked to a school pupil,
 * what the pupil sees. Each is checked against its own account's progress: the two are never added together.
 */
export function childAssignments(input: {
  parentRows: AssignmentRow[];
  childLessons: readonly string[] | null | undefined;
  schoolRows: AssignmentRow[];
  pupil: { school_id: string; class_id: string | null } | null;
  pupilLessons: readonly string[] | null | undefined;
  day: string;
}): ChildAssignment[] {
  const own = input.parentRows.filter((r) => r.school_id === null).map((r) => toChildAssignment(r, input.childLessons));
  const pupil = input.pupil;
  const school = pupil ? input.schoolRows.filter((r) => pupilSees(r, pupil, input.day)).map((r) => toChildAssignment(r, input.pupilLessons)) : [];
  return [...own, ...school].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}

/** Today in Turkey, `YYYY-MM-DD`. */
export const turkeyToday = (now = Date.now()) => new Date(now + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

import { api, APIError } from "encore.dev/api";
import { failed, schoolsDb } from "./db";
import { access, isUuid } from "./model";

/**
 * Assignments: lessons a teacher gives a class (or the whole school) to finish, by a day. The team writes them here; a
 * pupil's app reads its own in the `matemo` service (`matemo/assignments.ts`). Who has finished is not kept: the panel
 * reads it from the pupils' progress (`progress.ts`).
 */

export interface Assignment {
  id: string;
  /** Null: the whole school. */
  classId: string | null;
  app: string;
  lessons: string[];
  dueOn: string | null;
  note: string | null;
  createdAt: string;
}

interface AssignmentRow {
  id: string;
  class_id: string | null;
  app: string;
  lessons: string[];
  due_on: string | null;
  note: string | null;
  created_at: string;
}

const COLUMNS = "id, class_id, app, lessons, due_on, note, created_at";

const toAssignment = (r: AssignmentRow): Assignment => ({
  id: r.id,
  classId: r.class_id,
  app: r.app,
  lessons: r.lessons,
  dueOn: r.due_on,
  note: r.note,
  createdAt: r.created_at,
});

/** Lesson ids are the app's (`g3_story_two_step`, `count_2`). Whether one exists is the app's to know. */
const LESSON_ID = /^[a-z0-9_]{1,60}$/;
const MAX_LESSONS = 12;

interface AssignmentList {
  assignments: Assignment[];
}

export const listAssignments = api(
  { expose: true, auth: true, method: "GET", path: "/schools/:id/assignments" },
  async ({ id }: { id: string }): Promise<AssignmentList> => {
    await access(id);
    const { data, error } = await schoolsDb().from("assignments").select(COLUMNS).eq("school_id", id).order("created_at", { ascending: false });
    if (error) failed("read_assignments", error);
    return { assignments: (data as AssignmentRow[]).map(toAssignment) };
  },
);

interface CreateParams {
  id: string;
  /** Empty for the whole school. */
  classId?: string | null;
  lessons: string[];
  /** `YYYY-MM-DD`, optional. */
  dueOn?: string | null;
  note?: string | null;
}

export const createAssignment = api(
  { expose: true, auth: true, method: "POST", path: "/schools/:id/assignments" },
  async ({ id, classId, lessons, dueOn, note }: CreateParams): Promise<Assignment> => {
    const caller = await access(id);

    if (!Array.isArray(lessons)) throw APIError.invalidArgument("invalid_lessons");
    const picked = [...new Set(lessons)];
    if (picked.length === 0 || picked.length > MAX_LESSONS || !picked.every((l) => typeof l === "string" && LESSON_ID.test(l))) {
      throw APIError.invalidArgument("invalid_lessons");
    }

    let theClass: string | null = null;
    if (classId) {
      if (!isUuid(classId)) throw APIError.notFound("class_not_found");
      const { data, error } = await schoolsDb().from("classes").select("id").eq("id", classId).eq("school_id", id).maybeSingle();
      if (error) failed("read_class", error);
      if (!data) throw APIError.notFound("class_not_found");
      theClass = classId;
    }

    let due: string | null = null;
    if (dueOn) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || Number.isNaN(Date.parse(`${dueOn}T12:00:00Z`))) throw APIError.invalidArgument("invalid_due");
      due = dueOn;
    }

    const text = typeof note === "string" ? note.trim() : "";
    if (text.length > 200) throw APIError.invalidArgument("invalid_note");

    const { data, error } = await schoolsDb()
      .from("assignments")
      .insert({ school_id: id, class_id: theClass, lessons: picked, due_on: due, note: text || null, created_by: caller.userID })
      .select(COLUMNS)
      .single();
    if (error) failed("create_assignment", error);
    return toAssignment(data as AssignmentRow);
  },
);

export const deleteAssignment = api(
  { expose: true, auth: true, method: "DELETE", path: "/schools/:id/assignments/:assignmentId" },
  async ({ id, assignmentId }: { id: string; assignmentId: string }): Promise<void> => {
    await access(id);
    if (!isUuid(assignmentId)) throw APIError.notFound("assignment_not_found");
    const { data, error } = await schoolsDb().from("assignments").delete().eq("id", assignmentId).eq("school_id", id).select("id");
    if (error) failed("delete_assignment", error);
    if (!data?.length) throw APIError.notFound("assignment_not_found");
  },
);

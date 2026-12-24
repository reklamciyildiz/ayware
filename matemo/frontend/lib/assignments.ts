/**
 * A school pupil's assignments (Ayware's `GET /matemo/assignments`: the open ones of its class and its school, written
 * by the teacher in Ayware's panel): lessons by id, a last day, a note. Shown on home as a short card and on
 * `/learn/assignments` as a list. Pure (assignments.test.ts); lib/assignments-store.ts asks the backend and keeps the
 * last list for when there is no connection.
 */

export interface Assignment {
  id: string;
  /** Who gave it: the parent (a child's list) or the school (a pupil's list, and a linked child's). */
  from: "parent" | "school";
  lessons: string[];
  /** `YYYY-MM-DD`, the last day; null: no last day. */
  dueOn: string | null;
  note: string | null;
  createdAt: string;
}

export interface AssignmentLesson {
  id: string;
  done: boolean;
}

export interface AssignmentRow {
  id: string;
  from: "parent" | "school";
  /** Only the lessons this app knows, in the teacher's order, each once. */
  lessons: AssignmentLesson[];
  dueOn: string | null;
  note: string | null;
  /** Every lesson of it finished. */
  done: boolean;
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The backend's answer, or the kept copy, checked field by field: anything odd is left out, not shown broken. */
export function parseAssignments(value: unknown): Assignment[] {
  const list = (value as { assignments?: unknown } | null)?.assignments;
  if (!Array.isArray(list)) return [];
  const out: Assignment[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const { id, from, lessons, dueOn, note, createdAt } = item as Record<string, unknown>;
    if (typeof id !== "string" || !Array.isArray(lessons)) continue;
    out.push({
      id,
      from: from === "parent" ? "parent" : "school",
      lessons: lessons.filter((lesson): lesson is string => typeof lesson === "string"),
      dueOn: typeof dueOn === "string" && DAY_PATTERN.test(dueOn) ? dueOn : null,
      note: typeof note === "string" && note.trim() ? note.trim() : null,
      createdAt: typeof createdAt === "string" ? createdAt : "",
    });
  }
  return out;
}

/**
 * What the pupil sees: lessons the app doesn't know are skipped (an older app, a lesson since removed), an assignment
 * left with none isn't shown. Unfinished ones first, the nearest last day first, no last day after; then the newest.
 */
export function assignmentRows(
  list: Assignment[],
  known: (lessonId: string) => boolean,
  finished: (lessonId: string) => boolean,
): AssignmentRow[] {
  const rows: (AssignmentRow & { createdAt: string })[] = [];
  for (const assignment of list) {
    const ids = [...new Set(assignment.lessons)].filter(known);
    if (ids.length === 0) continue;
    const lessons = ids.map((id) => ({ id, done: finished(id) }));
    rows.push({
      id: assignment.id,
      lessons,
      dueOn: assignment.dueOn,
      note: assignment.note,
      from: assignment.from,
      done: lessons.every((lesson) => lesson.done),
      createdAt: assignment.createdAt,
    });
  }
  rows.sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.dueOn ?? "9999-99-99").localeCompare(b.dueOn ?? "9999-99-99") ||
      b.createdAt.localeCompare(a.createdAt),
  );
  return rows.map(({ createdAt: _createdAt, ...row }) => row);
}

export interface AssignmentSummary {
  /** Lessons still to finish, over every assignment. */
  left: number;
  /** The nearest last day among the unfinished ones. */
  nextDue: string | null;
}

/** Home's card; null when there is nothing to show (then home shows nothing at all). */
export function assignmentSummary(rows: AssignmentRow[]): AssignmentSummary | null {
  if (rows.length === 0) return null;
  const open = rows.filter((row) => !row.done);
  const left = open.reduce((sum, row) => sum + row.lessons.filter((lesson) => !lesson.done).length, 0);
  const dues = open.map((row) => row.dueOn).filter((day): day is string => day !== null).sort();
  return { left, nextDue: dues[0] ?? null };
}

/** Today on this device, `YYYY-MM-DD`. */
export function localDay(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Days from `today` to `day` (both `YYYY-MM-DD`): 0 today, 1 tomorrow, negative past. */
export function daysUntil(day: string, today: string): number {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

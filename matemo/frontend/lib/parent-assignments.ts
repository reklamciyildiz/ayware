/**
 * What a parent gives a child and sees of its assignments (Ayware's `/matemo/children/:id/assignments`, the same table
 * as a school's; `backend/lib/assignments.ts`). The parent picks lessons of the child's grade, a last day and a note,
 * all but the lessons optional; the child sees them in Ödevlerim like a pupil's (lib/assignments.ts). Pure
 * (parent-assignments.test.ts); lib/parent-store.ts asks, the child page shows.
 */

import { daysUntil } from "./assignments";
import { LESSONS, topicsFor, type Topic } from "./learn/catalog";

/** As Ayware checks them (`MAX_LESSONS`, `MAX_NOTE`). */
export const MAX_LESSONS = 12;
export const MAX_NOTE = 200;

export type AssignmentSource = "parent" | "school";

export interface ChildAssignment {
  id: string;
  /** `parent`: this account gave it, it may take it back; `school`: the linked school's, only seen. */
  from: AssignmentSource;
  lessons: string[];
  dueOn: string | null;
  note: string | null;
  createdAt: string;
  /** Of `lessons`, those finished (on the child's progress for the parent's, on the school account's for the school's). */
  doneLessons: string[];
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);

/** One assignment of Ayware's answer, read field by field; null when it isn't one. */
export function parseChildAssignment(item: unknown): ChildAssignment | null {
  if (!item || typeof item !== "object") return null;
  const { id, from, lessons, dueOn, note, createdAt, doneLessons } = item as Record<string, unknown>;
  if (typeof id !== "string" || !Array.isArray(lessons)) return null;
  return {
    id,
    from: from === "parent" ? "parent" : "school",
    lessons: strings(lessons),
    dueOn: typeof dueOn === "string" && DAY.test(dueOn) ? dueOn : null,
    note: typeof note === "string" && note.trim() ? note.trim() : null,
    createdAt: typeof createdAt === "string" ? createdAt : "",
    doneLessons: strings(doneLessons),
  };
}

export function parseChildAssignments(value: unknown): ChildAssignment[] {
  const list = (value as { assignments?: unknown } | null)?.assignments;
  if (!Array.isArray(list)) return [];
  return list.map(parseChildAssignment).filter((a): a is ChildAssignment => a !== null);
}

export interface AssignmentLine {
  id: string;
  from: AssignmentSource;
  /** The lessons this app knows, in the given order, each once, with whether it is finished. */
  lessons: { id: string; done: boolean }[];
  doneCount: number;
  done: boolean;
  dueOn: string | null;
  note: string | null;
  /** Not finished and its last day has gone. */
  late: boolean;
}

/**
 * The parent's list: its own and the school's apart, unfinished first, then the nearest last day, then the newest.
 * Lessons the app doesn't know are left out; one with none left isn't shown.
 */
const knownLesson = (id: string): boolean => Object.hasOwn(LESSONS, id);

export function assignmentLines(list: ChildAssignment[], today: string, known: (id: string) => boolean = knownLesson): Record<AssignmentSource, AssignmentLine[]> {
  const out: Record<AssignmentSource, (AssignmentLine & { createdAt: string })[]> = { parent: [], school: [] };
  for (const a of list) {
    const done = new Set(a.doneLessons);
    const lessons = [...new Set(a.lessons)].filter(known).map((id) => ({ id, done: done.has(id) }));
    if (lessons.length === 0) continue;
    const doneCount = lessons.filter((l) => l.done).length;
    const finished = doneCount === lessons.length;
    out[a.from].push({
      id: a.id,
      from: a.from,
      lessons,
      doneCount,
      done: finished,
      dueOn: a.dueOn,
      note: a.note,
      late: !finished && a.dueOn !== null && daysUntil(a.dueOn, today) < 0,
      createdAt: a.createdAt,
    });
  }
  const order = (a: AssignmentLine & { createdAt: string }, b: AssignmentLine & { createdAt: string }) =>
    Number(a.done) - Number(b.done) ||
    (a.dueOn ?? "9999-99-99").localeCompare(b.dueOn ?? "9999-99-99") ||
    b.createdAt.localeCompare(a.createdAt);
  const strip = (rows: (AssignmentLine & { createdAt: string })[]) => rows.sort(order).map(({ createdAt: _c, ...row }) => row);
  return { parent: strip(out.parent), school: strip(out.school) };
}

/** The grade's topics with their lessons to pick from; a lesson in two topics is offered once, where it first comes. */
export function assignableTopics(grade: number): { topic: Topic; lessons: string[] }[] {
  const seen = new Set<string>();
  const out: { topic: Topic; lessons: string[] }[] = [];
  for (const topic of topicsFor(grade)) {
    const lessons = topic.lessons.filter((id) => knownLesson(id) && !seen.has(id));
    for (const id of lessons) seen.add(id);
    if (lessons.length) out.push({ topic, lessons });
  }
  return out;
}

export type AssignmentProblem = "noLessons" | "tooMany" | "pastDue" | "badDue" | "longNote";

export interface AssignmentDraft {
  lessons: string[];
  /** `YYYY-MM-DD` or empty. */
  dueOn: string;
  note: string;
}

/** What goes to Ayware, or what is wrong with it (checked as Ayware checks, and a last day not before today). */
export function assignmentBody(
  draft: AssignmentDraft,
  today: string,
): { ok: true; body: { lessons: string[]; dueOn: string | null; note: string | null } } | { ok: false; problem: AssignmentProblem } {
  const lessons = [...new Set(draft.lessons)];
  if (lessons.length === 0) return { ok: false, problem: "noLessons" };
  if (lessons.length > MAX_LESSONS) return { ok: false, problem: "tooMany" };
  const due = draft.dueOn.trim();
  if (due && (!DAY.test(due) || Number.isNaN(Date.parse(`${due}T12:00:00Z`)))) return { ok: false, problem: "badDue" };
  if (due && daysUntil(due, today) < 0) return { ok: false, problem: "pastDue" };
  const note = draft.note.trim();
  if (note.length > MAX_NOTE) return { ok: false, problem: "longNote" };
  return { ok: true, body: { lessons, dueOn: due || null, note: note || null } };
}

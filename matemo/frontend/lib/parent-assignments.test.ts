import { describe, expect, test } from "bun:test";
import { lessonsFor } from "./learn/catalog";
import { assignableTopics, assignmentBody, assignmentLines, MAX_LESSONS, parseChildAssignments, type ChildAssignment } from "./parent-assignments";

const item = (over: Partial<ChildAssignment> = {}): ChildAssignment => ({
  id: "a1",
  from: "parent",
  lessons: ["g3_third", "multiply"],
  dueOn: null,
  note: null,
  createdAt: "2026-12-20T10:00:00Z",
  doneLessons: [],
  ...over,
});

describe("reading Ayware's answer", () => {
  test("odd items are left out, odd fields cleaned", () => {
    const list = parseChildAssignments({
      assignments: [
        null,
        { id: 5 },
        { id: "x", from: "school", lessons: ["a", 3], dueOn: "yarın", note: "  ", createdAt: "t", doneLessons: ["a", null] },
      ],
    });
    expect(list).toEqual([{ id: "x", from: "school", lessons: ["a"], dueOn: null, note: null, createdAt: "t", doneLessons: ["a"] }]);
    expect(parseChildAssignments(null)).toEqual([]);
  });

  test("anything but the parent's own counts as the school's (never removable by mistake)", () => {
    expect(parseChildAssignments({ assignments: [{ id: "y", from: "?", lessons: [] }] })[0].from).toBe("school");
  });
});

describe("the parent's list", () => {
  const known = (id: string) => id !== "gone";

  test("own and school's apart, unfinished first, then the nearest day", () => {
    const lines = assignmentLines(
      [
        item({ id: "done", doneLessons: ["g3_third", "multiply"] }),
        item({ id: "late", dueOn: "2026-12-20" }),
        item({ id: "soon", dueOn: "2026-12-26" }),
        item({ id: "free" }),
        item({ id: "s", from: "school", lessons: ["g3_third"], doneLessons: ["g3_third"] }),
      ],
      "2026-12-24",
      known,
    );
    expect(lines.parent.map((l) => l.id)).toEqual(["late", "soon", "free", "done"]);
    expect(lines.parent[0].late).toBe(true);
    expect(lines.parent[1].late).toBe(false);
    expect(lines.parent[3]).toMatchObject({ done: true, doneCount: 2, late: false });
    expect(lines.school.map((l) => l.id)).toEqual(["s"]);
  });

  test("unknown lessons are left out; one left with none isn't shown", () => {
    const lines = assignmentLines([item({ lessons: ["gone", "g3_third", "g3_third"] }), item({ id: "b", lessons: ["gone"] })], "2026-12-24", known);
    expect(lines.parent).toHaveLength(1);
    expect(lines.parent[0].lessons).toEqual([{ id: "g3_third", done: false }]);
  });
});

describe("picking lessons", () => {
  test("every lesson of the grade, each once", () => {
    for (const grade of [1, 3, 8]) {
      const picked = assignableTopics(grade).flatMap((t) => t.lessons);
      expect(new Set(picked).size).toBe(picked.length);
      expect(picked.sort()).toEqual(lessonsFor(grade).map((l) => l.id).sort());
    }
  });
});

describe("what goes to Ayware", () => {
  const today = "2026-12-24";

  test("the lessons alone are enough", () => {
    expect(assignmentBody({ lessons: ["a", "a", "b"], dueOn: "", note: "  " }, today)).toEqual({
      ok: true,
      body: { lessons: ["a", "b"], dueOn: null, note: null },
    });
  });

  test("a last day from today on, a note trimmed", () => {
    expect(assignmentBody({ lessons: ["a"], dueOn: today, note: " Önce bunu " }, today)).toEqual({
      ok: true,
      body: { lessons: ["a"], dueOn: today, note: "Önce bunu" },
    });
  });

  test("what Ayware would refuse is said here", () => {
    expect(assignmentBody({ lessons: [], dueOn: "", note: "" }, today)).toEqual({ ok: false, problem: "noLessons" });
    const many = Array.from({ length: MAX_LESSONS + 1 }, (_, i) => `l${i}`);
    expect(assignmentBody({ lessons: many, dueOn: "", note: "" }, today)).toEqual({ ok: false, problem: "tooMany" });
    expect(assignmentBody({ lessons: ["a"], dueOn: "2026-12-23", note: "" }, today)).toEqual({ ok: false, problem: "pastDue" });
    expect(assignmentBody({ lessons: ["a"], dueOn: "24.12", note: "" }, today)).toEqual({ ok: false, problem: "badDue" });
    expect(assignmentBody({ lessons: ["a"], dueOn: "", note: "x".repeat(201) }, today)).toEqual({ ok: false, problem: "longNote" });
  });
});

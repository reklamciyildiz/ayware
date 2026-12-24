import { describe, expect, test } from "bun:test";
import { assignmentRows, assignmentSummary, daysUntil, localDay, parseAssignments, type Assignment } from "./assignments";

const a = (id: string, lessons: string[], dueOn: string | null, createdAt = "2026-12-01T10:00:00Z", note: string | null = null): Assignment => ({
  id,
  from: "school",
  lessons,
  dueOn,
  note,
  createdAt,
});

const known = new Set(["g3-a", "g3-b", "g3-c"]);
const isKnown = (id: string) => known.has(id);

describe("reading the backend's answer", () => {
  test("well formed assignments come through, odd fields are dropped", () => {
    const list = parseAssignments({
      assignments: [
        { id: "1", lessons: ["g3-a", 4, "g3-b"], dueOn: "2026-12-24", note: "  Sayfa 12  ", createdAt: "2026-12-20T08:00:00Z" },
        { id: "2", lessons: ["g3-c"], dueOn: "24.12.2026", note: "  ", createdAt: 5 },
        { id: 3, lessons: [] },
        null,
        { id: "4", lessons: "g3-a" },
      ],
    });
    expect(list).toEqual([
      { id: "1", from: "school", lessons: ["g3-a", "g3-b"], dueOn: "2026-12-24", note: "Sayfa 12", createdAt: "2026-12-20T08:00:00Z" },
      { id: "2", from: "school", lessons: ["g3-c"], dueOn: null, note: null, createdAt: "" },
    ]);
  });

  test("a child's list says who gave each (the parent's own, or the linked school's)", () => {
    const list = parseAssignments({ assignments: [{ id: "p", from: "parent", lessons: ["g3-a"] }, { id: "s", from: "school", lessons: ["g3-b"] }] });
    expect(list.map((x) => x.from)).toEqual(["parent", "school"]);
    expect(assignmentRows(list, isKnown, () => false).map((r) => r.from).sort()).toEqual(["parent", "school"]);
  });

  test("anything else is no assignments", () => {
    expect(parseAssignments(null)).toEqual([]);
    expect(parseAssignments({})).toEqual([]);
    expect(parseAssignments({ assignments: "x" })).toEqual([]);
  });
});

describe("what the pupil sees", () => {
  test("unknown lessons are skipped, an assignment left with none isn't shown, repeats are once", () => {
    const rows = assignmentRows([a("1", ["g9-zz", "g3-b", "g3-b", "g3-a"], null), a("2", ["g9-zz"], null)], isKnown, () => false);
    expect(rows).toHaveLength(1);
    expect(rows[0].lessons.map((l) => l.id)).toEqual(["g3-b", "g3-a"]);
  });

  test("finished lessons are marked; an assignment with all of them finished is done", () => {
    const done = new Set(["g3-a"]);
    const rows = assignmentRows([a("1", ["g3-a"], null), a("2", ["g3-a", "g3-b"], null)], isKnown, (id) => done.has(id));
    const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
    expect(byId["1"].done).toBe(true);
    expect(byId["2"].done).toBe(false);
    expect(byId["2"].lessons).toEqual([
      { id: "g3-a", done: true },
      { id: "g3-b", done: false },
    ]);
  });

  test("unfinished first, nearest last day first, no last day after them, then the newest", () => {
    const done = new Set(["g3-c"]);
    const rows = assignmentRows(
      [
        a("no-day-old", ["g3-a"], null, "2026-12-01T00:00:00Z"),
        a("finished", ["g3-c"], "2026-12-23"),
        a("later", ["g3-a"], "2026-12-30"),
        a("no-day-new", ["g3-b"], null, "2026-12-10T00:00:00Z"),
        a("sooner", ["g3-b"], "2026-12-24"),
      ],
      isKnown,
      (id) => done.has(id),
    );
    expect(rows.map((row) => row.id)).toEqual(["sooner", "later", "no-day-new", "no-day-old", "finished"]);
  });

  test("the teacher's note travels with the assignment", () => {
    const rows = assignmentRows([a("1", ["g3-a"], null, "", "Kesirleri tekrar et")], isKnown, () => false);
    expect(rows[0].note).toBe("Kesirleri tekrar et");
  });
});

describe("home's card", () => {
  test("no assignments: nothing on home", () => {
    expect(assignmentSummary([])).toBeNull();
    expect(assignmentSummary(assignmentRows([a("1", ["g9-zz"], null)], isKnown, () => false))).toBeNull();
  });

  test("lessons left over all assignments, the nearest last day of the unfinished", () => {
    const done = new Set(["g3-a"]);
    const rows = assignmentRows(
      [a("1", ["g3-a", "g3-b"], "2026-12-28"), a("2", ["g3-c"], null), a("3", ["g3-a"], "2026-12-24")],
      isKnown,
      (id) => done.has(id),
    );
    expect(assignmentSummary(rows)).toEqual({ left: 2, nextDue: "2026-12-28" });
  });

  test("all finished: still shown, nothing left", () => {
    const rows = assignmentRows([a("1", ["g3-a"], "2026-12-24")], isKnown, () => true);
    expect(assignmentSummary(rows)).toEqual({ left: 0, nextDue: null });
  });
});

describe("days", () => {
  test("days to the last day", () => {
    expect(daysUntil("2026-12-23", "2026-12-23")).toBe(0);
    expect(daysUntil("2026-12-24", "2026-12-23")).toBe(1);
    expect(daysUntil("2027-01-02", "2026-12-31")).toBe(2);
    expect(daysUntil("2026-12-22", "2026-12-23")).toBe(-1);
  });

  test("today on the device", () => {
    expect(localDay(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

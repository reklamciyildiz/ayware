import { describe, expect, it } from "vitest";
import {
  AssignmentInputError,
  type AssignmentRow,
  checkDueOn,
  checkLessons,
  checkNote,
  childAssignments,
  parentMayRemove,
  parentOfChild,
  pupilSees,
  sourceOf,
  turkeyToday,
} from "./assignments";

const row = (over: Partial<AssignmentRow>): AssignmentRow => ({
  id: "a",
  school_id: null,
  child_id: null,
  class_id: null,
  lessons: ["count_2"],
  due_on: null,
  note: null,
  created_at: "2026-12-20T10:00:00Z",
  ...over,
});

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof AssignmentInputError ? e.code : "other";
  }
  return null;
};

describe("checks shared by a school and a parent", () => {
  it("takes 1-12 distinct lesson ids", () => {
    expect(checkLessons(["count_2", "count_2", "g3_story_two_step"])).toEqual(["count_2", "g3_story_two_step"]);
    expect(code(() => checkLessons([]))).toBe("invalid_lessons");
    expect(code(() => checkLessons(Array.from({ length: 13 }, (_, i) => `l_${i}`)))).toBe("invalid_lessons");
    expect(checkLessons(Array.from({ length: 12 }, (_, i) => `l_${i}`))).toHaveLength(12);
    expect(code(() => checkLessons(["Count 2"]))).toBe("invalid_lessons");
    expect(code(() => checkLessons("count_2"))).toBe("invalid_lessons");
  });

  it("takes a day or none", () => {
    expect(checkDueOn(undefined)).toBeNull();
    expect(checkDueOn("")).toBeNull();
    expect(checkDueOn("2027-01-15")).toBe("2027-01-15");
    expect(code(() => checkDueOn("15.01.2027"))).toBe("invalid_due");
    expect(code(() => checkDueOn("2027-13-40"))).toBe("invalid_due");
  });

  it("keeps a note of at most 200 characters", () => {
    expect(checkNote("  Hafta sonuna  ")).toBe("Hafta sonuna");
    expect(checkNote("   ")).toBeNull();
    expect(checkNote(undefined)).toBeNull();
    expect(checkNote("a".repeat(200))).toHaveLength(200);
    expect(code(() => checkNote("a".repeat(201)))).toBe("invalid_note");
  });
});

describe("who may", () => {
  const parent = { userID: "p1", kind: "personal" as const };
  const pupil = { userID: "s1", kind: "school" as const };
  const child = { id: "c1", user_id: "p1" };

  it("lets only the parent holding the child", () => {
    expect(parentOfChild(parent, child)).toBe("ok");
    expect(parentOfChild(pupil, { id: "c1", user_id: "s1" })).toBe("personal_account_required");
    expect(parentOfChild({ userID: "p2", kind: "personal" }, child)).toBe("child_not_found");
    expect(parentOfChild(parent, null)).toBe("child_not_found");
  });

  it("lets the parent remove only what it gave this child", () => {
    expect(parentMayRemove(parent, child, { school_id: null, child_id: "c1" })).toBe(true);
    expect(parentMayRemove(parent, child, { school_id: "sc", child_id: null })).toBe(false);
    expect(parentMayRemove(parent, child, { school_id: null, child_id: "c2" })).toBe(false);
    expect(parentMayRemove(parent, child, null)).toBe(false);
    expect(parentMayRemove({ userID: "p2", kind: "personal" }, child, { school_id: null, child_id: "c1" })).toBe(false);
    expect(parentMayRemove(pupil, child, { school_id: null, child_id: "c1" })).toBe(false);
  });

  it("shows a pupil its school's open ones for its class or the whole school, never a parent's", () => {
    const me = { school_id: "sc", class_id: "k1" };
    const day = "2026-12-23";
    expect(pupilSees(row({ school_id: "sc" }), me, day)).toBe(true);
    expect(pupilSees(row({ school_id: "sc", class_id: "k1", due_on: day }), me, day)).toBe(true);
    expect(pupilSees(row({ school_id: "sc", class_id: "k2" }), me, day)).toBe(false);
    expect(pupilSees(row({ school_id: "sc", due_on: "2026-12-22" }), me, day)).toBe(false);
    expect(pupilSees(row({ school_id: "other" }), me, day)).toBe(false);
    expect(pupilSees(row({ child_id: "c1" }), me, day)).toBe(false);
  });
});

describe("a child's list", () => {
  it("says where each came from and checks each on its own account", () => {
    const list = childAssignments({
      parentRows: [row({ id: "p", child_id: "c1", lessons: ["count_2", "add_1"], created_at: "2026-12-21T00:00:00Z", due_on: "2026-12-01" })],
      childLessons: ["count_2"],
      schoolRows: [
        row({ id: "s", school_id: "sc", lessons: ["count_2", "sub_1"], created_at: "2026-12-22T00:00:00Z" }),
        row({ id: "x", school_id: "sc", class_id: "k2", created_at: "2026-12-22T00:00:00Z" }),
      ],
      pupil: { school_id: "sc", class_id: "k1" },
      pupilLessons: ["sub_1"],
      day: "2026-12-23",
    });
    expect(list.map((a) => [a.id, a.from, a.doneLessons])).toEqual([
      ["s", "school", ["sub_1"]],
      // A parent's stays in its list past its day: the parent removes it.
      ["p", "parent", ["count_2"]],
    ]);
    expect(sourceOf(row({ child_id: "c1" }))).toBe("parent");
    expect(sourceOf(row({ school_id: "sc" }))).toBe("school");
  });

  it("has no school's when the child isn't linked", () => {
    const list = childAssignments({
      parentRows: [],
      childLessons: null,
      schoolRows: [row({ school_id: "sc" })],
      pupil: null,
      pupilLessons: null,
      day: "2026-12-23",
    });
    expect(list).toEqual([]);
  });

  it("counts the day in Turkey", () => {
    expect(turkeyToday(Date.parse("2026-12-23T22:30:00Z"))).toBe("2026-12-24");
  });
});

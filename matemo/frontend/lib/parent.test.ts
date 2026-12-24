import { describe, expect, test } from "bun:test";
import { focusList, linkProblem, parseProgress, parseSchool, playedThisWeek, recentDays, shiftDay, splitDuration, timeTotals, weekStart } from "./parent";

const summary = (over: Record<string, unknown> = {}) => ({
  format: 1,
  grade: 3,
  stars: 42,
  lessonsDone: 5,
  lessonsStarted: 1,
  lessonIds: ["a", "b"],
  accuracy: 83,
  runs: 10,
  seconds: 900,
  games: {},
  focus: { fractions: 2, place: 3 },
  days: ["2026-12-20"],
  lastActiveAt: null,
  appSeconds: 4000,
  timeByDay: { "2026-12-24": 600, "2026-12-22": 1200, "2026-12-17": 2200 },
  ...over,
});

const answer = (over: Record<string, unknown> = {}) => ({ summary: summary(over), updatedAt: "2026-12-24T10:00:00Z" });

describe("reading Ayware's answer", () => {
  test("a child with no save has nothing to show", () => {
    expect(parseProgress({ summary: null, updatedAt: null })).toEqual({ summary: null, savedAt: null });
    expect(parseProgress(null)).toEqual({ summary: null, savedAt: null });
  });

  test("odd fields are left out, not shown broken", () => {
    const read = parseProgress(answer({ grade: 12, accuracy: 140, focus: { a: -1, b: 2 }, days: ["dün", "2026-12-20"], timeByDay: { x: 5, "2026-12-24": 60 } }));
    expect(read.summary).toMatchObject({ grade: null, accuracy: 100, focus: { b: 2 }, days: ["2026-12-20"], timeByDay: { "2026-12-24": 60 } });
    expect(read.savedAt).toBe(Date.parse("2026-12-24T10:00:00Z"));
  });

  test("a save from an app that keeps no time has no time", () => {
    const read = parseProgress(answer({ appSeconds: null, timeByDay: null }));
    expect(read.summary?.appSeconds).toBeNull();
    expect(read.summary?.timeByDay).toBeNull();
    expect(timeTotals(read.summary!, "2026-12-24")).toBeNull();
  });
});

describe("days", () => {
  test("the week starts on Monday", () => {
    expect(weekStart("2026-12-24")).toBe("2026-12-21"); // Thursday
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
    expect(weekStart("2026-12-27")).toBe("2026-12-21"); // Sunday
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  });

  test("played this week: by the day's path or by time in the app", () => {
    expect(playedThisWeek(parseProgress(answer()), "2026-12-24")).toBe(true);
    expect(playedThisWeek(parseProgress(answer({ timeByDay: { "2026-12-19": 60 }, days: ["2026-12-20"] })), "2026-12-24")).toBe(false);
    expect(playedThisWeek(parseProgress(answer({ timeByDay: {}, days: ["2026-12-21"] })), "2026-12-24")).toBe(true);
    expect(playedThisWeek({ summary: null, savedAt: null }, "2026-12-24")).toBeNull();
  });

  test("the last days, oldest first", () => {
    const days = recentDays(parseProgress(answer()).summary!, "2026-12-24", 7);
    expect(days.map((d) => d.day)).toEqual(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]);
    expect(days.filter((d) => d.played).map((d) => d.day)).toEqual(["2026-12-20", "2026-12-22", "2026-12-24"]);
  });
});

describe("time", () => {
  test("today, the last 7 days and all of it", () => {
    expect(timeTotals(parseProgress(answer()).summary!, "2026-12-24")).toEqual({ today: 600, week: 1800, total: 4000, since: "2026-12-17" });
  });

  test("with the summary's 90 days full, where the record began isn't known", () => {
    const byDay = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [shiftDay("2026-12-24", -i), 60]));
    expect(timeTotals(parseProgress(answer({ timeByDay: byDay, appSeconds: 9000 })).summary!, "2026-12-24")?.since).toBeNull();
  });

  test("a day not played today is zero, not missing", () => {
    expect(timeTotals(parseProgress(answer()).summary!, "2026-12-25")?.today).toBe(0);
  });

  test("hours and minutes", () => {
    expect(splitDuration(5100)).toEqual({ h: 1, m: 25 });
    expect(splitDuration(20)).toEqual({ h: 0, m: 1 });
    expect(splitDuration(0)).toEqual({ h: 0, m: 0 });
  });
});

describe("the school the child is linked to", () => {
  test("not linked is null", () => {
    expect(parseSchool({ school: null })).toBeNull();
    expect(parseSchool(null)).toBeNull();
    expect(parseSchool({ school: { name: "  " } })).toBeNull();
  });

  test("linked: the school, the class and the school account's own progress", () => {
    const read = parseSchool({
      school: { name: "Işık Koleji", className: "3-A", pupilName: "Ali Y.", linkedAt: "2026-12-20T09:00:00Z", progress: answer({ stars: 7 }), code: "GİZLİ" },
    });
    expect(read).toMatchObject({ name: "Işık Koleji", className: "3-A", pupilName: "Ali Y.", linkedAt: Date.parse("2026-12-20T09:00:00Z") });
    expect(read?.progress.summary?.stars).toBe(7);
    expect(read && "code" in read).toBe(false);
  });

  test("no class and no save yet", () => {
    const read = parseSchool({ school: { name: "Işık Koleji", className: null, pupilName: "Ali Y.", linkedAt: "x", progress: { summary: null, updatedAt: null } } });
    expect(read).toMatchObject({ className: null, linkedAt: null, progress: { summary: null, savedAt: null } });
  });

  test("why linking failed", () => {
    expect(linkProblem(400, "wrong_credentials")).toBe("wrong");
    expect(linkProblem(429, "too_many_tries")).toBe("tooMany");
    expect(linkProblem(0, "unreachable")).toBe("offline");
    expect(linkProblem(500, "link_school_failed")).toBe("failed");
  });
});

test("where the child got stuck, most first", () => {
  expect(focusList(parseProgress(answer({ focus: { order: 1, fractions: 3, place: 3 } })).summary!)).toEqual([
    { focus: "fractions", count: 3 },
    { focus: "place", count: 3 },
    { focus: "order", count: 1 },
  ]);
});

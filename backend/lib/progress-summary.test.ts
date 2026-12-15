import { describe, expect, it } from "vitest";
import { summarize } from "./progress-summary";

const doc = (values: Record<string, unknown>, times: Record<string, number> = {}) => ({
  format: 1,
  values: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === null ? null : JSON.stringify(v)])),
  times,
});

describe("summarize", () => {
  it("is empty for nothing", () => {
    for (const nothing of [null, undefined, 3, "x", {}, { values: 4 }]) {
      expect(summarize(nothing)).toEqual({
        format: 1,
        grade: null,
        stars: 0,
        lessonsDone: 0,
        lessonsStarted: 0,
        lessonIds: [],
        accuracy: null,
        runs: 0,
        seconds: 0,
        games: {},
        focus: {},
        days: [],
        lastActiveAt: null,
      });
    }
  });

  it("adds up the star book and reads the grade", () => {
    const s = summarize(doc({ "mm.grade": 3, "mm.stars": { "space.easy": 3, "daily.2026-12-14": 1, bad: "x", neg: -2 } }));
    expect(s.stars).toBe(4);
    expect(s.grade).toBe(3);
    expect(summarize(doc({ "mm.grade": 12 })).grade).toBeNull();
  });

  it("counts lessons, their accuracy and what the mistakes pointed at", () => {
    const s = summarize(
      doc({
        "mm.learn": {
          lessons: {
            a: { done: true, best: 80, last: { wrong: 2, focus: "fractions" } },
            b: { done: true, best: 100, last: { wrong: 0, focus: "place" } },
            c: { done: true, best: 60, last: { wrong: 1, focus: "fractions" } },
            d: { done: false, session: { stage: 1 } },
            e: { done: false },
          },
        },
      }),
    );
    expect(s.lessonsDone).toBe(3);
    expect(s.lessonsStarted).toBe(1);
    expect(s.lessonIds).toEqual(["a", "b", "c"]);
    expect(s.accuracy).toBe(80);
    expect(s.focus).toEqual({ fractions: 2 });
  });

  it("adds up each game's records and skips games never played", () => {
    const s = summarize(
      doc({
        "mm.space.records": { "mars.easy": { runs: 2, bestStars: 3, seconds: 100 }, "mars.hard": { runs: 1, bestStars: 1, seconds: 50.4 } },
        "mm.balloon.records": {},
        "mm.hunt.records": { "chapter1.easy": { runs: 1, bestStars: 2 } },
        "mm.space.run": { seed: 1 },
      }),
    );
    expect(s.games).toEqual({ space: { runs: 3, stars: 4, seconds: 150.4 }, hunt: { runs: 1, stars: 2, seconds: 0 } });
    expect(s.runs).toBe(4);
    expect(s.seconds).toBe(150);
  });

  it("lists the days with something done, newest first", () => {
    const s = summarize(
      doc({
        "mm.daily.history": [
          { day: "2026-12-10", stops: [{ game: null, count: 1, done: 1 }] },
          { day: "2026-12-12", stops: [{ game: "space", count: 1, done: 0 }] },
          { day: "2026-12-14", stops: [{ game: "space", count: 1, done: 1 }] },
          { day: "bad", stops: [{ done: 1 }] },
        ],
      }),
    );
    expect(s.days).toEqual(["2026-12-14", "2026-12-10"]);
  });

  it("takes the latest write as the last activity", () => {
    expect(summarize(doc({ "mm.grade": 2 }, { "mm.grade": 5, "mm.stars": 9, other: 0 })).lastActiveAt).toBe(9);
  });

  it("survives a record that is not JSON", () => {
    expect(summarize({ values: { "mm.stars": "{oops", "mm.learn": null } }).stars).toBe(0);
  });
});

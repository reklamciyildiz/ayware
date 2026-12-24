import { describe, expect, it } from "vitest";
import { savedProgress, storedSummary, summarize } from "./progress-summary";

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
        appSeconds: null,
        timeByDay: null,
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

  describe("app time", () => {
    it("adds up the days the app was open and lists them newest first", () => {
      const s = summarize(doc({ "mm.time": { "2026-12-20": 600, "2026-12-22": 125.6, "2026-12-21": 0 } }));
      expect(s.appSeconds).toBe(726);
      expect(s.timeByDay).toEqual({ "2026-12-22": 126, "2026-12-20": 600 });
      expect(Object.keys(s.timeByDay!)).toEqual(["2026-12-22", "2026-12-20"]);
    });

    it("leaves out broken values, negatives and more than a day", () => {
      const s = summarize(
        doc({
          "mm.time": {
            "2026-12-01": 100,
            "2026-12-02": -50,
            "2026-12-03": 86_401,
            "2026-12-04": 86_400,
            "2026-12-05": "300",
            "2026-12-06": null,
            "2026-12-07": { s: 1 },
            "2026-02-30": 100,
            "dün": 100,
            "2026-12-8": 100,
          },
        }),
      );
      expect(s.timeByDay).toEqual({ "2026-12-04": 86_400, "2026-12-01": 100 });
      expect(s.appSeconds).toBe(86_500);
    });

    it("keeps the newest 90 days and counts every day in the total", () => {
      const time: Record<string, number> = {};
      const start = Date.UTC(2026, 0, 1);
      for (let i = 0; i < 100; i += 1) time[new Date(start + i * 86_400_000).toISOString().slice(0, 10)] = 60;
      const s = summarize(doc({ "mm.time": time }));
      expect(s.appSeconds).toBe(6000);
      const days = Object.keys(s.timeByDay!);
      expect(days).toHaveLength(90);
      expect(days[0]).toBe("2026-04-10");
      expect(days[89]).toBe("2026-01-11");
    });

    it("is empty for a device without the record and leaves game time alone", () => {
      const s = summarize(doc({ "mm.space.records": { "mars.easy": { runs: 1, bestStars: 1, seconds: 90 } } }));
      expect(s.appSeconds).toBeNull();
      expect(s.timeByDay).toBeNull();
      expect(s.seconds).toBe(90);
      for (const broken of ["{oops", JSON.stringify([1, 2]), JSON.stringify(5)]) {
        const b = summarize({ values: { "mm.time": broken } });
        expect(b.appSeconds).toBeNull();
        expect(b.timeByDay).toBeNull();
      }
    });

    it("is zero, not empty, when the record holds nothing that counts", () => {
      const s = summarize(doc({ "mm.time": { "2026-12-01": -1 } }));
      expect(s.appSeconds).toBe(0);
      expect(s.timeByDay).toEqual({});
    });

    it("does not change game time when both are there", () => {
      const s = summarize(
        doc({ "mm.time": { "2026-12-22": 1000 }, "mm.space.records": { "mars.easy": { runs: 1, bestStars: 1, seconds: 90 } } }),
      );
      expect(s.seconds).toBe(90);
      expect(s.appSeconds).toBe(1000);
    });
  });
});

describe("storedSummary", () => {
  it("is null for what is not a summary", () => {
    for (const nothing of [null, undefined, 3, "x", {}, { format: 2 }, []]) expect(storedSummary(nothing)).toBeNull();
  });

  it("gives a summary saved before app time empty time fields and keeps the rest", () => {
    const old = { ...summarize(doc({ "mm.grade": 2, "mm.stars": { a: 3 } })) } as Record<string, unknown>;
    delete old.appSeconds;
    delete old.timeByDay;
    const s = storedSummary(old)!;
    expect(s.appSeconds).toBeNull();
    expect(s.timeByDay).toBeNull();
    expect(s.grade).toBe(2);
    expect(s.stars).toBe(3);
  });

  it("hands a new summary out as it is", () => {
    const fresh = summarize(doc({ "mm.time": { "2026-12-22": 300 } }));
    expect(storedSummary(fresh)).toEqual(fresh);
  });
});

describe("savedProgress", () => {
  const at = "2026-12-22T10:00:00.000Z";

  it("is null for a child with no save", () => {
    for (const none of [null, undefined, []]) expect(savedProgress(none)).toEqual({ summary: null, updatedAt: null });
  });

  it("is null when the save holds no summary", () => {
    // `{}` is the column's default: a state saved before summaries were kept.
    for (const summary of [null, {}]) expect(savedProgress({ summary, updated_at: at })).toEqual({ summary: null, updatedAt: null });
  });

  it("reads one row or a one-item list the same", () => {
    const summary = summarize(doc({ "mm.time": { "2026-12-22": 300 } }));
    for (const joined of [{ summary, updated_at: at }, [{ summary, updated_at: at }]]) {
      const p = savedProgress(joined);
      expect(p.updatedAt).toBe(at);
      expect(p.summary?.appSeconds).toBe(300);
    }
  });

  it("fills the time fields of an older save", () => {
    const old = { ...summarize(doc({ "mm.stars": { a: 2 } })) } as Record<string, unknown>;
    delete old.appSeconds;
    delete old.timeByDay;
    const p = savedProgress({ summary: old, updated_at: at });
    expect(p.summary).toMatchObject({ stars: 2, appSeconds: null, timeByDay: null });
  });
});

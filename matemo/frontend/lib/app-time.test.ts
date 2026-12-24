import { describe, expect, test } from "bun:test";
import { addAppTime, DAY_SECONDS, frontMs, KEEP_DAYS, readAppTime } from "./app-time";

describe("the kept record", () => {
  test("only real days with time in a day's range", () => {
    expect(readAppTime({ "2026-12-24": 61.4, "2026-12-23": -5, "dün": 30, "2026-12-22": "60", "2026-12-21": 0, "2026-12-20": DAY_SECONDS + 9 })).toEqual({
      "2026-12-24": 61,
      "2026-12-20": DAY_SECONDS,
    });
    expect(readAppTime(null)).toEqual({});
    expect(readAppTime([1, 2])).toEqual({});
  });
});

describe("adding", () => {
  test("adds to the day, never past a whole day", () => {
    const once = addAppTime({}, "2026-12-24", 90);
    expect(once).toEqual({ "2026-12-24": 90 });
    expect(addAppTime(once, "2026-12-24", 30)).toEqual({ "2026-12-24": 120 });
    expect(addAppTime({ "2026-12-24": DAY_SECONDS - 10 }, "2026-12-24", 60)).toEqual({ "2026-12-24": DAY_SECONDS });
  });

  test("nothing to add leaves it as it was", () => {
    const record = { "2026-12-24": 10 };
    expect(addAppTime(record, "2026-12-24", 0)).toBe(record);
    expect(addAppTime(record, "bugün", 5)).toBe(record);
    expect(addAppTime(record, "2026-12-24", Number.NaN)).toBe(record);
  });

  test("only the newest days stay", () => {
    let record = {};
    const start = Date.parse("2025-01-01T12:00:00Z");
    for (let i = 0; i < KEEP_DAYS + 5; i++) record = addAppTime(record, new Date(start + i * 86_400_000).toISOString().slice(0, 10), 10);
    const days = Object.keys(record).sort();
    expect(days.length).toBe(KEEP_DAYS);
    expect(days[0]).toBe("2025-01-06");
  });
});

describe("the clock", () => {
  test("counts the gap between two looks", () => {
    expect(frontMs(1000, 16_000, 15_000)).toBe(15_000);
  });

  test("a gap with the device asleep counts nothing, nor does a clock gone back", () => {
    expect(frontMs(0, 10 * 60_000, 15_000)).toBe(0);
    expect(frontMs(5000, 1000, 15_000)).toBe(0);
  });
});

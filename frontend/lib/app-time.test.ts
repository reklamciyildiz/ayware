import { describe, expect, it } from "bun:test";
import { appTime, dayBefore } from "./app-time";

const now = new Date(2026, 11, 24, 15, 0, 0);

describe("appTime", () => {
  it("adds up today, the last seven days and the total", () => {
    const summary = {
      appSeconds: 9000,
      timeByDay: {
        "2026-12-24": 600,
        "2026-12-20": 1200,
        "2026-12-18": 300, // the seventh day back: counted
        "2026-12-17": 4000, // eight days back: not in the week
        "2026-11-01": 2900,
      },
    };
    expect(appTime(summary, now)).toEqual({ today: 600, week: 2100, total: 9000 });
  });

  it("is not yet (null), never zero, when the fields are missing or empty", () => {
    expect(appTime(undefined, now)).toEqual({ today: null, week: null, total: null });
    expect(appTime({ appSeconds: null, timeByDay: null }, now)).toEqual({ today: null, week: null, total: null });
    expect(appTime({}, now)).toEqual({ today: null, week: null, total: null });
    expect(appTime({ appSeconds: 0, timeByDay: {} }, now)).toEqual({ today: null, week: null, total: null });
  });

  it("leaves today and the week out when the pupil was not in the app then", () => {
    expect(appTime({ appSeconds: 500, timeByDay: { "2026-12-01": 500 } }, now)).toEqual({ today: null, week: null, total: 500 });
  });

  it("does not use the time inside games", () => {
    expect(appTime({ seconds: 3600 } as never, now)).toEqual({ today: null, week: null, total: null });
  });

  it("ignores values that are not seconds", () => {
    expect(appTime({ appSeconds: 60, timeByDay: { "2026-12-24": Number.NaN, "2026-12-23": -5, "2026-12-22": 60 } }, now)).toEqual({ today: null, week: 60, total: 60 });
  });
});

describe("dayBefore", () => {
  it("crosses months and years", () => {
    expect(dayBefore(0, new Date(2027, 0, 2))).toBe("2027-01-02");
    expect(dayBefore(6, new Date(2027, 0, 2))).toBe("2026-12-27");
  });
});

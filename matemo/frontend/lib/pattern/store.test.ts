import { describe, expect, test } from "bun:test";
import type { LevelRecord } from "../game-store";
import { PATTERN_BOARD, upgradeRecords } from "./store";

const record = (bestStars: number, runs = 1): LevelRecord => ({ runs, bestStars, bestScore: 90, lastSeed: 5, seconds: 600 });

describe("pattern board", () => {
  test("a round of the whole forest, kept before rounds were worlds, counts for all five worlds", () => {
    const out = upgradeRecords({ "level-1": record(2, 3), "endless.1": record(0) });
    expect(out["level-1"]).toBeUndefined();
    expect(PATTERN_BOARD.places.map((p) => PATTERN_BOARD.best(out, p, 1))).toEqual([2, 2, 2, 2, 2]);
    expect(PATTERN_BOARD.endlessOpen(out, 1)).toBe(true);
    // Runs and time are counted once.
    expect(Object.values(out).reduce((n, r) => n + (r?.runs ?? 0), 0)).toBe(4);
    expect(Object.values(out).reduce((n, r) => n + (r?.seconds ?? 0), 0)).toBe(1200);
    expect(out["endless.1"]).toEqual(record(0));
  });

  test("a world played since keeps its better stars and its runs", () => {
    const out = upgradeRecords({ "level-0": record(1), "numbers.0": record(3, 2), "shapes.0": record(0, 4) });
    expect(out["numbers.0"]).toEqual(record(3, 2));
    expect(out["colors.0"]?.bestStars).toBe(1);
    expect(out["shapes.0"]?.bestStars).toBe(1);
    expect(out["shapes.0"]?.runs).toBe(4);
  });

  test("nothing to move: the same object", () => {
    const records = { "colors.0": record(3) };
    expect(upgradeRecords(records)).toBe(records);
  });
});

describe("the forest's worlds open in order", () => {
  test("the first is open; each next once the one before has a star, at any difficulty", () => {
    expect(PATTERN_BOARD.places.map((p) => PATTERN_BOARD.reached({}, p))).toEqual([true, false, false, false, false]);
    expect(PATTERN_BOARD.lastReached({})).toBe("colors");
    const records = { "colors.0": record(1), "shapes.2": record(2) };
    expect(PATTERN_BOARD.places.map((p) => PATTERN_BOARD.reached(records, p))).toEqual([true, true, true, false, false]);
    expect(PATTERN_BOARD.lastReached(records)).toBe("numbers");
  });

  test("the next goal is never a world that is shut", () => {
    const records = { "colors.0": record(3) };
    const goal = PATTERN_BOARD.next(records, "colors", 0);
    expect(goal.kind === "place" && PATTERN_BOARD.reached(records, goal.place)).toBe(true);
  });
});

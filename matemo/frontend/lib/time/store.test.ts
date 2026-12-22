import { describe, expect, test } from "bun:test";
import type { LevelRecord } from "../game-store";
import { TIME_BOARD, upgradeRecords } from "./store";

const record = (bestStars: number, runs = 1): LevelRecord => ({ runs, bestStars, bestScore: 90, lastSeed: 5, seconds: 600 });

describe("time board", () => {
  test("a round of the whole tower, kept before rounds were worlds, counts for all five worlds", () => {
    const out = upgradeRecords({ "level-2": record(3, 4), "endless.2": record(0) });
    expect(out["level-2"]).toBeUndefined();
    expect(TIME_BOARD.places.map((p) => TIME_BOARD.best(out, p, 2))).toEqual([3, 3, 3, 3, 3]);
    expect(TIME_BOARD.endlessOpen(out, 2)).toBe(true);
    // Runs and time are counted once.
    expect(Object.values(out).reduce((n, r) => n + (r?.runs ?? 0), 0)).toBe(5);
    expect(out["endless.2"]).toEqual(record(0));
  });

  test("a world played since keeps its better stars and its runs", () => {
    const out = upgradeRecords({ "level-0": record(1), "train.0": record(3, 2) });
    expect(out["train.0"]).toEqual(record(3, 2));
    expect(out["clock.0"]?.bestStars).toBe(1);
  });

  test("nothing to move: the same object", () => {
    const records = { "clock.0": record(3) };
    expect(upgradeRecords(records)).toBe(records);
  });
});

describe("the tower's worlds open in order", () => {
  test("the first is open; each next once the one before has a star, at any difficulty", () => {
    expect(TIME_BOARD.places.map((p) => TIME_BOARD.reached({}, p))).toEqual([true, false, false, false, false]);
    expect(TIME_BOARD.lastReached({})).toBe("clock");
    const records = { "clock.0": record(1), "read.2": record(2) };
    expect(TIME_BOARD.places.map((p) => TIME_BOARD.reached(records, p))).toEqual([true, true, true, false, false]);
    expect(TIME_BOARD.lastReached(records)).toBe("train");
  });

  test("the next goal is never a world that is shut", () => {
    const records = { "clock.0": record(3) };
    const goal = TIME_BOARD.next(records, "clock", 0);
    expect(goal.kind === "place" && TIME_BOARD.reached(records, goal.place)).toBe(true);
  });
});

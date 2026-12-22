import { describe, expect, test } from "bun:test";
import type { LevelRecord } from "../game-store";
import { HUNT_BOARD, upgradeRecords } from "./store";

const record = (bestStars: number, runs = 1): LevelRecord => ({ runs, bestStars, bestScore: 90, lastSeed: 5, seconds: 600 });

describe("hunt board", () => {
  test("a round of the whole hunt, kept before rounds were chapters, counts for all four chapters", () => {
    const out = upgradeRecords({ "level-1": record(2, 3), "endless.1": record(0) });
    expect(out["level-1"]).toBeUndefined();
    expect(HUNT_BOARD.places.map((p) => HUNT_BOARD.best(out, p, 1))).toEqual([2, 2, 2, 2]);
    expect(HUNT_BOARD.endlessOpen(out, 1)).toBe(true);
    // Runs and time are counted once.
    expect(Object.values(out).reduce((n, r) => n + (r?.runs ?? 0), 0)).toBe(4);
    expect(out["endless.1"]).toEqual(record(0));
  });

  test("a chapter played since keeps its better stars and its runs", () => {
    const out = upgradeRecords({ "level-0": record(1), "chapter2.0": record(3, 2) });
    expect(out["chapter2.0"]).toEqual(record(3, 2));
    expect(out["chapter1.0"]?.bestStars).toBe(1);
  });

  test("nothing to move: the same object", () => {
    const records = { "chapter1.0": record(3) };
    expect(upgradeRecords(records)).toBe(records);
  });
});

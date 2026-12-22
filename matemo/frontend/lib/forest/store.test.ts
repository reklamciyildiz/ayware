import { describe, expect, test } from "bun:test";
import type { LevelRecord } from "../game-store";
import { FOREST_BOARD, upgradeRecords } from "./store";

const record = (bestStars: number, runs = 1): LevelRecord => ({ runs, bestStars, bestScore: 90, lastSeed: 5, seconds: 600 });

describe("forest board", () => {
  test("a round of the whole forest, kept before rounds were stages, counts for all four stages", () => {
    const out = upgradeRecords({ "level-1": record(2, 3), "endless.1": record(0) });
    expect(out["level-1"]).toBeUndefined();
    expect(FOREST_BOARD.places.map((p) => FOREST_BOARD.best(out, p, 1))).toEqual([2, 2, 2, 2]);
    expect(FOREST_BOARD.endlessOpen(out, 1)).toBe(true);
    expect(Object.values(out).reduce((n, r) => n + (r?.runs ?? 0), 0)).toBe(4);
  });

  test("the stages open in order, the road through the forest", () => {
    expect(FOREST_BOARD.places.map((p) => FOREST_BOARD.reached({}, p))).toEqual([true, false, false, false]);
    expect(FOREST_BOARD.lastReached({ "bridge.2": record(1) })).toBe("leaves");
  });
});

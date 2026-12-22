import { describe, expect, test } from "bun:test";
import type { LevelRecord } from "../game-store";
import { BEACH_BOARD, TEMPLE_BOARD } from "./classic-board";
import { CLASSIC_LEVELS, upgradeBeach, upgradeTemple } from "./classic-store";

const record = (bestStars: number, runs = 1): LevelRecord => ({ runs, bestStars, bestScore: 90, lastSeed: 5, seconds: 600 });
const runs = (records: Partial<Record<string, LevelRecord>>) => Object.values(records).reduce((n, r) => n + (r?.runs ?? 0), 0);

describe("classic boards", () => {
  test("a round of the whole cove, kept before rounds were stages, counts for all five stages", () => {
    const out = upgradeBeach({ "beach-1": record(2, 3), "endless.1": record(0) });
    expect(out["beach-1"]).toBeUndefined();
    expect(BEACH_BOARD.places.map((p) => BEACH_BOARD.best(out, p, 1))).toEqual([2, 2, 2, 2, 2]);
    expect(BEACH_BOARD.endlessOpen(out, 1)).toBe(true);
    // Runs and time are counted once.
    expect(runs(out)).toBe(4);
  });

  test("a round of the whole temple counts for its four rooms; a room played since keeps its better stars", () => {
    const out = upgradeTemple({ "temple-0": record(1), "gate.0": record(3, 2) });
    expect(TEMPLE_BOARD.places.map((p) => TEMPLE_BOARD.best(out, p, 0))).toEqual([1, 1, 3, 1]);
    expect(out["gate.0"]).toEqual(record(3, 2));
    const records = { "mosaic.0": record(3) };
    expect(upgradeTemple(records)).toBe(records);
  });

  test("the stages and rooms open in order; every one is a level of Sayı Avı", () => {
    expect(BEACH_BOARD.places.map((p) => BEACH_BOARD.reached({}, p))).toEqual([true, false, false, false, false]);
    expect(TEMPLE_BOARD.lastReached({ "mosaic.2": record(1) })).toBe("pillars");
    expect(CLASSIC_LEVELS).toBe(5 * 3 + 4 * 3);
  });
});

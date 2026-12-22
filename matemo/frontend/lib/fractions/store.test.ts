import { describe, expect, test } from "bun:test";
import type { LevelRecord } from "../game-store";
import { FRACTIONS_BOARD, upgradeRecords } from "./store";

const record = (bestStars: number, runs = 1): LevelRecord => ({ runs, bestStars, bestScore: 90, lastSeed: 5, seconds: 600 });

describe("fraction crystals board", () => {
  test("a round of all four kinds, kept before rounds were kinds (and the Kotlin app's), counts for each", () => {
    const out = upgradeRecords({ "level-1": record(2, 3), "endless.1": record(0) });
    expect(out["level-1"]).toBeUndefined();
    expect(FRACTIONS_BOARD.places.map((p) => FRACTIONS_BOARD.best(out, p, 1))).toEqual([2, 2, 2, 2]);
    expect(FRACTIONS_BOARD.endlessOpen(out, 1)).toBe(true);
    const kinds = FRACTIONS_BOARD.places.map((p) => out[FRACTIONS_BOARD.key(p, 1)]);
    expect(kinds.reduce((n, r) => n + (r?.runs ?? 0), 0)).toBe(3);
    expect(kinds.reduce((n, r) => n + (r?.seconds ?? 0), 0)).toBe(600);
    expect(out["endless.1"]).toEqual(record(0));
  });

  test("a kind played since keeps its better stars and its runs", () => {
    const out = upgradeRecords({ "level-0": record(1), "compare.0": record(3, 2) });
    expect(out["compare.0"]).toEqual(record(3, 2));
    expect(out["fill.0"]?.bestStars).toBe(1);
  });

  test("the kinds open in order, each once the one before has a star at any difficulty", () => {
    expect(FRACTIONS_BOARD.places.map((p) => FRACTIONS_BOARD.reached({}, p))).toEqual([true, false, false, false]);
    const records = { "fill.0": record(1), "bridge.2": record(2) };
    expect(FRACTIONS_BOARD.places.map((p) => FRACTIONS_BOARD.reached(records, p))).toEqual([true, true, true, false]);
  });
});

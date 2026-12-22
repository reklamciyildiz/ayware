import { describe, expect, test } from "bun:test";
import { endlessLevel, makeBoard, placeKey, tieredStarKey, upgradePlaces } from "./board";

const rec = (bestStars: number, runs = 1, bestScore = 0) => ({ bestStars, runs, bestScore, lastSeed: 1 });

describe("board", () => {
  const board = makeBoard(["a", "b"] as const, [0, 1, 2] as const, placeKey);

  test("sizes", () => {
    expect(board.total).toBe(18);
    expect(board.perTier).toBe(6);
  });

  test("a difficulty's endless round opens once its places are finished, and says so once", () => {
    const one = { "a.0": rec(1) };
    expect(board.endlessOpen(one, 0)).toBe(false);
    const both = { ...one, "b.0": rec(2) };
    expect(board.endlessOpen(both, 0)).toBe(true);
    expect(board.justOpened(both, "b", 0)).toBe(true);
    expect(board.justOpened({ ...both, "b.0": rec(3, 2) }, "b", 0)).toBe(false);
  });

  test("the next difficulty once one is full; the record of an endless round", () => {
    const full = { "a.0": rec(3), "b.0": rec(3) };
    expect(board.nextTier(full, 0)).toBe(1);
    expect(board.nextTier({ "a.0": rec(3) }, 0)).toBeUndefined();
    expect(board.farthest({ [endlessLevel(1)]: rec(0, 4, 17) }, 1)).toBe(17);
  });

  test("a game with one round per difficulty", () => {
    const round = makeBoard(["round"] as const, [0, 1, 2] as const, (_, d) => `level-${d}`);
    expect(round.total).toBe(9);
    expect(round.endlessOpen({ "level-0": rec(1) }, 0)).toBe(true);
    expect(round.next({ "level-0": rec(3) }, "round", 0)).toEqual({ kind: "tier", place: "round", tier: 1, done: 0 });
  });

  test("old keys and star keys", () => {
    expect(upgradePlaces(["a"], { a: rec(2) })).toEqual({ "a.0": rec(2) });
    expect(tieredStarKey("k", 0)).toBe("k");
    expect(tieredStarKey("k", 2)).toBe("k.tier2");
  });
});

import { describe, expect, test } from "bun:test";
import { BOARD_STARS, boardStars, endlessOpen, finishedIn, nextGoal, spaceLevel, tierStars, upgradeRecords } from "./board";

const full = (stars = 3) => ({ bestStars: stars, runs: 1, bestScore: 0, lastSeed: 1 });

describe("space board", () => {
  test("every galaxy at every difficulty, three stars each", () => {
    expect(BOARD_STARS).toBe(45);
  });

  test("stars count per difficulty", () => {
    const records = { [spaceLevel("terra", 0)]: full(), [spaceLevel("terra", 1)]: full(2) };
    expect(tierStars(records, 0)).toBe(3);
    expect(tierStars(records, 1)).toBe(2);
    expect(boardStars(records)).toBe(5);
  });

  test("the next goal: same galaxy, then the next one, then the next difficulty, then all", () => {
    expect(nextGoal({ "terra.0": full(2) }, "terra", 0)).toEqual({ kind: "again", place: "terra", tier: 0 });
    expect(nextGoal({ "terra.0": full() }, "terra", 0)).toEqual({ kind: "place", place: "aqua", tier: 0 });
    const tier0 = Object.fromEntries(["terra", "aqua", "pyra", "luna", "nova"].map((p) => [`${p}.0`, full()]));
    expect(nextGoal(tier0, "nova", 0)).toEqual({ kind: "tier", place: "terra", tier: 1, done: 0 });
    const all = Object.fromEntries(["terra", "aqua", "pyra", "luna", "nova"].flatMap((p) => [0, 1, 2].map((t) => [`${p}.${t}`, full()])));
    expect(nextGoal(all, "nova", 2)).toEqual({ kind: "all" });
  });

  test("a record kept per galaxy counts as the first difficulty", () => {
    const records = { terra: full(2), "aqua.0": full() };
    const after = upgradeRecords(records);
    expect(after).toEqual({ "terra.0": full(2), "aqua.0": full() });
    expect(upgradeRecords(after)).toBe(after);
  });

  test("a difficulty's endless flight opens once its five galaxies are finished", () => {
    const four = Object.fromEntries(["terra", "aqua", "pyra", "luna"].map((p) => [`${p}.0`, full(1)]));
    expect(finishedIn(four, 0)).toBe(4);
    expect(endlessOpen(four, 0)).toBe(false);
    expect(endlessOpen({ ...four, "nova.0": full(1) }, 0)).toBe(true);
    expect(endlessOpen({ ...four, "nova.0": full(1) }, 1)).toBe(false);
  });
});

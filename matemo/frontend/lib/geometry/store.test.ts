import { describe, expect, test } from "bun:test";
import type { LevelRecord } from "../game-store";
import { GEOMETRY_BOARD, upgradeRecords } from "./store";

const record = (bestStars: number, runs = 1): LevelRecord => ({ runs, bestStars, bestScore: 90, lastSeed: 5, seconds: 600 });

describe("geometry board", () => {
  test("a round of the whole castle, kept before rounds were rooms, counts for all four rooms", () => {
    const out = upgradeRecords({ "level-1": record(2, 3), "endless.1": record(0) });
    expect(out["level-1"]).toBeUndefined();
    expect(GEOMETRY_BOARD.places.map((p) => GEOMETRY_BOARD.best(out, p, 1))).toEqual([2, 2, 2, 2]);
    expect(GEOMETRY_BOARD.endlessOpen(out, 1)).toBe(true);
    // Runs and time are counted once.
    const rooms = GEOMETRY_BOARD.places.map((p) => out[GEOMETRY_BOARD.key(p, 1)]);
    expect(rooms.reduce((n, r) => n + (r?.runs ?? 0), 0)).toBe(3);
    expect(rooms.reduce((n, r) => n + (r?.seconds ?? 0), 0)).toBe(600);
    expect(out["endless.1"]).toEqual(record(0));
  });

  test("a room played since keeps its better stars and its runs", () => {
    const out = upgradeRecords({ "level-0": record(1), "mirror.0": record(3, 2) });
    expect(out["mirror.0"]).toEqual(record(3, 2));
    expect(out["courtyard.0"]?.bestStars).toBe(1);
  });

  test("nothing to move: the same object", () => {
    const records = { "courtyard.0": record(3) };
    expect(upgradeRecords(records)).toBe(records);
  });
});

describe("the castle's rooms open in order", () => {
  test("the first is open; each next once the one before has a star, at any difficulty", () => {
    expect(GEOMETRY_BOARD.places.map((p) => GEOMETRY_BOARD.reached({}, p))).toEqual([true, false, false, false]);
    expect(GEOMETRY_BOARD.lastReached({})).toBe("courtyard");
    const records = { "courtyard.0": record(1), "bridge.2": record(2) };
    expect(GEOMETRY_BOARD.places.map((p) => GEOMETRY_BOARD.reached(records, p))).toEqual([true, true, true, false]);
    expect(GEOMETRY_BOARD.lastReached(records)).toBe("mirror");
  });

  test("the next goal is never a room that is shut", () => {
    const records = { "courtyard.0": record(3) };
    const goal = GEOMETRY_BOARD.next(records, "courtyard", 0);
    expect(goal.kind === "place" && GEOMETRY_BOARD.reached(records, goal.place)).toBe(true);
  });
});

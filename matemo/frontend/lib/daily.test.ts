import { describe, expect, test } from "bun:test";
import tr from "../locales/tr";
import { advance, CHEST, chestWaiting, DAILY_GAMES, dayKey, GAME_STOPS, gamesForGrade, LESSON, openChestOf, pathFor, SCENES, sceneOf, starsOf, todayPath, type DayPath } from "./daily";

describe("the day's path", () => {
  test("the same day gives the same path; other days other games or counts", () => {
    expect(pathFor("2026-12-06", 3)).toEqual(pathFor("2026-12-06", 3));
    const week = Array.from({ length: 7 }, (_, i) => JSON.stringify(pathFor(`2026-12-${String(i + 1).padStart(2, "0")}`, 3).stops));
    expect(new Set(week).size).toBeGreaterThan(4);
  });

  test("four different games and a lesson, in the day's order, no any-game stop; long games once", () => {
    const lessonAt = new Set<number>();
    for (let d = 1; d <= 28; d++) {
      const { stops } = pathFor(`2026-11-${String(d).padStart(2, "0")}`, 4);
      expect(stops.length).toBe(GAME_STOPS + 1);
      const first = stops.map((s) => s.game);
      expect(first.filter((g) => g === LESSON).length).toBe(1);
      lessonAt.add(first.indexOf(LESSON));
      const games = first.filter((g) => g !== LESSON);
      expect(new Set(games).size).toBe(GAME_STOPS);
      expect(first).not.toContain(null);
      for (const s of stops) {
        expect(s.count).toBeGreaterThanOrEqual(1);
        expect(s.count).toBeLessThanOrEqual(2);
        if (s.game === "hunt" || s.game === "time" || s.game === LESSON) expect(s.count).toBe(1);
      }
    }
    expect(lessonAt.size).toBeGreaterThan(2);
  });

  test("every game is made for every grade: any of them can be on the path", () => {
    for (const g of [null, 1, 2, 3, 4, 5, 6, 7, 8]) expect([...gamesForGrade(g)].sort()).toEqual([...DAILY_GAMES].sort());
    // Over a month the grade-1 and grade-8 paths ask for the games once left out (market, space, forest).
    for (const grade of [1, 6, 8]) {
      const seen = new Set<string>();
      for (let d = 1; d <= 28; d++) for (const s of pathFor(`2026-11-${String(d).padStart(2, "0")}`, grade).stops) if (s.game) seen.add(s.game);
      for (const game of ["market", "space", "forest"]) expect(seen.has(game)).toBe(true);
    }
  });

  test("a run fills its own stop; once it is reached, more runs of that game count for nothing", () => {
    let path = pathFor("2026-12-06", 3);
    const at = path.stops.findIndex((s) => s.game !== LESSON);
    const own = path.stops[at];
    for (let i = 0; i < own.count; i++) path = advance(path, own.game!).path;
    expect(path.stops[at].done).toBe(own.count);
    expect(advance(path, own.game!).stop).toBe(-1);
  });

  test("a path kept from before still fills its any-game stop with a game, never with a lesson", () => {
    let path: DayPath = { day: "2026-12-06", stops: [{ game: "operations", count: 1, done: 1 }, { game: null, count: 1, done: 0 }] };
    expect(advance(path, LESSON).stop).toBe(-1);
    path = advance(path, "operations").path;
    expect(path.stops[1].done).toBe(1);
  });

  test("a star a stop; the chest waits once all are reached and gives its stars when opened, once", () => {
    let path = pathFor("2026-12-06", 3);
    expect(starsOf(path)).toBe(0);
    expect(openChestOf(path)).toBe(path);
    for (const stop of path.stops) for (let i = 0; i < stop.count; i++) path = advance(path, stop.game!).path;
    expect(starsOf(path)).toBe(GAME_STOPS + 1);
    expect(chestWaiting(path)).toBe(true);
    const opened = openChestOf(path);
    expect(opened.opened).toBe(true);
    expect(chestWaiting(opened)).toBe(false);
    expect(starsOf(opened)).toBe(GAME_STOPS + 1 + CHEST);
    expect(openChestOf(opened)).toBe(opened);
  });

  test("an opened chest is kept with the path", () => {
    let path = pathFor("2026-12-06", 3);
    for (const stop of path.stops) for (let i = 0; i < stop.count; i++) path = advance(path, stop.game!).path;
    const opened = openChestOf(path);
    expect(todayPath(JSON.parse(JSON.stringify(opened)), "2026-12-06", 3)).toEqual(opened);
  });

  test("yesterday's path is not today's; a broken one reads as new", () => {
    const yesterday = advance(pathFor("2026-12-05", 3), "operations").path;
    expect(todayPath(yesterday, "2026-12-06", 3)).toEqual(pathFor("2026-12-06", 3));
    expect(todayPath({ day: "2026-12-06", stops: [{ game: "chess" }] }, "2026-12-06", 3)).toEqual(pathFor("2026-12-06", 3));
  });

  test("the scene moves on every day and has its name", () => {
    expect(sceneOf("2026-12-07")).toBe((sceneOf("2026-12-06") + 1) % SCENES);
    for (let i = 0; i < SCENES; i++) expect(tr[`daily.scene.${i}` as keyof typeof tr]).toBeDefined();
    expect(dayKey(new Date(2026, 11, 6, 23, 59))).toBe("2026-12-06");
  });
});

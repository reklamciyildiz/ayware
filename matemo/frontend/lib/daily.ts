"use client";

import { useMemo } from "react";
import { createRandom } from "./random";
import { awardStars, readGrade, useGrade } from "./profile";
import { readStored, useStored, writeStored } from "./storage";

/**
 * The day's path: the Kotlin app's daily tasks (DailyTaskManager: a task per game, each game once, play it 1-3 times),
 * drawn as a path instead of a list. Kotlin's "progress in any game" task is gone (Selim, 7 December 2026: "herhangi
 * bir oyun olmasın"); a path kept from before it went still counts it. Every day has its own: its scene, its
 * games, its counts; the same day gives the same path. A stop is reached by finishing runs of its game; each stop gives
 * a star to spend and the chest at the end three more, once the child opens it (Selim, 7 December 2026: "sandığı nasıl
 * alacağım": the stars came by themselves and the chest stayed shut). Nothing is lost when a day is missed: no streak,
 * no penalty. Every day played is kept (`mm.daily.history`), so the finished days can be looked back at.
 *
 * One stop is a lesson (user, 7 December 2026: Öğren on the path too): any lesson finished counts, and only a lesson
 * does; a lesson doesn't count as "any game" either.
 *
 * The stars go into the star book as `daily.<day>` (the day's total, only growing), so the balance and the avatar
 * store count them without knowing about the path.
 */
export const DAILY_GAMES = ["operations", "balloon", "hunt", "forest", "space", "maze", "market", "fractions", "pattern", "time", "geometry"] as const;
export type DailyGame = (typeof DAILY_GAMES)[number];

/** Long games (a run is a whole adventure) are asked for once; Kotlin did the same for its long ones. */
const LONG: readonly DailyGame[] = ["hunt", "forest", "maze", "fractions", "pattern", "time", "geometry"];
/**
 * Game stops, each a named game; with the lesson a path has five, as when it had an any-game stop (Selim, 7 December
 * 2026: "bir oyun daha ekleyebiliriz ama belirli olsun").
 */
export const GAME_STOPS = 4;
/** The lesson stop's id. */
export const LESSON = "learn" as const;
export const CHEST = 3;
export const SCENES = 7;

export interface Stop {
  /** A game, a lesson (`LESSON`), or null: any game (Kotlin's "Herhangi bir oyunda ilerle"). */
  game: DailyGame | typeof LESSON | null;
  count: number;
  done: number;
}

export interface DayPath {
  day: string;
  stops: Stop[];
  /** The chest was opened (its stars given); it can be once every stop is reached. */
  opened?: boolean;
}

/** The device's own date, as "2026-12-06". */
export function dayKey(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** The scene changes every day and comes back after a week. */
export const sceneOf = (day: string) => dayNumber(day) % SCENES;

/** A number for the day, the seed of its games and its bends. */
export function daySeed(day: string): number {
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * The games a grade's path may ask for. Kotlin's DailyQuestGradePolicy left out the market before grade 2, space after
 * grade 4 and the forest outside grade 2; every game now asks the grade's own questions (grades 1-8), so all of them.
 */
export function gamesForGrade(_grade: number | null): DailyGame[] {
  return [...DAILY_GAMES];
}

export function pathFor(day: string, grade: number | null): DayPath {
  const random = createRandom(daySeed(day) ^ ((grade ?? 1) * 7919));
  const games = random.shuffle(gamesForGrade(grade)).slice(0, GAME_STOPS);
  const stops: Stop[] = games.map((game) => ({ game, count: LONG.includes(game) ? 1 : random.int(1, 3), done: 0 }));
  // The lesson sits somewhere among the games, by the day.
  stops.splice(random.int(0, GAME_STOPS + 1), 0, { game: LESSON, count: 1, done: 0 });
  return { day, stops };
}

export const stopDone = (stop: Stop) => stop.done >= stop.count;
export const pathDone = (path: DayPath) => path.stops.every(stopDone);

/** Every stop reached and the chest still shut: it waits for the child. */
export const chestWaiting = (path: DayPath) => pathDone(path) && !path.opened;

/** The stars a path has given: one a stop, the chest once it is opened. */
export function starsOf(path: DayPath): number {
  return path.stops.filter(stopDone).length + (pathDone(path) && path.opened ? CHEST : 0);
}

/** The chest opened: the same path with `opened`, or the path as it is when the chest can't be opened (yet or again). */
export function openChestOf(path: DayPath): DayPath {
  return chestWaiting(path) ? { ...path, opened: true } : path;
}

/** A finished run of `game` (or a lesson) moved along the path: its own stop first, else an any-game stop (games only;
 * only a path kept from before they went has one). */
export function advance(path: DayPath, game: string): { path: DayPath; stop: number } {
  let stop = path.stops.findIndex((s) => s.game === game && !stopDone(s));
  if (stop < 0 && game !== LESSON) stop = path.stops.findIndex((s) => s.game === null && !stopDone(s));
  if (stop < 0) return { path, stop };
  const stops = path.stops.map((s, i) => (i === stop ? { ...s, done: s.done + 1 } : s));
  return { path: { ...path, stops }, stop };
}

const KEY = "mm.daily";
const NEWS_KEY = "mm.daily.news";
const HISTORY_KEY = "mm.daily.history";
/** Days kept, the newest; a year and a bit. */
const HISTORY_DAYS = 400;

/** What the last run did on the path, for the result page to tell once. */
export interface DailyNews {
  game: string | null;
  done: number;
  count: number;
  /** The stop was reached with this run. */
  reached: boolean;
  /** And with it the whole path. */
  chest: boolean;
}

function readPath(value: unknown): DayPath | null {
  if (!value || typeof value !== "object") return null;
  const { day, stops, opened } = value as Partial<DayPath>;
  if (typeof day !== "string" || !Array.isArray(stops)) return null;
  const ok = stops.every((s) => s && (s.game === null || s.game === LESSON || DAILY_GAMES.includes(s.game)) && Number.isInteger(s.count) && Number.isInteger(s.done));
  return ok ? { day, stops, ...(opened === true ? { opened } : {}) } : null;
}

/** Today's path: the one kept for today, or today's own (kept once a run lands on it, so a grade change later the
 * same day doesn't move it). */
export function todayPath(stored: unknown, day: string, grade: number | null): DayPath {
  const kept = readPath(stored);
  return kept && kept.day === day ? kept : pathFor(day, grade);
}

/** Called once for every finished run (game-store's finish) and every finished lesson (`LESSON`). */
export function recordDailyRun(game: string, now = new Date()) {
  const day = dayKey(now);
  const before = todayPath(readStored<unknown>(KEY, null), day, readGrade());
  const { path, stop } = advance(before, game);
  if (stop < 0) return;
  keep(path);
  const s = path.stops[stop];
  writeStored(NEWS_KEY, { game: s.game, done: s.done, count: s.count, reached: stopDone(s), chest: pathDone(path) } satisfies DailyNews);
}

/** Today's path, read outside React (the reminders read it before scheduling). */
export function readTodayPath(now = new Date()): DayPath {
  return todayPath(readStored<unknown>(KEY, null), dayKey(now), readGrade());
}

/** A day's path saved: the day's star total and the day in the history; today's is also today's path. */
function keep(path: DayPath, today = true) {
  if (today) writeStored(KEY, path);
  awardStars(`daily.${path.day}`, starsOf(path));
  const history = readHistory().filter((p) => p.day !== path.day);
  writeStored(HISTORY_KEY, [path, ...history].slice(0, HISTORY_DAYS).sort((a, b) => (a.day < b.day ? 1 : -1)));
}

/**
 * The child opened a day's chest (today's, or one left shut on a finished day: nothing is lost): its stars. False
 * when there was nothing to open.
 */
export function openChest(day: string, now = new Date()): boolean {
  const today = day === dayKey(now);
  const before = today ? readTodayPath(now) : readHistory().find((p) => p.day === day);
  if (!before) return false;
  const after = openChestOf(before);
  if (after === before) return false;
  keep(after, today);
  return true;
}

/** Every day played, newest first. */
export function readHistory(): DayPath[] {
  const list = readStored<unknown>(HISTORY_KEY, []);
  return Array.isArray(list) ? list.map(readPath).filter((p): p is DayPath => p !== null) : [];
}
const NO_HISTORY: unknown[] = [];
export function useHistory(): DayPath[] {
  const list = useStored<unknown>(HISTORY_KEY, NO_HISTORY);
  return useMemo(() => (Array.isArray(list) ? list.map(readPath).filter((p): p is DayPath => p !== null) : []), [list]);
}

export function useDailyPath(): DayPath {
  const stored = useStored<unknown>(KEY, null);
  const grade = useGrade();
  return todayPath(stored, dayKey(), grade);
}

/** The last run's news, taken once (the result page shows it, then it is gone). */
export function takeDailyNews(): DailyNews | null {
  const news = readStored<DailyNews | null>(NEWS_KEY, null);
  if (news) writeStored(NEWS_KEY, null);
  return news;
}

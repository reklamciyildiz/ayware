/**
 * The store screenshots' child (`capture.mjs`): a third-grader a few weeks in, made from the app's own boards so every
 * record key is the code's. Printed as `{ localStorage key: value }` JSON; the capture puts it into a fresh headless
 * browser. Nothing here goes into the app: it never runs on a phone.
 *
 *   bun store/seed.ts > /tmp/seed.json
 */
import { BALLOON_BOARD } from "../frontend/lib/balloon/board";
import { dayKey, pathFor } from "../frontend/lib/daily";
import { FOREST_BOARD } from "../frontend/lib/forest/store";
import { FRACTIONS_BOARD } from "../frontend/lib/fractions/store";
import { GEOMETRY_BOARD } from "../frontend/lib/geometry/store";
import { BEACH_BOARD, TEMPLE_BOARD } from "../frontend/lib/hunt/classic-board";
import { HUNT_BOARD } from "../frontend/lib/hunt/store";
import { lessonsFor } from "../frontend/lib/learn/catalog";
import { MARKET_BOARD } from "../frontend/lib/market/board";
import { MAZE_BOARD } from "../frontend/lib/maze/board";
import { opsBoard } from "../frontend/lib/operations/board";
import { PATTERN_BOARD } from "../frontend/lib/pattern/store";
import { SPACE_BOARD } from "../frontend/lib/space/board";
import { TIME_BOARD } from "../frontend/lib/time/store";

const GRADE = 3;
const now = Date.now();
const DAY = 86_400_000;

interface AnyBoard {
  places: readonly string[];
  tiers: readonly number[];
  key: (place: never, tier: never) => string;
}

// Stars place by place on the first difficulty, a few on the second: played for a while, not finished.
const FIRST = [3, 3, 2, 3, 2, 1, 3, 2];
const SECOND = [2, 1];

const seed: Record<string, unknown> = {};
const book: Record<string, number> = {};
let total = 0;

function fill(game: string, board: AnyBoard, firstCount: number, secondCount = 0) {
  const records: Record<string, unknown> = {};
  const put = (place: string, tier: number, stars: number, i: number) => {
    const key = (board.key as (p: string, t: number) => string)(place, tier);
    records[key] = { runs: 1 + (i % 3), bestStars: stars, bestScore: 40 + stars * 20, lastSeed: now - (i + 2) * DAY, seconds: 180 + i * 75 };
    book[`${game}.${key}`] = stars;
    total += stars;
  };
  board.places.slice(0, firstCount).forEach((place, i) => put(place, board.tiers[0], FIRST[i % FIRST.length], i));
  if (board.tiers[1] !== undefined) board.places.slice(0, secondCount).forEach((place, i) => put(place, board.tiers[1], SECOND[i % SECOND.length], i + 5));
  seed[`mm.${game}.records`] = records;
}

fill("operations", opsBoard(GRADE) as unknown as AnyBoard, 5, 2);
fill("balloon", BALLOON_BOARD as unknown as AnyBoard, 4, 1);
fill("space", SPACE_BOARD as unknown as AnyBoard, 3, 1);
fill("hunt", HUNT_BOARD as unknown as AnyBoard, 2);
fill("hunt.beach", BEACH_BOARD as unknown as AnyBoard, 2);
fill("hunt.temple", TEMPLE_BOARD as unknown as AnyBoard, 1);
fill("forest", FOREST_BOARD as unknown as AnyBoard, 2);
fill("maze", MAZE_BOARD as unknown as AnyBoard, 3);
fill("market", MARKET_BOARD as unknown as AnyBoard, 3);
fill("fractions", FRACTIONS_BOARD as unknown as AnyBoard, 1, 1);
fill("pattern", PATTERN_BOARD as unknown as AnyBoard, 2);
fill("time", TIME_BOARD as unknown as AnyBoard, 2);
fill("geometry", GEOMETRY_BOARD as unknown as AnyBoard, 2);

// Today's path: two stops done, the rest waiting.
const path = pathFor(dayKey(new Date(now)), GRADE);
path.stops.forEach((stop, i) => (stop.done = i < 2 ? stop.count : 0));
// The days before: most finished, chest opened.
const history = Array.from({ length: 9 }, (_, i) => {
  const day = dayKey(new Date(now - (i + 1) * DAY));
  const p = pathFor(day, GRADE);
  const finished = i % 4 !== 2;
  p.stops.forEach((stop, j) => (stop.done = finished || j < 3 ? stop.count : 0));
  return { ...p, opened: finished || undefined };
});
const dailyStars = history.reduce((n, p) => n + p.stops.filter((s) => s.done >= s.count).length + (p.opened ? 3 : 0), 0) + 2;
for (const p of [path, ...history]) book[`daily.${p.day}`] = p.stops.filter((s) => s.done >= s.count).length + (p.opened ? 3 : 0);

// Lessons: the first ones of the grade done, one under way.
const lessons = lessonsFor(GRADE);
const learn = {
  last: lessons[5]?.id,
  lessons: Object.fromEntries(
    lessons.slice(0, 5).map((l, i) => [l.id, { done: true, best: [8, 7, 8, 6, 8][i], runs: 1 + (i % 2), cleanStreak: i % 2, reviewAt: now + (i + 1) * DAY }]),
  ),
};

Object.assign(seed, {
  "mm.grade": GRADE,
  "mm.name": "Deniz",
  "mm.avatar": 6,
  "mm.wallet": { owned: [1, 2, 3, 4, 6, 8], spent: 10 + 15 + 15 + 20 + 30 },
  "mm.stars": book,
  "mm.daily": path,
  "mm.daily.history": [path, ...history],
  "mm.learn": learn,
  "mm.premium": { lifetime: now - 20 * DAY },
});

process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)]))));
process.stderr.write(`stars ${total + dailyStars}, lessons ${learn.last}\n`);

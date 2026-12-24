/**
 * What a teacher reads of a child's progress. The app saves the child's `mm.*` records as one document (Matemo's
 * `lib/sync-merge.ts`: raw localStorage strings in `values`, when each was written in `times`); this reads the few
 * things worth showing out of it, so the panel never has to open the document. Kept free of Encore, tested on its own.
 *
 * Everything is read defensively: the document comes from a device, any record may be missing or from an older app.
 */

export interface GameSummary {
  runs: number;
  /** Best stars added up over the game's levels. */
  stars: number;
  seconds: number;
}

export interface ProgressSummary {
  format: 1;
  grade: number | null;
  /** The star book's total, as the app shows it. */
  stars: number;
  lessonsDone: number;
  lessonsStarted: number;
  /** The ids of the finished lessons (what a school's assignments are checked against). */
  lessonIds: string[];
  /** The finished lessons' best accuracy (0-100) averaged; null before the first. */
  accuracy: number | null;
  /** Game runs and seconds played, over every game. */
  runs: number;
  seconds: number;
  games: Record<string, GameSummary>;
  /** What the wrong answers of the finished lessons pointed at, counted by lesson: `{ fractions: 3 }`. */
  focus: Record<string, number>;
  /** Days with at least one stop on the day's path done, newest first (`YYYY-MM-DD`, the child's day), at most 90. */
  days: string[];
  /** The last time anything was written, ms. */
  lastActiveAt: number | null;
  /**
   * Seconds the app was open and in front, over every day the device kept (`mm.time`). Not the same as `seconds`
   * (time inside games). Null when the device keeps no such record (an app from before it).
   */
  appSeconds: number | null;
  /** The same by day (`YYYY-MM-DD`, the child's day): the newest 90 days with time. Null like `appSeconds`. */
  timeByDay: Record<string, number> | null;
}

const MAX_DAYS = 90;
const DAY_SECONDS = 24 * 60 * 60;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/** The parsed value of a synced record, or null (missing, removed, not JSON). */
function read(values: Record<string, unknown>, key: string): unknown {
  const raw = values[key];
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function summarize(doc: unknown): ProgressSummary {
  const values = isRecord(doc) && isRecord(doc.values) ? doc.values : {};
  const times = isRecord(doc) && isRecord(doc.times) ? doc.times : {};

  const grade = read(values, "mm.grade");

  let stars = 0;
  const book = read(values, "mm.stars");
  if (isRecord(book)) for (const earned of Object.values(book)) stars += Math.max(0, num(earned));

  let lessonsDone = 0;
  let lessonsStarted = 0;
  const lessonIds: string[] = [];
  let accuracySum = 0;
  const focus: Record<string, number> = {};
  const learn = read(values, "mm.learn");
  if (isRecord(learn) && isRecord(learn.lessons)) {
    for (const [id, lesson] of Object.entries(learn.lessons)) {
      if (!isRecord(lesson)) continue;
      if (lesson.done === true) {
        lessonsDone += 1;
        lessonIds.push(id);
        accuracySum += Math.min(100, Math.max(0, num(lesson.best)));
        const last = lesson.last;
        if (isRecord(last) && typeof last.focus === "string" && num(last.wrong) > 0) focus[last.focus] = (focus[last.focus] ?? 0) + 1;
      } else if (isRecord(lesson.session)) {
        lessonsStarted += 1;
      }
    }
  }

  let runs = 0;
  let seconds = 0;
  const games: Record<string, GameSummary> = {};
  for (const key of Object.keys(values)) {
    const game = /^mm\.([a-z0-9-]+)\.records$/.exec(key)?.[1];
    if (!game) continue;
    const records = read(values, key);
    if (!isRecord(records)) continue;
    const summary: GameSummary = { runs: 0, stars: 0, seconds: 0 };
    for (const level of Object.values(records)) {
      if (!isRecord(level)) continue;
      summary.runs += Math.max(0, Math.floor(num(level.runs)));
      summary.stars += Math.max(0, num(level.bestStars));
      summary.seconds += Math.max(0, num(level.seconds));
    }
    if (summary.runs === 0) continue;
    games[game] = summary;
    runs += summary.runs;
    seconds += summary.seconds;
  }

  const days: string[] = [];
  const history = read(values, "mm.daily.history");
  if (Array.isArray(history)) {
    for (const path of history) {
      if (!isRecord(path) || typeof path.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(path.day)) continue;
      const stops = Array.isArray(path.stops) ? path.stops : [];
      if (stops.some((s) => isRecord(s) && num(s.done) > 0)) days.push(path.day);
    }
  }
  days.sort().reverse();

  let lastActiveAt: number | null = null;
  for (const time of Object.values(times)) {
    const t = num(time);
    if (t > 0 && (lastActiveAt === null || t > lastActiveAt)) lastActiveAt = t;
  }

  const appTime = readAppTime(read(values, "mm.time"));

  return {
    format: 1,
    grade: Number.isInteger(grade) && (grade as number) >= 1 && (grade as number) <= 8 ? (grade as number) : null,
    stars,
    lessonsDone,
    lessonsStarted,
    lessonIds,
    accuracy: lessonsDone > 0 ? Math.round(accuracySum / lessonsDone) : null,
    runs,
    seconds: Math.round(seconds),
    games,
    focus,
    days: days.slice(0, MAX_DAYS),
    lastActiveAt,
    appSeconds: appTime?.total ?? null,
    timeByDay: appTime?.byDay ?? null,
  };
}

/** A real calendar day written `YYYY-MM-DD`. */
function isDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

/**
 * `mm.time` is `{ "YYYY-MM-DD": seconds }`: how long the app was open and in front that day. A day that is not a
 * date, a value that is not a number, below zero or above a whole day is left out. Null when there is no record.
 */
function readAppTime(record: unknown): { total: number; byDay: Record<string, number> } | null {
  if (!isRecord(record)) return null;
  const days: [string, number][] = [];
  for (const [day, value] of Object.entries(record)) {
    if (!isDay(day) || typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > DAY_SECONDS) continue;
    const seconds = Math.round(value);
    if (seconds > 0) days.push([day, seconds]);
  }
  days.sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const total = days.reduce((sum, [, seconds]) => sum + seconds, 0);
  return { total, byDay: Object.fromEntries(days.slice(0, MAX_DAYS)) };
}

/**
 * A stored summary as it is handed out, or null when there is none. Summaries saved before the app time was read
 * have no `appSeconds` and `timeByDay`; they come out null, as for a device that keeps no time.
 */
export function storedSummary(value: unknown): ProgressSummary | null {
  if (!isRecord(value) || value.format !== 1) return null;
  const summary = value as unknown as ProgressSummary;
  return {
    ...summary,
    appSeconds: typeof summary.appSeconds === "number" ? summary.appSeconds : null,
    timeByDay: isRecord(summary.timeByDay) ? summary.timeByDay : null,
  };
}

/**
 * A child's saved progress out of its joined `child_states` row (one row, a one-item list, or nothing): the summary
 * and when it was saved, both null when the child has no save yet (or the save holds no summary).
 */
export function savedProgress(joined: unknown): { summary: ProgressSummary | null; updatedAt: string | null } {
  const row = Array.isArray(joined) ? joined[0] : joined;
  if (!isRecord(row)) return { summary: null, updatedAt: null };
  const summary = storedSummary(row.summary);
  const updatedAt = typeof row.updated_at === "string" ? row.updated_at : null;
  return summary && updatedAt ? { summary, updatedAt } : { summary: null, updatedAt: null };
}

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
}

const MAX_DAYS = 90;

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
  };
}

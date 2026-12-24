/**
 * How long the app was open and in front, per day (`mm.time`: `{ "YYYY-MM-DD": seconds }`, the child's day on its
 * device). Counted only while the page is visible: in the background and with the screen off nothing is added
 * (components/AppTimeHost.tsx follows that). It travels with the account; two devices meet day by day, the larger
 * staying (lib/sync-merge.ts). Nothing is counted backwards: a day the app didn't record isn't in it.
 *
 * Pure, tested in app-time.test.ts. Ayware reads the same record into the child's summary
 * (`backend/lib/progress-summary.ts` → `appSeconds`, `timeByDay`).
 */

export type AppTime = Record<string, number>;

export const APP_TIME_KEY = "mm.time";
export const DAY_SECONDS = 24 * 60 * 60;
/** The newest days kept on the device; the account's summary reads 90. */
export const KEEP_DAYS = 400;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The kept record, checked: a day that isn't a date, a value that isn't a number or is out of a day's range is left out. */
export function readAppTime(value: unknown): AppTime {
  const out: AppTime = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [day, seconds] of Object.entries(value as Record<string, unknown>)) {
    if (!DAY.test(day) || typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) continue;
    out[day] = Math.min(DAY_SECONDS, Math.round(seconds));
  }
  return out;
}

/** `seconds` more on `day`; a day never goes past 24 hours, only the newest `KEEP_DAYS` days stay. */
export function addAppTime(record: AppTime, day: string, seconds: number): AppTime {
  if (!DAY.test(day) || !Number.isFinite(seconds) || seconds <= 0) return record;
  const next: AppTime = { ...record, [day]: Math.min(DAY_SECONDS, Math.round((record[day] ?? 0) + seconds)) };
  const days = Object.keys(next).sort();
  for (const old of days.slice(0, Math.max(0, days.length - KEEP_DAYS))) delete next[old];
  return next;
}

/**
 * The time in front between two looks (ms). The clock looks every `tickMs` while the page is visible; a gap far longer
 * than that means the device slept with the page still claiming to be in front (timers stopped): none of it counts.
 */
export function frontMs(sinceMs: number, nowMs: number, tickMs: number): number {
  const gap = nowMs - sinceMs;
  if (!(gap > 0) || gap > tickMs * 3) return 0;
  return gap;
}

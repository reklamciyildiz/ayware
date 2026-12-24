/*
 * The time a pupil spent in Matemo, as the panel shows it: today, the last seven days, every day the device kept.
 * Read from the summary's `appSeconds` and `timeByDay` (backend `lib/progress-summary.ts`: seconds the app was open
 * and in front, by the child's calendar day). Not the time inside games (`seconds`): that is another figure.
 *
 * Null is "not yet": no record (an older app, a summary saved before the time was read, no save at all) and no time
 * at all read the same, so a zero is never shown.
 */

export interface AppTimeFields {
  appSeconds?: number | null;
  timeByDay?: Record<string, number> | null;
}

export interface AppTime {
  today: number | null;
  week: number | null;
  total: number | null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The day `back` days before `now`, written as the app writes days (`YYYY-MM-DD`, local calendar). */
export function dayBefore(back: number, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const positive = (seconds: number): number | null => (seconds > 0 ? seconds : null);

export function appTime(summary: AppTimeFields | null | undefined, now = new Date()): AppTime {
  const byDay = summary?.timeByDay && typeof summary.timeByDay === "object" ? summary.timeByDay : null;
  const total = typeof summary?.appSeconds === "number" && Number.isFinite(summary.appSeconds) ? positive(summary.appSeconds) : null;
  if (!byDay) return { today: null, week: null, total };

  const today = dayBefore(0, now);
  const from = dayBefore(6, now);
  let week = 0;
  for (const [day, seconds] of Object.entries(byDay)) {
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) continue;
    if (day >= from && day <= today) week += seconds;
  }
  const own = byDay[today];
  return { today: typeof own === "number" && Number.isFinite(own) ? positive(own) : null, week: positive(week), total };
}

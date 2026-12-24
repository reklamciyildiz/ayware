/**
 * What a parent's screens read of a child (`/profile/account`'s "Çocuklarım", `/profile/account/child`). Ayware keeps a
 * summary of each child's last save (`GET /matemo/children/:id/progress`, `backend/lib/progress-summary.ts`); this
 * checks it field by field and turns it into what the pages show. Pure (parent.test.ts); lib/parent-store.ts asks.
 */

export interface ProgressSummary {
  grade: number | null;
  stars: number;
  lessonsDone: number;
  lessonsStarted: number;
  lessonIds: string[];
  /** 0-100, the finished lessons' best accuracy averaged; null before the first. */
  accuracy: number | null;
  /** What the wrong answers of finished lessons pointed at, counted by lesson. */
  focus: Record<string, number>;
  /** Days with a stop of the day's path done, `YYYY-MM-DD`. */
  days: string[];
  lastActiveAt: number | null;
  /** The app's time in front over every day the device kept; null: the device keeps no such record (an older app). */
  appSeconds: number | null;
  /** The same per day (the newest 90); null like `appSeconds`. */
  timeByDay: Record<string, number> | null;
}

export interface ChildProgress {
  /** Null before the child's first save. */
  summary: ProgressSummary | null;
  /** When that save was (ms); null with no save. */
  savedAt: number | null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** How many of the newest days Ayware's summary keeps per day (`progress-summary.ts` `MAX_DAYS`). */
const SUMMARY_DAYS = 90;
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);

function dayTimes(value: unknown): Record<string, number> | null {
  if (!isRecord(value)) return null;
  const out: Record<string, number> = {};
  for (const [day, seconds] of Object.entries(value)) if (DAY.test(day) && count(seconds) > 0) out[day] = Math.round(count(seconds));
  return out;
}

/** Ayware's answer, read defensively: a summary from another app version shows what it has. */
export function parseProgress(value: unknown): ChildProgress {
  const answer = isRecord(value) ? value : {};
  const s = answer.summary;
  const savedAt = typeof answer.updatedAt === "string" ? Date.parse(answer.updatedAt) : Number.NaN;
  if (!isRecord(s) || Number.isNaN(savedAt)) return { summary: null, savedAt: null };
  const grade = s.grade;
  const accuracy = s.accuracy;
  const focus: Record<string, number> = {};
  if (isRecord(s.focus)) for (const [key, n] of Object.entries(s.focus)) if (count(n) > 0) focus[key] = Math.round(count(n));
  const timeByDay = dayTimes(s.timeByDay);
  return {
    savedAt,
    summary: {
      grade: typeof grade === "number" && Number.isInteger(grade) && grade >= 1 && grade <= 8 ? grade : null,
      stars: Math.round(count(s.stars)),
      lessonsDone: Math.round(count(s.lessonsDone)),
      lessonsStarted: Math.round(count(s.lessonsStarted)),
      lessonIds: Array.isArray(s.lessonIds) ? s.lessonIds.filter((id): id is string => typeof id === "string") : [],
      accuracy: typeof accuracy === "number" && Number.isFinite(accuracy) ? Math.min(100, Math.max(0, Math.round(accuracy))) : null,
      focus,
      days: Array.isArray(s.days) ? s.days.filter((d): d is string => typeof d === "string" && DAY.test(d)) : [],
      lastActiveAt: count(s.lastActiveAt) || null,
      appSeconds: typeof s.appSeconds === "number" && timeByDay ? Math.round(count(s.appSeconds)) : null,
      timeByDay: typeof s.appSeconds === "number" ? timeByDay : null,
    },
  };
}

// ---------- the school the child is linked to ----------

export interface LinkedSchool {
  name: string;
  /** Null: the pupil sits in no class there. */
  className: string | null;
  /** The pupil as the school knows it. */
  pupilName: string;
  /** When the parent linked it (ms). */
  linkedAt: number | null;
  /** The school account's own progress, apart from the child's. */
  progress: ChildProgress;
}

/** `GET /matemo/children/:id/school`: null when the child isn't linked (or the answer is no school). */
export function parseSchool(value: unknown): LinkedSchool | null {
  const school = isRecord(value) ? value.school : null;
  if (!isRecord(school) || typeof school.name !== "string" || !school.name.trim()) return null;
  const linkedAt = typeof school.linkedAt === "string" ? Date.parse(school.linkedAt) : Number.NaN;
  return {
    name: school.name.trim(),
    className: typeof school.className === "string" && school.className.trim() ? school.className.trim() : null,
    pupilName: typeof school.pupilName === "string" ? school.pupilName.trim() : "",
    linkedAt: Number.isNaN(linkedAt) ? null : linkedAt,
    progress: parseProgress(school.progress),
  };
}

export type LinkProblem = "wrong" | "tooMany" | "offline" | "failed";

/** Why linking failed, from Ayware's answer (`school-link.ts`): a wrong card, too many tries, no connection. */
export function linkProblem(status: number, code: string): LinkProblem {
  if (status === 0) return "offline";
  if (status === 429 || code === "too_many_tries") return "tooMany";
  if (status === 400 || code === "wrong_credentials") return "wrong";
  return "failed";
}

// ---------- days ----------

const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** `day` moved by `n` days. */
export const shiftDay = (day: string, n: number) => fromUtc(toUtc(day) + n * 86_400_000);

/** The Monday of `today`'s week. */
export function weekStart(today: string): string {
  const weekday = (new Date(toUtc(today)).getUTCDay() + 6) % 7; // Monday 0
  return shiftDay(today, -weekday);
}

/** The device's day of a moment, `YYYY-MM-DD`. */
function dayOf(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The days the child played: a stop of the day's path done, or time in the app. On an app that keeps no time, the last
 * save's day stands in for the day it was last played.
 */
export function playedDays(summary: ProgressSummary): Set<string> {
  const out = new Set(summary.days);
  if (summary.timeByDay) for (const day of Object.keys(summary.timeByDay)) out.add(day);
  else if (summary.lastActiveAt) out.add(dayOf(summary.lastActiveAt));
  return out;
}

/** Played this week (Monday to `today`)? Null when there is nothing saved to tell. */
export function playedThisWeek(progress: ChildProgress, today: string): boolean | null {
  if (!progress.summary) return null;
  const from = weekStart(today);
  for (const day of playedDays(progress.summary)) if (day >= from && day <= today) return true;
  return false;
}

/** The last `n` days up to `today`, oldest first, each with whether it was played. */
export function recentDays(summary: ProgressSummary, today: string, n = 28): { day: string; played: boolean }[] {
  const played = playedDays(summary);
  return Array.from({ length: n }, (_, i) => {
    const day = shiftDay(today, i - n + 1);
    return { day, played: played.has(day) };
  });
}

// ---------- time ----------

export interface TimeTotals {
  today: number;
  /** The last 7 days, today among them. */
  week: number;
  total: number;
  /** The first day the time was recorded on (of those kept); before it nothing is known. */
  since: string | null;
}

/** Null when the child's device keeps no time: nothing is made up for it. */
export function timeTotals(summary: ProgressSummary, today: string): TimeTotals | null {
  if (!summary.timeByDay || summary.appSeconds === null) return null;
  const from = shiftDay(today, -6);
  let todaySeconds = 0;
  let week = 0;
  for (const [day, seconds] of Object.entries(summary.timeByDay)) {
    if (day === today) todaySeconds += seconds;
    if (day >= from && day <= today) week += seconds;
  }
  const days = Object.keys(summary.timeByDay).sort();
  // The summary carries the newest 90 days: with that many, the first of them isn't where the record began.
  const since = days.length < SUMMARY_DAYS ? (days[0] ?? null) : null;
  return { today: todaySeconds, week, total: summary.appSeconds, since };
}

/** Seconds as hours and minutes: `{ h: 1, m: 25 }`; under a minute counts as one once there was any (as Profil does). */
export function splitDuration(seconds: number): { h: number; m: number } {
  const minutes = seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0;
  return { h: Math.floor(minutes / 60), m: minutes % 60 };
}

/** What the child got stuck on, most first (ties by name, so the order is stable). */
export function focusList(summary: ProgressSummary): { focus: string; count: number }[] {
  return Object.entries(summary.focus)
    .map(([focus, n]) => ({ focus, count: n }))
    .sort((a, b) => b.count - a.count || a.focus.localeCompare(b.focus));
}

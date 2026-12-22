"use client";

import { readStored, useStored, writeStored } from "./storage";

/**
 * The day's reminder (Kotlin's NotificationService, Selim, 7 December 2026: "çocuğu geri getiren"): on by default, at
 * 19:00, only on the phone. Today's says how many stops of the day's path are left and is not sent once the path is
 * done; the next days' say the day's path is ready. A week ahead is scheduled every time the app opens or is left, so
 * a child who stops playing still gets a week of them, then nothing.
 *
 * Not taken from Kotlin: its 00:05 "new tasks" notification (a child's phone shouldn't ring after midnight; the next
 * evening's reminder says it) and exact alarms (Play asks apps that aren't alarms or calendars not to use them).
 */
export interface ReminderSettings {
  on: boolean;
  hour: number;
}

const KEY = "mm.reminders";
export const DEFAULT_REMINDERS: ReminderSettings = { on: true, hour: 19 };
/** The hours a grown-up can pick: after school, before bedtime. */
export const REMINDER_HOURS = [16, 17, 18, 19, 20] as const;
/** Days scheduled ahead. */
export const REMINDER_DAYS = 7;
/** The notifications' ids: ours, a day each, so they're cancelled and set again without touching others. */
export const REMINDER_IDS = Array.from({ length: REMINDER_DAYS }, (_, i) => 7100 + i);

export const readReminders = () => readStored<ReminderSettings>(KEY, DEFAULT_REMINDERS);
export const useReminders = () => useStored<ReminderSettings>(KEY, DEFAULT_REMINDERS);
export const saveReminders = (settings: ReminderSettings) => writeStored(KEY, settings);

export interface PlannedReminder {
  id: number;
  at: Date;
  /** Stops left on today's path; null on the days after (their path is new). */
  left: number | null;
}

/** The week's reminders from `now`: today's while its hour is ahead and stops are left, then one each day. */
export function planReminders(now: Date, hour: number, todayLeft: number): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (let day = 0; day < REMINDER_DAYS; day++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, hour, 0, 0, 0);
    if (day === 0 && (at <= now || todayLeft === 0)) continue;
    out.push({ id: REMINDER_IDS[day], at, left: day === 0 ? todayLeft : null });
  }
  return out;
}

"use client";

import { lessonOpen, premiumNow, usePremium } from "../premium";
import { readGrade, useGrade } from "../profile";
import { useHydrated } from "../storage";
import { readLearn, useLearn } from "./progress";

/**
 * Which lessons this device may open (lib/premium.ts `lessonOpen`): with Premium all of them, without it the grade's
 * two free lessons and any lesson already started. Read from the device when a lesson is opened; the hook draws the
 * locks (none until the device is read).
 */
export function canOpenLesson(id: string, now = Date.now()): boolean {
  return lessonOpen(readGrade() ?? 1, id, premiumNow(now), !!readLearn().lessons[id]);
}

export function useLessonOpen(): (id: string) => boolean {
  const hydrated = useHydrated();
  const premium = usePremium();
  const grade = useGrade() ?? 1;
  const state = useLearn();
  return (id) => !hydrated || lessonOpen(grade, id, premium, !!state.lessons[id]);
}

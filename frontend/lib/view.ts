"use client";

import { useSyncExternalStore } from "react";

/**
 * "Kurum olarak gör": an Ayware admin looking at a school the way its team does (no admin-only buttons, no way up to
 * the list of schools). Only what the panel shows changes; the backend still treats the account as the admin it is.
 * Kept in memory: a reload is back to the admin's own view. Leaving the school ends it (components/Shell.tsx).
 */

let schoolView = false;
const listeners = new Set<() => void>();

export function setSchoolView(on: boolean): void {
  if (schoolView === on) return;
  schoolView = on;
  for (const listener of listeners) listener();
}

export function useSchoolView(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => schoolView,
    () => false,
  );
}

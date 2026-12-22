"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Everything the app keeps lives on the device, in localStorage under `mm.*`; a child opens the app and plays. With a
 * grown-up's account the progress also goes to the account (lib/sync.ts, told of every write here). Pages read with
 * `useStored` and re-render when a value is written, in this tab or another.
 */
const listeners = new Set<() => void>();

let onWrite: ((key: string) => void) | null = null;
/** lib/sync.ts: told which record changed, after it changed. */
export function watchWrites(listener: ((key: string) => void) | null) {
  onWrite = listener;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function parse<T>(raw: string | null, fallback: T): T {
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function readStored<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    return parse(localStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    if (value === undefined || value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the game goes on, this value just isn't kept.
  }
  onWrite?.(key);
  for (const listener of listeners) listener();
}

/**
 * lib/sync.ts: puts a record as the account has it (the raw string, or null to remove it). Pages re-render; the sync
 * isn't told, since the write came from it.
 */
export function writeSynced(key: string, raw: string | null) {
  try {
    if (raw === null) localStorage.removeItem(key);
    else localStorage.setItem(key, raw);
  } catch {
    return;
  }
  for (const listener of listeners) listener();
}

/** The stored value, `fallback` until it is read on the device (and on the server). */
export function useStored<T>(key: string, fallback: T): T {
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => undefined,
  );
  // `fallback` is a constant at every call site.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (raw === undefined ? fallback : parse(raw, fallback)), [raw]);
}

/** False while the page is pre-rendered or hydrating: device values are not known yet. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

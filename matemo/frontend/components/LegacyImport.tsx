"use client";

import { Capacitor, registerPlugin } from "@capacitor/core";
import { useEffect } from "react";
import { fromKotlin, LEGACY_READS, type LegacyFiles } from "@/lib/legacy";
import { syncReminders } from "@/lib/notify";
import { readStored, useHydrated, useStored, writeStored } from "@/lib/storage";

/**
 * The first launch after the update from the Kotlin app: its saved data (LegacyDataPlugin) moves into `mm.*` once
 * (lib/legacy.ts), then `mm.legacy` says it's done and it never runs again. Until then the screen stays under the app's
 * blue, so the child isn't asked for a grade the old app already knew. Only in the phone app; a fresh install finds
 * nothing and goes on at once.
 */
const KEY = "mm.legacy";
const LegacyData = registerPlugin<{ read(): Promise<{ files: LegacyFiles }> }>("LegacyData");

/** The move hasn't run yet on this phone (false on the web and once it has). */
export function useLegacyPending(): boolean {
  const hydrated = useHydrated();
  const note = useStored<unknown>(KEY, null);
  return hydrated && Capacitor.isNativePlatform() && note === null;
}

let running = false;

async function importLegacy() {
  if (running || readStored<unknown>(KEY, null) !== null) return;
  running = true;
  let files: LegacyFiles = {};
  try {
    files = (await LegacyData.read()).files ?? {};
  } catch {
    // An APK without the plugin, or a read that failed: nothing to bring, the app starts as new.
  }
  const now = Date.now();
  const current = Object.fromEntries(LEGACY_READS.map((key) => [key, readStored<unknown>(key, null)]).filter(([, v]) => v !== null));
  const values = fromKotlin(files, current, now);
  // `mm.legacy` last: whoever waits for it finds everything else written.
  for (const [key, value] of Object.entries(values)) if (key !== KEY) writeStored(key, value);
  writeStored(KEY, values[KEY]);
  running = false;
  if (values["mm.reminders"]) void syncReminders();
}

export function LegacyImport() {
  const pending = useLegacyPending();
  useEffect(() => {
    if (pending) void importLegacy();
  }, [pending]);
  if (!pending) return null;
  return <div aria-hidden className="fixed inset-0 z-100" style={{ background: "var(--world)" }} />;
}

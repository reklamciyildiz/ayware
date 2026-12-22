"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { CapacitorUpdater, type BundleInfo } from "@capgo/capacitor-updater";

/**
 * Matematik Macerası's over-the-air updates (Selim, 7 December 2026: "ota sistemini kuralım, Ajanda'da yaptığımız gibi"):
 * Ajanda's updater (`apps/speys-agenda/frontend/components/OtaUpdater.tsx`), asking Speys' `/ota/check` for this app's
 * own bundles (`app=matematik`). The app has no account and no backend of its own: Speys' backend only lists bundles.
 * Published with `bun run ota` (`scripts/ota.ts`).
 *
 * Quiet: a new bundle downloads in the background and takes over on the next launch or when the app goes to the
 * background; a bundle marked critical is applied at once. Only in the phone app; renders nothing. Its state is shown
 * in Profile → Uygulama hakkında (`useOtaStatus`, `checkOtaNow`, `applyOtaNow`). Every step goes to the console (`[OTA]`).
 *
 * The plugin must be in the store build: without it the first update can only come through the store.
 */
/** Speys' backend, where the bundles are listed (`scripts/ota.ts` passes the same one to the build). */
const API = process.env.NEXT_PUBLIC_SPEYS_API || "https://staging-mini-apps-center-8u7i.encr.app";
/** The build this app was compiled as (`next.config.ts`, from `android/app/build.gradle`). */
const BUILTIN_BUILD = Number(process.env.NEXT_PUBLIC_MM_BUILD || 0);
const BUILTIN_VERSION = process.env.NEXT_PUBLIC_MM_VERSION || "";
const DOWNLOAD_TIMEOUT_MS = 120_000;
/** On resume, ask the server again only after this long. */
const RECHECK_AFTER_MS = 30 * 60_000;
const ATTEMPT_KEY = "mm.ota.attempt";

interface Bundle {
  version: string;
  build_number: number;
  bundle_url: string;
  is_critical?: boolean;
  manifest_url?: string;
}

interface ManifestEntry {
  file_name: string;
  file_hash: string;
  download_url: string;
}

/** Capgo's version label: `1.0-b7`. The build number is read back from it. */
const label = (version: string, build: number) => `${version}-b${build}`;
function buildOf(version: string | undefined): number | null {
  const match = version?.match(/-b(\d+)$/);
  return match ? Number(match[1]) : null;
}

/** The bundle that is running: the store build's own, or an update (`0.1.1-b5`). */
async function running(): Promise<{ version: string; build: number }> {
  try {
    const { bundle } = await CapacitorUpdater.current();
    const build = bundle.id !== "builtin" ? buildOf(bundle.version) : null;
    if (build !== null) return { version: bundle.version.replace(/-b\d+$/, ""), build };
  } catch {
    // fall through
  }
  return { version: BUILTIN_VERSION, build: BUILTIN_BUILD };
}
const runningBuild = async () => (await running()).build;

// ---- log ----

/** Every step, in the console (`[OTA]`); a failure also shows in Settings, under the version row (`OtaStatus.error`). */
function otaLog(text: string, level: "info" | "warn" | "error" = "info") {
  console[level === "info" ? "log" : level]("[OTA]", text);
}

const describe = (error: unknown) => (error instanceof Error ? error.message : typeof error === "string" ? error : JSON.stringify(error));

// ---- state, for Settings ----

export interface OtaStatus {
  /** False on the web: nothing to update. */
  native: boolean;
  version: string;
  build: number;
  /** The server's newest bundle, once asked. */
  latestBuild: number | null;
  /** Downloaded, waiting for the next launch. */
  pendingBuild: number | null;
  state: "idle" | "checking" | "downloading" | "upToDate" | "failed";
  /** What went wrong, shown small under the message: at which step and the plugin's or the network's own words. */
  error: string | null;
}
let status: OtaStatus = {
  native: false,
  version: BUILTIN_VERSION,
  build: BUILTIN_BUILD,
  latestBuild: null,
  pendingBuild: null,
  state: "idle",
  error: null,
};
const listeners = new Set<() => void>();
function setStatus(patch: Partial<OtaStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useOtaStatus = () => useSyncExternalStore(subscribe, () => status, () => status);

async function refreshStatus() {
  const now = await running();
  const next = await CapacitorUpdater.getNextBundle().catch(() => null);
  const pending = next?.id && next.status !== "error" ? buildOf(next.version) : null;
  setStatus({ native: true, ...now, pendingBuild: pending !== null && pending > now.build ? pending : null });
}

/** Settings' "check for updates": asks now, however recently it last asked. */
export const checkOtaNow = () => checkForUpdate();
/** Settings' "update now": the downloaded bundle takes over at once (the page reloads). */
export const applyOtaNow = async () => {
  try {
    localStorage.removeItem(ATTEMPT_KEY);
  } catch {
    // ignore
  }
  return applyPending();
};

/**
 * Applies a bundle downloaded in an earlier session. The plugin's `next` mark is only used when the app goes to the
 * background; an app killed without that would keep running the old bundle (Speys, same note). `set` reloads the page:
 * nothing after it runs.
 */
async function applyPending(): Promise<boolean> {
  const next = await CapacitorUpdater.getNextBundle().catch(() => null);
  if (!next?.id || next.status === "error") {
    if (next?.id) otaLog(`pending ${next.id} (${next.version}) has status error, not applied`, "warn");
    return false;
  }
  const { bundle: current } = await CapacitorUpdater.current();
  if (next.id === current.id) return false;
  const nextBuild = buildOf(next.version);
  const now = await runningBuild();
  if (nextBuild !== null && nextBuild <= now) {
    otaLog(`pending ${next.version} is not newer than running b${now}, skipped`);
    return false;
  }

  // The same bundle tried a moment ago and still not running: the plugin can't apply it; don't loop.
  try {
    const last = JSON.parse(localStorage.getItem(ATTEMPT_KEY) ?? "null") as { id: string; at: number } | null;
    if (last?.id === next.id && Date.now() - last.at < 10 * 60_000) {
      otaLog(`pending ${next.version} was tried a moment ago and is still not running; waiting`, "warn");
      return false;
    }
    localStorage.setItem(ATTEMPT_KEY, JSON.stringify({ id: next.id, at: Date.now() }));
  } catch {
    // no storage: the two checks above still hold
  }
  otaLog(`applying ${next.version} (${next.id}): the page reloads`);
  await CapacitorUpdater.set({ id: next.id });
  return true;
}

async function fetchManifest(url: string): Promise<ManifestEntry[] | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      otaLog(`manifest HTTP ${res.status}: falling back to the zip`, "warn");
      return null;
    }
    const data = (await res.json()) as ManifestEntry[];
    if (!Array.isArray(data) || !data.length) {
      otaLog("manifest empty: falling back to the zip", "warn");
      return null;
    }
    otaLog(`manifest: ${data.length} files`);
    return data;
  } catch (error) {
    otaLog(`manifest failed (${describe(error)}): falling back to the zip`, "warn");
    return null;
  }
}

let busy = false;
let lastCheck = 0;

async function checkForUpdate() {
  if (!Capacitor.isNativePlatform()) return;
  if (busy) {
    otaLog("check asked while one is still running: ignored", "warn");
    return;
  }
  busy = true;
  lastCheck = Date.now();
  setStatus({ state: "checking", error: null });
  let step = "check";
  try {
    const current = await runningBuild();
    const query = new URLSearchParams({ app: "matematik", platform: Capacitor.getPlatform(), currentBuildNumber: String(current) });
    otaLog(`check: running b${current}, asking ${API}/ota/check`);
    const res = await fetch(`${API}/ota/check?${query}`, { cache: "no-store" });
    const body = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status} ${body.slice(0, 200)}`);
    const { updateAvailable, latestBundle } = JSON.parse(body) as { updateAvailable: boolean; latestBundle?: Bundle };
    otaLog(`server: ${updateAvailable && latestBundle ? `${latestBundle.version} b${latestBundle.build_number}` : "nothing newer"}`);
    if (!updateAvailable || !latestBundle || latestBundle.build_number <= current) {
      setStatus({ state: "upToDate", latestBuild: latestBundle?.build_number ?? current });
      return;
    }
    setStatus({ latestBuild: latestBundle.build_number });

    // Already downloaded and waiting: nothing to fetch.
    const next = await CapacitorUpdater.getNextBundle().catch(() => null);
    if (next?.id && buildOf(next.version) === latestBundle.build_number) {
      otaLog(`b${latestBundle.build_number} already downloaded, waiting for the next launch`);
      setStatus({ state: "idle", pendingBuild: latestBundle.build_number });
      return;
    }
    setStatus({ state: "downloading" });
    step = "download";

    const manifest = latestBundle.manifest_url ? await fetchManifest(latestBundle.manifest_url) : null;
    otaLog(`download ${label(latestBundle.version, latestBundle.build_number)} ${manifest ? "(changed files only)" : `(zip ${latestBundle.bundle_url})`}`);
    const bundle = (await Promise.race([
      // With a manifest only the changed files download; `url` (the full zip) is the required fallback.
      CapacitorUpdater.download({
        url: latestBundle.bundle_url,
        version: label(latestBundle.version, latestBundle.build_number),
        ...(manifest ? { manifest } : {}),
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("download timed out")), DOWNLOAD_TIMEOUT_MS)),
    ])) as BundleInfo;

    otaLog(`downloaded: ${bundle.id} (${bundle.version}, ${bundle.status})`);
    step = "apply";
    if (latestBundle.is_critical) await CapacitorUpdater.set({ id: bundle.id });
    else await CapacitorUpdater.next({ id: bundle.id });
    otaLog(latestBundle.is_critical ? "critical: applied now" : "queued for the next launch");
    setStatus({ state: "idle", pendingBuild: latestBundle.build_number });
  } catch (error) {
    console.warn("[OTA]", step, error);
    const message = describe(error);
    otaLog(`${step} failed: ${message}`, "error");
    setStatus({ state: "failed", error: `${step}: ${message}` });
  } finally {
    busy = false;
  }
}

export default function OtaUpdater() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    otaLog(`launch: built-in ${BUILTIN_VERSION || "?"} b${BUILTIN_BUILD}`);
    // As early as possible: without it the plugin rolls the bundle back after `appReadyTimeout`.
    CapacitorUpdater.notifyAppReady()
      .then((r) => otaLog(`notifyAppReady ok: running ${r.bundle.version} (${r.bundle.id})`))
      .catch((error) => otaLog(`notifyAppReady failed: ${describe(error)}`, "error"));
    void refreshStatus();

    // The plugin's own events, so a failure inside it shows in the log too. Since 9.0 it has one listener,
    // `updaterEvent`, with the event's name in `type`.
    let lastPercent = -1;
    const events = [
      CapacitorUpdater.addListener("updaterEvent", (event) => {
        switch (event.type) {
          case "download": {
            const step = Math.floor(event.data.percent / 25) * 25;
            if (step !== lastPercent) {
              lastPercent = step;
              otaLog(`downloading ${event.data.percent}%`);
            }
            break;
          }
          case "downloadComplete":
            otaLog(`plugin: download complete ${event.data.bundle.version}`);
            break;
          case "downloadFailed":
            otaLog(`plugin: download failed ${event.data.version}`, "error");
            break;
          case "updateFailed":
            otaLog(`plugin: update failed ${event.data.bundle.version}, rolled back`, "error");
            break;
          case "appReloaded":
            otaLog("plugin: app reloaded");
            break;
        }
      }),
    ];

    const timer = window.setTimeout(() => {
      void (async () => {
        if (await applyPending().catch(() => false)) return;
        await checkForUpdate();
      })();
    }, 1500);

    const listener = App.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) return;
      void CapacitorUpdater.notifyAppReady().catch(() => {});
      if (Date.now() - lastCheck > RECHECK_AFTER_MS) void checkForUpdate();
    });

    return () => {
      window.clearTimeout(timer);
      void listener.then((l) => l.remove());
      for (const e of events) void e.then((l) => l.remove());
    };
  }, []);

  return null;
}

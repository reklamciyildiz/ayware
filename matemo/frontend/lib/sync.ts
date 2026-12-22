"use client";

import { useSyncExternalStore } from "react";
import { accountToken, currentAccount, onAccountChange } from "./account";
import { AywareError, aywareFetch, type AywareChild, type AywareChildState } from "./ayware";
import { t } from "./i18n";
import { isSynced, mergeDocs, toDoc, type SyncDoc } from "./sync-merge";
import { watchWrites, writeSynced } from "./storage";

/**
 * The child's progress in the grown-up's account (Selim, 9 December 2026: "bu cihazdaki ilerlemeyi başka cihazda da
 * gösterebilmeliyim"). Ayware keeps Matemo's children per account and one document of progress per child, with a
 * version so two devices can't overwrite each other unseen (`apps/ayware/backend/matemo`).
 *
 * The device is tied to one child of the account. The first time, the device asks whose progress this is when the
 * account already has children, and opens the first child by itself when it has none. From then on the device and the
 * account meet (lib/sync-merge.ts) when the app opens or comes back to the front, every two minutes while it is on
 * screen, and a few seconds after something is written. The device keeps playing without the account; what was
 * written meanwhile goes up the next time.
 *
 * Kept in `mm.sync` (stays on the device): when each record was last written here, and the tie to the child.
 */

const KEY = "mm.sync";
const AFTER_WRITE_MS = 4000;
const WHILE_OPEN_MS = 2 * 60 * 1000;

interface Link {
  uid: string;
  childId: string;
  childName: string;
  childGrade: number | null;
  version: number;
  syncedAt?: number;
}

interface Stored {
  times: Record<string, number>;
  link?: Link;
}

function readStoredSync(): Stored {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Stored> | null;
    return { times: value?.times ?? {}, ...(value?.link ? { link: value.link } : {}) };
  } catch {
    return { times: {} };
  }
}

function saveStoredSync(value: Stored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage full: the times are lost, the next meeting settles by the account's.
  }
}

// ---------- what the account page shows ----------

export type SyncPhase = "off" | "choose" | "working" | "synced" | "offline";

export interface SyncView {
  phase: SyncPhase;
  /** `choose`: the account's children, to pick whose progress this device holds. */
  children: AywareChild[];
  childName?: string;
  syncedAt?: number;
}

const OFF: SyncView = { phase: "off", children: [] };
let view: SyncView = OFF;
const viewers = new Set<() => void>();

function show(next: Partial<SyncView>) {
  view = { ...view, ...next };
  for (const viewer of viewers) viewer();
}

export function useSync(): SyncView {
  return useSyncExternalStore(
    (viewer) => {
      viewers.add(viewer);
      return () => viewers.delete(viewer);
    },
    () => view,
    () => OFF,
  );
}

// ---------- the device's side ----------

function readLocal(times: Record<string, number>): SyncDoc {
  const doc: SyncDoc = { format: 1, values: {}, times: {} };
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && isSynced(key)) doc.values[key] = localStorage.getItem(key);
  }
  for (const [key, time] of Object.entries(times)) {
    if (!isSynced(key)) continue;
    // Written here and gone since: removed on this device.
    if (!(key in doc.values)) doc.values[key] = null;
    doc.times[key] = time;
  }
  return doc;
}

const parsed = <T>(raw: string | null | undefined, fallback: T): T => {
  try {
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
};

const childPath = (id: string) => `/matemo/children/${encodeURIComponent(id)}`;

/** The child's name and grade on this device, for a new child on the account. */
function localChild(): { name: string; grade: number | null } {
  const name = parsed<string>(localStorage.getItem("mm.name"), "").trim().slice(0, 40);
  const grade = parsed<number | null>(localStorage.getItem("mm.grade"), null);
  return { name: name || t("sync.unnamed"), grade: Number.isInteger(grade) ? grade : null };
}

// ---------- meeting the account ----------

let running = false;
let again = false;
/** Something was written here and hasn't gone up yet. */
let pending = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function syncSoon(ms: number) {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), ms);
}

/** The device and the account meet: what is newer on either side goes to the other. */
export async function syncNow(): Promise<void> {
  const user = currentAccount().user;
  const stored = readStoredSync();
  const link = stored.link;
  if (!user || !link || link.uid !== user.uid) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  pending = false;
  show({ phase: view.phase === "synced" ? "synced" : "working", childName: link.childName });
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const token = await accountToken();
      if (!token) return;
      const remote = await aywareFetch<AywareChildState>(`${childPath(link.childId)}/state`, token);
      const before = readStoredSync();
      const local = readLocal(before.times);
      const merged = mergeDocs(local, toDoc(remote.state));

      // What the account has newer comes down, unless it was written here while the call was out.
      for (const key of merged.toLocal) {
        if ((localStorage.getItem(key) ?? null) !== (local.values[key] ?? null)) continue;
        writeSynced(key, merged.doc.values[key]);
        before.times[key] = merged.doc.times[key] ?? 0;
      }

      let version = remote.version;
      if (merged.remoteChanged) {
        const saved = await aywareFetch<{ saved: boolean; version: number }>(`${childPath(link.childId)}/state`, token, {
          method: "PUT",
          body: JSON.stringify({ state: merged.doc, baseVersion: remote.version }),
        });
        if (!saved.saved) continue; // Another device saved first: meet again with its version.
        version = saved.version;
      }

      const next = { ...link, version, syncedAt: Date.now() };
      const profile = localChild();
      if (profile.name !== link.childName || profile.grade !== link.childGrade) {
        await aywareFetch(childPath(link.childId), token, { method: "PATCH", body: JSON.stringify(profile) }).catch(() => {});
        next.childName = profile.name;
        next.childGrade = profile.grade;
      }
      saveStoredSync({ ...readStoredSync(), times: before.times, link: next });
      show({ phase: "synced", childName: next.childName, syncedAt: next.syncedAt });
      return;
    }
    show({ phase: "offline" });
  } catch (error) {
    if (error instanceof AywareError && error.status === 404) {
      // The child was removed from the account on another device: this one asks again.
      saveStoredSync({ times: readStoredSync().times });
      void beginLink();
      return;
    }
    console.warn("[sync] failed", error);
    show({ phase: "offline" });
  } finally {
    running = false;
    if (again) {
      again = false;
      syncSoon(0);
    }
  }
}

// ---------- tying the device to a child ----------

let linking = false;

async function beginLink(): Promise<void> {
  const user = currentAccount().user;
  if (!user || linking) return;
  linking = true;
  show({ phase: "working", children: [] });
  try {
    const token = await accountToken();
    if (!token) return;
    const { children } = await aywareFetch<{ children: AywareChild[] }>("/matemo/children", token);
    if (children.length) show({ phase: "choose", children });
    else await linkTo(await createChild(token), user.uid);
  } catch (error) {
    console.warn("[sync] link failed", error);
    show({ phase: "offline" });
  } finally {
    linking = false;
  }
}

async function createChild(token: string): Promise<AywareChild> {
  return aywareFetch<AywareChild>("/matemo/children", token, { method: "POST", body: JSON.stringify(localChild()) });
}

async function linkTo(child: AywareChild, uid: string): Promise<void> {
  const stored = readStoredSync();
  saveStoredSync({
    ...stored,
    link: { uid, childId: child.id, childName: child.name, childGrade: child.grade, version: 0 },
  });
  show({ phase: "working", children: [], childName: child.name });
  await syncNow();
}

/**
 * The answer to "whose progress is this?": one of the account's children, or a new one from this device's profile.
 * Joining a child keeps both sides' stars and best results; for the rest the account's latest stays (lib/sync-merge.ts).
 */
export async function chooseChild(choice: AywareChild | "new"): Promise<void> {
  const user = currentAccount().user;
  if (!user) return;
  show({ phase: "working", children: [] });
  try {
    if (choice !== "new") return await linkTo(choice, user.uid);
    const token = await accountToken();
    if (!token) return;
    await linkTo(await createChild(token), user.uid);
  } catch (error) {
    console.warn("[sync] link failed", error);
    show({ phase: "offline" });
  }
}

/** After the account is deleted: the device keeps its progress and forgets the child. */
export function forgetLink() {
  saveStoredSync({ times: readStoredSync().times });
  show(OFF);
}

// ---------- following the app ----------

/** Meets the account again; a device whose first tie failed (no connection, server down) tries the tie again. */
function refresh() {
  const user = currentAccount().user;
  if (!user || view.phase === "choose") return;
  if (readStoredSync().link?.uid === user.uid) syncSoon(0);
  else void beginLink();
}

let started = false;

/** Once, when the app opens (`AccountHost`): follows the account, the writes and the app coming to the front. */
export function startSync(): void {
  if (started || typeof window === "undefined") return;
  started = true;

  watchWrites((key) => {
    if (!isSynced(key)) return;
    const stored = readStoredSync();
    if (!stored.link) return;
    stored.times[key] = Date.now();
    saveStoredSync(stored);
    pending = true;
    syncSoon(AFTER_WRITE_MS);
  });

  let uid: string | null = null;
  const follow = () => {
    const { ready, user } = currentAccount();
    if (!ready || (user?.uid ?? null) === uid) return;
    uid = user?.uid ?? null;
    if (!user) return show(OFF);
    const link = readStoredSync().link;
    if (link?.uid === user.uid) {
      show({ phase: "working", children: [], childName: link.childName, syncedAt: link.syncedAt });
      syncSoon(0);
    } else {
      void beginLink();
    }
  };
  onAccountChange(follow);
  follow();

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refresh();
    else if (pending) syncSoon(0); // Going to the back with a write waiting: send it now.
  });
  setInterval(() => {
    if (document.visibilityState === "visible") refresh();
  }, WHILE_OPEN_MS);
}

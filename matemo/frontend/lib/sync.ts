"use client";

import { useSyncExternalStore } from "react";
import { accountToken, currentAccount, onAccountChange } from "./account";
import { clearAssignments } from "./assignments-store";
import { AywareError, aywareFetch, type AywareChild, type AywareChildState } from "./ayware";
import { t } from "./i18n";
import { arrive, depart, notThePupils, type Stored } from "./sync-aside";
import { NAME_MAX } from "./profile";
import { isSynced, mergeDocs, toDoc, type SyncDoc } from "./sync-merge";
import { readStored, watchWrites, writeStored, writeSynced } from "./storage";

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
 *
 * A school pupil (an account the school opened, `school:` uid) has exactly one child, its own: it is tied to it
 * without a question and can't add one. The device's progress from before goes aside while the pupil holds the device
 * and comes back when it signs out (lib/sync-aside.ts): never joined into the school's account.
 */

const KEY = "mm.sync";
const AFTER_WRITE_MS = 4000;
const WHILE_OPEN_MS = 2 * 60 * 1000;

function readStoredSync(): Stored {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Stored> | null;
    return {
      times: value?.times ?? {},
      ...(value?.link ? { link: value.link } : {}),
      ...(value?.pupil ? { pupil: value.pupil } : {}),
      ...(value?.aside ? { aside: value.aside } : {}),
    };
  } catch {
    return { times: {} };
  }
}

/** Every localStorage entry, for setting aside and clearing. */
function allLocal(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    const value = key ? localStorage.getItem(key) : null;
    if (key && value !== null) out[key] = value;
  }
  return out;
}

/** The account's child this device is tied to (its assignments are the ones Ödevlerim shows; lib/assignments-store.ts). */
export const linkedChild = (): { uid: string; childId: string } | null => {
  if (typeof window === "undefined") return null;
  const link = readStoredSync().link;
  return link ? { uid: link.uid, childId: link.childId } : null;
};

/** A school pupil holds this device (`AccountHost` starts the account for it even without the account's trace). */
export const pupilOnDevice = () => typeof window !== "undefined" && !!readStoredSync().pupil;

function saveStoredSync(value: Stored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage full: the times are lost, the next meeting settles by the account's.
  }
}

// ---------- what the account page shows ----------

/** `name`: a new child is to be opened on the account and this device has no name for it: the page asks. */
export type SyncPhase = "off" | "choose" | "name" | "working" | "synced" | "offline";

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

/** The child's name and grade on this device; the name empty when the child hasn't written one. */
function localChild(): { name: string; grade: number | null } {
  const name = parsed<string>(localStorage.getItem("mm.name"), "").trim().slice(0, 40);
  const grade = parsed<number | null>(localStorage.getItem("mm.grade"), null);
  return { name, grade: Number.isInteger(grade) ? grade : null };
}

const hasLocalName = () => localChild().name !== "";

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
      for (const key of notThePupils(allLocal(), before)) writeSynced(key, null);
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
      const here = localChild();
      // A pupil's name is the school's; only a parent renames a child (the backend refuses the rest). An empty name
      // here renames nothing: the account's child keeps its own.
      const profile = { name: here.name || link.childName, grade: here.grade };
      if (!before.pupil && (profile.name !== link.childName || profile.grade !== link.childGrade)) {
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
      const rest = readStoredSync();
      delete rest.link;
      saveStoredSync(rest);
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
    if (user.pupil) {
      // The school's account is the pupil's one child: no question, no new child.
      if (!children[0]) throw new Error("no child for the pupil");
      await linkTo(children[0], user.uid);
      // A pupil starting afresh on this device is called as the school knows it.
      if (!readStored<string>("mm.name", "").trim()) writeStored("mm.name", children[0].name.trim().slice(0, 24));
    } else if (children.length) show({ phase: "choose", children });
    // A new child on the account is opened with the child's own name: asked first when this device has none.
    else if (!hasLocalName()) show({ phase: "name", children: [] });
    else await linkTo(await createChild(token), user.uid);
  } catch (error) {
    console.warn("[sync] link failed", error);
    show({ phase: "offline" });
  } finally {
    linking = false;
  }
}

async function createChild(token: string): Promise<AywareChild> {
  const { name, grade } = localChild();
  return aywareFetch<AywareChild>("/matemo/children", token, { method: "POST", body: JSON.stringify({ name: name || t("sync.unnamed"), grade }) });
}

async function linkTo(child: AywareChild, uid: string): Promise<void> {
  // A device with no name takes the account's child's: it is that child playing here.
  if (!hasLocalName() && child.name.trim()) writeStored("mm.name", child.name.trim().slice(0, NAME_MAX));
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
  if (!user || user.pupil) return;
  if (choice === "new" && !hasLocalName()) return show({ phase: "name", children: [] });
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

/**
 * The answer to "what is the child's name?" (asked after a parent's sign-in when this device has none and a new child
 * is to be opened on the account): the name goes on the device's profile and the account's child opens with it.
 */
export async function giveChildName(name: string): Promise<boolean> {
  const user = currentAccount().user;
  const clean = name.trim().replace(/\s+/g, " ").slice(0, NAME_MAX);
  if (!user || user.pupil || !clean) return false;
  writeStored("mm.name", clean);
  show({ phase: "working", children: [] });
  try {
    const token = await accountToken();
    if (!token) return false;
    await linkTo(await createChild(token), user.uid);
    return true;
  } catch (error) {
    console.warn("[sync] link failed", error);
    show({ phase: "offline" });
    return false;
  }
}

/** After the account is deleted: the device keeps its progress and forgets the child. */
export function forgetLink() {
  saveStoredSync({ times: readStoredSync().times });
  clearAssignments();
  show(OFF);
}

// ---------- a school pupil ----------

/** A pupil signed in: the device's progress goes aside, the pupil plays on its own (lib/sync-aside.ts). */
function pupilArrives(uid: string) {
  const { stored, clear } = arrive(allLocal(), readStoredSync(), uid);
  saveStoredSync(stored);
  for (const key of clear) writeSynced(key, null);
}

/** The pupil signed out: its records leave the device, the progress from before comes back. */
function pupilLeaves() {
  const stored = readStoredSync();
  const { stored: next, clear, restore } = depart(allLocal(), stored);
  for (const key of clear) writeSynced(key, null);
  for (const [key, value] of Object.entries(restore)) writeSynced(key, value);
  saveStoredSync(next);
  clearAssignments();
  show(OFF);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Before a pupil signs out: everything written here goes to the account first, since signing out clears it from the
 * device. False when that didn't happen (no connection): the account page asks before going on.
 */
export async function saveBeforeSignOut(): Promise<boolean> {
  clearTimeout(timer);
  for (let i = 0; running && i < 50; i++) await sleep(200);
  await syncNow();
  const user = currentAccount().user;
  return !pending && view.phase === "synced" && !!user && readStoredSync().link?.uid === user.uid;
}

// ---------- following the app ----------

/** Meets the account again; a device whose first tie failed (no connection, server down) tries the tie again. */
function refresh() {
  const user = currentAccount().user;
  if (!user || view.phase === "choose" || view.phase === "name") return;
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
    // A pupil's writes count before its tie is made too: they are its own (lib/sync-aside.ts `notThePupils`).
    if (!stored.link && !stored.pupil) return;
    stored.times[key] = Date.now();
    saveStoredSync(stored);
    pending = true;
    syncSoon(AFTER_WRITE_MS);
  });

  let uid: string | null = null;
  const follow = () => {
    const { ready, user } = currentAccount();
    if (!ready) return;
    // Whoever holds the device now, a pupil who isn't them has left: before anything else (the tie, a new pupil).
    const holder = readStoredSync().pupil;
    if (holder && holder !== user?.uid) pupilLeaves();
    // The kept assignments are only ever the signed-in account's (lib/assignments-store.ts).
    clearAssignments(user?.uid);
    if (user?.pupil && readStoredSync().pupil !== user.uid) pupilArrives(user.uid);
    if ((user?.uid ?? null) === uid) return;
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

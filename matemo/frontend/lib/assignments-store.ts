"use client";

import { useEffect, useSyncExternalStore } from "react";
import { accountToken, currentAccount, useAccount } from "./account";
import { aywareFetch } from "./ayware";
import { parseAssignments, type Assignment } from "./assignments";
import { linkedChild, useSync } from "./sync";
import { readStored, useStored, writeSynced } from "./storage";

/**
 * The assignments of whoever plays here, from Ayware (lib/assignments.ts), for the one Ödevlerim screen:
 * - a school pupil: its teacher's (`GET /matemo/assignments`);
 * - a child on a device tied to a parent's account (lib/sync.ts): what the parent gave it and, when the parent linked
 *   it to its school, the school's (`GET /matemo/children/:id/assignments`).
 * The last list read is kept on the device (`mm.assignments`, never synced) so it shows without a connection; it goes
 * when the account signs out or another one signs in (lib/sync.ts) and is never shown to anyone else. Playing without
 * an account, there is none.
 */

const KEY = "mm.assignments";
/** Asked again at most this often while pages come and go. */
const FRESH_MS = 30 * 1000;

interface Kept {
  uid: string;
  /** The parent's child it was read for; absent for a pupil's. */
  childId?: string;
  at: number;
  assignments: Assignment[];
}

export type AssignmentsStatus = "idle" | "loading" | "offline";

let status: AssignmentsStatus = "idle";
let askedAt = 0;
let askedFor = "";
const viewers = new Set<() => void>();

function setStatus(next: AssignmentsStatus) {
  status = next;
  for (const viewer of viewers) viewer();
}

function useStatus(): AssignmentsStatus {
  return useSyncExternalStore(
    (viewer) => {
      viewers.add(viewer);
      return () => viewers.delete(viewer);
    },
    () => status,
    () => "idle" as AssignmentsStatus,
  );
}

/** Signing out or another account: the kept list goes, unless it is the account `keepFor`'s. */
export function clearAssignments(keepFor?: string) {
  const kept = readStored<Kept | null>(KEY, null);
  if (kept !== null && kept.uid !== keepFor) writeSynced(KEY, null);
  if (kept?.uid !== keepFor) askedAt = 0;
  setStatus("idle");
}

/** Whose list this is: a pupil's own, or the parent's child this device is tied to; null: nobody's. */
interface Source {
  uid: string;
  childId?: string;
}

const sourceKey = (s: Source) => `${s.uid}:${s.childId ?? ""}`;
const pathOf = (s: Source) => (s.childId ? `/matemo/children/${encodeURIComponent(s.childId)}/assignments` : "/matemo/assignments");

async function refresh(source: Source, force = false) {
  const key = sourceKey(source);
  if (status === "loading" || (!force && askedFor === key && Date.now() - askedAt < FRESH_MS)) return;
  askedAt = Date.now();
  askedFor = key;
  setStatus("loading");
  try {
    const token = await accountToken();
    if (!token) throw new Error("no token");
    const answer = await aywareFetch<unknown>(pathOf(source), token);
    // Signed out (or tied to another child) while the call was out: nothing is kept.
    const now = currentSource();
    if (!now || sourceKey(now) !== key) return setStatus("idle");
    const kept: Kept = { ...source, at: Date.now(), assignments: parseAssignments(answer) };
    writeSynced(KEY, JSON.stringify(kept));
    setStatus("idle");
  } catch (error) {
    console.warn("[assignments] not read", error);
    setStatus("offline");
  }
}

function currentSource(): Source | null {
  const user = currentAccount().user;
  if (!user) return null;
  if (user.pupil) return { uid: user.uid };
  const link = linkedChild();
  return link && link.uid === user.uid ? { uid: user.uid, childId: link.childId } : null;
}

export interface AssignmentsView {
  /** Whether there is a list here: a signed-in pupil, or a device tied to a parent's child (or the kept list says so before the account has answered). */
  shown: boolean;
  assignments: Assignment[];
  /** When the shown list was read; null: never yet. */
  readAt: number | null;
  status: AssignmentsStatus;
  retry: () => void;
}

/** The kept list at once, then Ayware's; nothing for a child playing without an account. */
export function useAssignments(): AssignmentsView {
  const account = useAccount();
  // The tie to a child settles after the account (lib/sync.ts): drawn again when it does.
  const sync = useSync();
  const kept = useStored<Kept | null>(KEY, null);
  const current = useStatus();
  const source = account.ready ? currentSource() : null;
  const key = source ? sourceKey(source) : null;

  useEffect(() => {
    const now = currentSource();
    if (now) void refresh(now);
  }, [key, sync.phase]);

  // Before Firebase has answered, the kept list (it is only there while its account is signed in); after, only its own.
  const mine = kept && (account.ready ? !!source && kept.uid === source.uid && (kept.childId ?? "") === (source.childId ?? "") : true) ? kept : null;
  return {
    shown: !!source || (!account.ready && !!kept),
    assignments: mine?.assignments ?? [],
    readAt: mine?.at ?? null,
    status: current,
    retry: () => {
      const now = currentSource();
      if (now) void refresh(now, true);
    },
  };
}

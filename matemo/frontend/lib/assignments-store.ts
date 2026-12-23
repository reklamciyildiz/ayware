"use client";

import { useEffect, useSyncExternalStore } from "react";
import { accountToken, currentAccount, useAccount } from "./account";
import { aywareFetch } from "./ayware";
import { parseAssignments, type Assignment } from "./assignments";
import { readStored, useStored, writeSynced } from "./storage";

/**
 * A school pupil's assignments from Ayware (lib/assignments.ts). The last list read is kept on the device
 * (`mm.assignments`, never synced) so it shows without a connection; it is removed when the pupil signs out
 * (lib/sync.ts) and is never shown to anyone else: not to a parent's account, not to a child playing without one.
 */

const KEY = "mm.assignments";
/** Asked again at most this often while pages come and go. */
const FRESH_MS = 30 * 1000;

interface Kept {
  uid: string;
  at: number;
  assignments: Assignment[];
}

export type AssignmentsStatus = "idle" | "loading" | "offline";

let status: AssignmentsStatus = "idle";
let askedAt = 0;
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

/** Signing out, or an account that isn't a pupil's: the kept list goes. */
export function clearAssignments() {
  if (readStored<Kept | null>(KEY, null) !== null) writeSynced(KEY, null);
  askedAt = 0;
  setStatus("idle");
}

async function refresh(uid: string, force = false) {
  if (status === "loading" || (!force && Date.now() - askedAt < FRESH_MS)) return;
  askedAt = Date.now();
  setStatus("loading");
  try {
    const token = await accountToken();
    if (!token) throw new Error("no token");
    const answer = await aywareFetch<unknown>("/matemo/assignments", token);
    // Signed out while the call was out: nothing is kept.
    if (currentAccount().user?.uid !== uid) return setStatus("idle");
    const kept: Kept = { uid, at: Date.now(), assignments: parseAssignments(answer) };
    writeSynced(KEY, JSON.stringify(kept));
    setStatus("idle");
  } catch (error) {
    console.warn("[assignments] not read", error);
    setStatus("offline");
  }
}

export interface AssignmentsView {
  /** Whether the person here is a signed-in pupil (or the kept list says so before the account has answered). */
  pupil: boolean;
  assignments: Assignment[];
  /** When the shown list was read; null: never yet. */
  readAt: number | null;
  status: AssignmentsStatus;
  retry: () => void;
}

/** The pupil's assignments: the kept list at once, then the backend's; nothing for anyone who isn't a pupil. */
export function useAssignments(): AssignmentsView {
  const account = useAccount();
  const kept = useStored<Kept | null>(KEY, null);
  const current = useStatus();
  const user = account.user;
  const uid = user?.pupil ? user.uid : null;

  useEffect(() => {
    if (uid) void refresh(uid);
  }, [uid]);

  // Before Firebase has answered, the kept list (it is only there while a pupil is signed in); after, only the pupil's.
  const mine = kept && (account.ready ? kept.uid === uid : true) ? kept : null;
  return {
    pupil: !!uid || (!account.ready && !!kept),
    assignments: mine?.assignments ?? [],
    readAt: mine?.at ?? null,
    status: current,
    retry: () => uid && void refresh(uid, true),
  };
}

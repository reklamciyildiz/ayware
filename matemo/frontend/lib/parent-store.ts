"use client";

import { useCallback, useEffect, useState } from "react";
import { accountToken } from "./account";
import { AywareError, aywareFetch, type AywareChild } from "./ayware";
import { linkProblem, parseProgress, parseSchool, type ChildProgress, type LinkedSchool, type LinkProblem } from "./parent";
import { parseChildAssignment, parseChildAssignments, type ChildAssignment } from "./parent-assignments";

/**
 * A parent's children and what each did, from Ayware (lib/parent.ts reads it). Kept in memory only, so going from the
 * list to a child and back shows the last answer at once while the new one comes; nothing of it is written on the
 * device (the device may be the child's).
 */

export type LoadStatus = "loading" | "ready" | "offline" | "error" | "missing";

export interface ChildRow {
  child: AywareChild;
  /** Null when this child's progress couldn't be read (the list still shows the child). */
  progress: ChildProgress | null;
}

const childPath = (id: string) => `/matemo/children/${encodeURIComponent(id)}`;

let listCache: { uid: string; rows: ChildRow[] } | null = null;
const progressCache = new Map<string, ChildProgress>();

function failure(error: unknown): LoadStatus {
  if (error instanceof AywareError && error.status === 404) return "missing";
  if ((error instanceof AywareError && error.status === 0) || (typeof navigator !== "undefined" && !navigator.onLine)) return "offline";
  return "error";
}

async function token(): Promise<string> {
  const value = await accountToken();
  if (!value) throw new AywareError(401, "signed_out");
  return value;
}

async function readProgress(key: string, id: string): Promise<ChildProgress> {
  const progress = parseProgress(await aywareFetch<unknown>(`${childPath(id)}/progress`, key));
  progressCache.set(id, progress);
  return progress;
}

async function readChildren(uid: string): Promise<ChildRow[]> {
  const key = await token();
  const { children } = await aywareFetch<{ children: AywareChild[] }>("/matemo/children", key);
  const rows = await Promise.all(
    children.map(async (child) => ({ child, progress: await readProgress(key, child.id).catch(() => progressCache.get(child.id) ?? null) })),
  );
  listCache = { uid, rows };
  return rows;
}

export interface ChildrenView {
  status: LoadStatus;
  /** The last list read, shown while a new one comes and when the new one fails. */
  rows: ChildRow[] | null;
  retry: () => void;
}

/** The signed-in parent's children (`uid`), each with whether it played this week. */
export function useChildren(uid: string | null): ChildrenView {
  const [rows, setRows] = useState<ChildRow[] | null>(() => (listCache && listCache.uid === uid ? listCache.rows : null));
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    setStatus("loading");
    readChildren(uid)
      .then((next) => alive && (setRows(next), setStatus("ready")))
      .catch((error) => alive && setStatus(failure(error)));
    return () => {
      alive = false;
    };
  }, [uid, round]);

  const retry = useCallback(() => setRound((n) => n + 1), []);
  return { status, rows: uid ? rows : null, retry };
}

export interface ChildView {
  status: LoadStatus;
  child: AywareChild | null;
  progress: ChildProgress | null;
  retry: () => void;
}

/** One child of the signed-in parent and its progress. `missing`: not this account's child (or removed). */
export function useChild(uid: string | null, id: string | null): ChildView {
  const cachedChild = () => (listCache && listCache.uid === uid ? (listCache.rows.find((r) => r.child.id === id)?.child ?? null) : null);
  const [child, setChild] = useState<AywareChild | null>(cachedChild);
  const [progress, setProgress] = useState<ChildProgress | null>(() => (id ? (progressCache.get(id) ?? null) : null));
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!uid || !id) return;
    let alive = true;
    setStatus("loading");
    (async () => {
      const key = await token();
      const [{ children }, read] = await Promise.all([
        aywareFetch<{ children: AywareChild[] }>("/matemo/children", key),
        readProgress(key, id),
      ]);
      const found = children.find((c) => c.id === id) ?? null;
      if (!alive) return;
      if (!found) return setStatus("missing");
      setChild(found);
      setProgress(read);
      setStatus("ready");
    })().catch((error) => alive && setStatus(failure(error)));
    return () => {
      alive = false;
    };
  }, [uid, id, round]);

  const retry = useCallback(() => setRound((n) => n + 1), []);
  return { status, child, progress, retry };
}

// ---------- the child's assignments and its school (each its own call: one failing leaves the rest shown) ----------

/** One part of the child's page read from Ayware, the last answer kept in memory; `reload` asks again. */
function usePart<T>(uid: string | null, id: string | null, cache: Map<string, T>, read: (key: string, id: string) => Promise<T>) {
  const [value, setValue] = useState<T | null>(() => (id ? (cache.get(id) ?? null) : null));
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!uid || !id) return;
    let alive = true;
    setStatus("loading");
    (async () => read(await token(), id))()
      .then((next) => {
        cache.set(id, next);
        if (alive) (setValue(next), setStatus("ready"));
      })
      .catch((error) => alive && setStatus(failure(error)));
    return () => {
      alive = false;
    };
  }, [uid, id, round, cache, read]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  /** After a change made here: shown at once, then asked again. */
  const put = useCallback(
    (next: T) => {
      if (id) cache.set(id, next);
      setValue(next);
      setStatus("ready");
    },
    [id, cache],
  );
  return { status, value, reload, put };
}

const assignmentsCache = new Map<string, ChildAssignment[]>();
const readAssignments = async (key: string, id: string) =>
  parseChildAssignments(await aywareFetch<unknown>(`${childPath(id)}/assignments`, key));

export function useChildAssignments(uid: string | null, id: string | null) {
  const part = usePart(uid, id, assignmentsCache, readAssignments);
  return { status: part.status, assignments: part.value, retry: part.reload, put: part.put };
}

/** Gives the child an assignment; the new one comes back as the list shows it. */
export async function giveAssignment(id: string, body: { lessons: string[]; dueOn: string | null; note: string | null }): Promise<ChildAssignment> {
  const made = parseChildAssignment(await aywareFetch<unknown>(`${childPath(id)}/assignments`, await token(), { method: "POST", body: JSON.stringify(body) }));
  if (!made) throw new AywareError(500, "bad_answer");
  assignmentsCache.set(id, [made, ...(assignmentsCache.get(id) ?? []).filter((a) => a.id !== made.id)]);
  return made;
}

/** Takes back an assignment this account gave; one already gone counts as taken back. */
export async function removeAssignment(id: string, assignmentId: string): Promise<void> {
  try {
    await aywareFetch(`${childPath(id)}/assignments/${encodeURIComponent(assignmentId)}`, await token(), { method: "DELETE" });
  } catch (error) {
    if (!(error instanceof AywareError && error.status === 404)) throw error;
  }
  const kept = assignmentsCache.get(id);
  if (kept) assignmentsCache.set(id, kept.filter((a) => a.id !== assignmentId));
}

/** What the cache holds for a child now (after giving or removing, for the page to show it at once). */
export const keptAssignments = (id: string) => assignmentsCache.get(id) ?? [];

/** The school part: `{ school: null }` when the child isn't linked. */
interface SchoolPart {
  school: LinkedSchool | null;
}

const schoolCache = new Map<string, SchoolPart>();
const readSchool = async (key: string, id: string): Promise<SchoolPart> => ({
  school: parseSchool(await aywareFetch<unknown>(`${childPath(id)}/school`, key)),
});

export function useChildSchool(uid: string | null, id: string | null) {
  const part = usePart(uid, id, schoolCache, readSchool);
  return { status: part.status, school: part.value, retry: part.reload, put: part.put };
}

/** Links the child to its school account with the pupil's card; what went wrong in the parent's words (lib/parent.ts). */
export async function linkSchool(
  id: string,
  card: { code: string; username: string; password: string },
): Promise<{ ok: true; school: LinkedSchool | null } | { ok: false; problem: LinkProblem }> {
  try {
    const answer = await aywareFetch<unknown>(`${childPath(id)}/school`, await token(), {
      method: "POST",
      body: JSON.stringify({ code: card.code.trim(), username: card.username.trim(), password: card.password }),
    });
    const school = parseSchool(answer);
    schoolCache.set(id, { school });
    // The school's assignments come with the link: the list is read again next time.
    assignmentsCache.delete(id);
    return { ok: true, school };
  } catch (error) {
    if (error instanceof AywareError) return { ok: false, problem: linkProblem(error.status, error.code) };
    return { ok: false, problem: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "failed" };
  }
}

export async function unlinkSchool(id: string): Promise<void> {
  await aywareFetch(`${childPath(id)}/school`, await token(), { method: "DELETE" });
  schoolCache.set(id, { school: null });
  const kept = assignmentsCache.get(id);
  if (kept) assignmentsCache.set(id, kept.filter((a) => a.from !== "school"));
}

/**
 * Undo, as in Speys Business (`speys-business/frontend/lib/undo.ts`): a removal is done at once and offered back
 * ("… kaldırıldı · Geri al", `components/UndoBar.tsx`), no "are you sure". Ctrl+Z / ⌘Z takes back the last one on the
 * same page, outside text fields. Kept 10 minutes.
 */

export interface UndoEntry {
  id: number;
  message: string;
  path: string;
  at: number;
  run: () => Promise<unknown>;
}

export type UndoBarState =
  | { kind: "offer"; entry: UndoEntry }
  | { kind: "working"; entry: UndoEntry }
  | { kind: "done" | "failed"; id: number };

const KEEP_MS = 10 * 60_000;
const MAX = 20;

let stack: UndoEntry[] = [];
let bar: UndoBarState | null = null;
let seq = 0;
let busy = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const fresh = (e: UndoEntry) => Date.now() - e.at < KEEP_MS;
const here = () => (typeof window === "undefined" ? "" : window.location.pathname);

export function subscribeUndo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getUndoBar = (): UndoBarState | null => bar;

/** Done, and can be taken back. If `run` throws, the bar says it couldn't. */
export function offerUndo(message: string, run: () => Promise<unknown>): void {
  const entry: UndoEntry = { id: ++seq, message, path: here(), at: Date.now(), run };
  stack = [...stack.filter(fresh), entry].slice(-MAX);
  bar = { kind: "offer", entry };
  emit();
}

export const hasUndo = (): boolean => !busy && stack.some((e) => fresh(e) && e.path === here());

/** Takes back the given one, or this page's last one. */
export async function undo(entry?: UndoEntry): Promise<void> {
  const target = entry ?? [...stack].reverse().find((e) => fresh(e) && e.path === here());
  if (!target || busy) return;
  busy = true;
  stack = stack.filter((e) => e.id !== target.id);
  bar = { kind: "working", entry: target };
  emit();
  try {
    await target.run();
    bar = { kind: "done", id: ++seq };
  } catch {
    bar = { kind: "failed", id: ++seq };
  } finally {
    busy = false;
    emit();
  }
}

/** Closes the bar; the entry stays, Ctrl+Z still takes it back. */
export function closeUndoBar(): void {
  bar = null;
  emit();
}

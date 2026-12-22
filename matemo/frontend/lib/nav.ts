"use client";

import type { useRouter } from "next/navigation";

type Router = ReturnType<typeof useRouter>;

/**
 * Back is our own stack, not the browser's history (Selim, 7 December 2026: "geri tuşu sadece navigate back yapmasın
 * … ne neyden sonra geldi takip edelim"; the same as Speys's lib/back-nav.ts). `router.back()` went wherever the
 * browser had been: from a lobby reached through a result page, back led into the finished round again.
 *
 * Every page shown is written down (`recordVisit`, from `BackTracker` in the root layout). Back takes the last page
 * written before this one and drops it, so a page backed out of is never gone back into. Never gone back to:
 *
 *   1. A round's own pages (play, result, review): they are not written down. Back from a result is the lobby.
 *   2. A page under this one (`/games/hunt/beach` from `/games/hunt`): back goes up, not deeper.
 *
 * Nothing left (a page opened directly): the page's own parent, `fallback`, so back never leaves the app
 * (rules.speys.site/ui → Geri tuşu uygulamanın içinde bir yığındır).
 */
const KEY = "mm.back";
const MAX = 20;

/** Pages of a round (a lesson is one too): finished or replaced as it goes, never a place to come back to. */
const PASSING = new Set(["play", "result", "review", "lesson"]);

export const isPassing = (url: string) =>
  url
    .split("?")[0]
    .split("/")
    .some((part) => PASSING.has(part));

function read(): string[] {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    // Storage shut: back still works, it goes to the parent.
    return [];
  }
}

function write(stack: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(stack.slice(-MAX)));
  } catch {
    /* storage shut */
  }
}

const pathOf = (url: string) => url.split("?")[0].replace(/\/$/, "") || "/";

/** `candidate` lies under `current` (`/games/hunt/beach` under `/games/hunt`); nothing is under the home page. */
export function isUnder(candidate: string, current: string) {
  const c = pathOf(candidate);
  const p = pathOf(current);
  return p !== "/" && c.startsWith(`${p}/`);
}

/**
 * A page shown. A round's pages aren't written; the same page twice is once. Coming to a page already on the stack
 * (the phone's own back, a link to a page passed before) cuts what lies above it: that is behind the child now, not
 * ahead of them.
 */
export function recordVisit(url: string) {
  if (!url || isPassing(url)) return;
  const stack = read();
  if (stack[stack.length - 1] === url) return;
  const seen = stack.lastIndexOf(url);
  write(seen === -1 ? [...stack, url] : stack.slice(0, seen + 1));
}

/** Where back goes from `current`, taken off the stack; null when nothing is left. */
export function popBack(current: string): string | null {
  const stack = read();
  while (stack.length > 0) {
    const candidate = stack.pop()!;
    if (candidate === current || isPassing(candidate) || isUnder(candidate, current)) continue;
    write(stack);
    return candidate;
  }
  write([]);
  return null;
}

/**
 * The back button. Replaces the page rather than adding one, so the phone's own back doesn't land on the page just
 * left either.
 */
export function goBack(router: Router, fallback: string) {
  router.replace(popBack(`${window.location.pathname}${window.location.search}`) ?? fallback);
}

/** The tabs (components/TabBar.tsx) below the home page. */
const TABS = new Set(["/games", "/learn", "/profile"]);

/**
 * Where the phone's back goes when nothing on the screen answers it (lib/back-layers.ts): the back stack, else the tab
 * the page lies in, else home. On the home page itself, null: back leaves the app, as on any Android app's first screen.
 */
export function phoneBackTarget(current: string): string | null {
  const path = pathOf(current);
  if (path === "/") return null;
  const popped = popBack(current);
  if (popped) return popped;
  const tab = `/${path.split("/")[1]}`;
  return TABS.has(tab) && tab !== path ? tab : "/";
}

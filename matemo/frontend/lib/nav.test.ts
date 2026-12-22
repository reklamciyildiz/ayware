import { beforeEach, describe, expect, test } from "bun:test";
import { backToLayer, pushLayer } from "./back-layers";
import { isPassing, phoneBackTarget, popBack, recordVisit } from "./nav";

// A session store for the test, as the browser's.
const store = new Map<string, string>();
Object.assign(globalThis, {
  sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
});

const visit = (...urls: string[]) => urls.forEach(recordVisit);

describe("back stack", () => {
  beforeEach(() => store.clear());

  test("a round's pages are passed, back from its result is the lobby, then home", () => {
    visit("/", "/games/time", "/games/time/play", "/games/time/result");
    expect(popBack("/games/time/result")).toBe("/games/time");
    visit("/games/time");
    expect(popBack("/games/time")).toBe("/");
  });

  test("a page backed out of is not gone back into", () => {
    visit("/", "/games/hunt", "/games/hunt/beach");
    expect(popBack("/games/hunt/beach")).toBe("/games/hunt");
    visit("/games/hunt");
    expect(popBack("/games/hunt")).toBe("/");
  });

  test("coming to a page already passed (the phone's own back) cuts what was above it", () => {
    visit("/", "/daily", "/games/space", "/daily");
    expect(popBack("/daily")).toBe("/");
  });

  test("back goes up, never to a page under this one", () => {
    visit("/profile/avatars", "/profile");
    expect(popBack("/profile")).toBeNull();
  });

  test("a page opened directly has nothing to go back to: the caller's parent", () => {
    visit("/games/maze");
    expect(popBack("/games/maze")).toBeNull();
  });

  test("the query is part of the page", () => {
    visit("/daily", "/daily/day?d=2026-12-06");
    expect(popBack("/daily/day?d=2026-12-06")).toBe("/daily");
    expect(isPassing("/games/hunt/temple/review")).toBe(true);
    expect(isPassing("/learn/search?q=play")).toBe(false);
  });
});

describe("the phone's back", () => {
  beforeEach(() => store.clear());

  test("on the home page it leaves the app, whatever lies on the stack", () => {
    visit("/games/time", "/");
    expect(phoneBackTarget("/")).toBeNull();
  });

  test("a lesson and its result are passed: back from the result is the topic", () => {
    visit("/learn", "/learn/topic/fractions", "/learn/lesson/f1", "/learn/lesson/f1/result");
    expect(phoneBackTarget("/learn/lesson/f1/result")).toBe("/learn/topic/fractions");
    visit("/learn/topic/fractions");
    expect(phoneBackTarget("/learn/topic/fractions")).toBe("/learn");
    visit("/learn");
    expect(phoneBackTarget("/learn")).toBe("/");
  });

  test("opened directly (a notification, the stack lost): the page's tab, then home", () => {
    expect(phoneBackTarget("/learn/topic/fractions")).toBe("/learn");
    expect(phoneBackTarget("/games/time")).toBe("/games");
    expect(phoneBackTarget("/profile")).toBe("/");
    expect(phoneBackTarget("/daily")).toBe("/");
  });

  test("the layer on top answers first; one gone, the one under it", () => {
    const calls: string[] = [];
    const offPage = pushLayer(() => calls.push("page"));
    const offSheet = pushLayer(() => calls.push("sheet"));
    expect(backToLayer()).toBe(true);
    offSheet();
    expect(backToLayer()).toBe(true);
    offPage();
    expect(backToLayer()).toBe(false);
    expect(calls).toEqual(["sheet", "page"]);
  });

  test("a layer taken off out of order leaves the others in place", () => {
    const calls: string[] = [];
    const offA = pushLayer(() => calls.push("a"));
    const offB = pushLayer(() => calls.push("b"));
    offA();
    backToLayer();
    offB();
    expect(calls).toEqual(["b"]);
    expect(backToLayer()).toBe(false);
  });
});

/**
 * Every game's star board (user, 6 December 2026: "sanki 6'sını yapınca bitecek gibi", then "bu sistemi tüm oyunlarda"):
 * its places (galaxies, shops, regions; a game with one round has one) at every difficulty, three stars each. The goal
 * is finite, the game is not: once a difficulty's places are all finished (a star at least), that difficulty's endless
 * round opens: questions never run out, three wrong answers end it, the record is the most right answers.
 *
 * A game describes its board once with `makeBoard`; the lobby, the result page and the store read it from there.
 */

import { premiumHiddenHere, tierNeedsPremium } from "./premium";

type Records = Partial<Record<string, { bestStars: number; bestScore?: number; runs?: number }>>;

/**
 * What of a board Premium opens (lib/premium.ts): the game's id for its Premium difficulties (`tierNeedsPremium`), and
 * the places that need Premium (the Pazar's shops after the third). Where Premium is hidden (the iPhone, until it sells
 * it) the board leaves them out of its goals and counts: `total`, `perTier`, `stars`, `tierStars`, `next`, `nextTier`.
 * `tiers`, `places`, `finished` and `endlessOpen` stay whole: an endless round still asks for every place.
 */
export interface PremiumParts<P extends string> {
  game?: string;
  place?: (place: P) => boolean;
}

/** The record key of a difficulty's endless round. */
export type EndlessLevel = `endless.${number}`;
export const endlessLevel = (tier: number): EndlessLevel => `endless.${tier}`;
export const isEndlessLevel = (level: string): level is EndlessLevel => level.startsWith("endless.");

/** What to play next after a round: the same place until it has three stars, then the next one, then the next tier. */
export type Goal<P extends string, T extends number> =
  | { kind: "again"; place: P; tier: T }
  | { kind: "place"; place: P; tier: T }
  | { kind: "tier"; place: P; tier: T; done: T }
  | { kind: "all" };

export interface Board<P extends string, T extends number> {
  places: readonly P[];
  tiers: readonly T[];
  /** The record key of a place at a difficulty. */
  key: (place: P, tier: T) => string;
  /** Every star there is. */
  total: number;
  /** The stars of one difficulty. */
  perTier: number;
  best: (records: Records, place: P, tier: T) => number;
  tierStars: (records: Records, tier: T) => number;
  stars: (records: Records) => number;
  /** Places with a star at least, at a difficulty. */
  finished: (records: Records, tier: T) => number;
  endlessOpen: (records: Records, tier: T) => boolean;
  /** The difficulty's endless record: the most right answers. */
  farthest: (records: Records, tier: T) => number;
  /** This round finished the difficulty's last place for the first time: its endless round just opened. */
  justOpened: (records: Records, place: P, tier: T) => boolean;
  next: (records: Records, place: P, tier: T) => Goal<P, T>;
  /** The next difficulty with stars left, once `tier` is full; undefined otherwise. */
  nextTier: (records: Records, tier: T) => T | undefined;
  /**
   * For a game whose places are a story told in order (Sayı Avı's chapters, Zaman Kulesi's worlds): a place opens once
   * the one before it is finished, a star at least, at any difficulty (Selim, 7 December 2026: "2. bitmeden 3 açılmamalı");
   * the first is always open. `next` never points past one that is open.
   */
  reached: (records: Records, place: P) => boolean;
  /** The last place open in the story: where the lobby goes when the chosen one is shut. */
  lastReached: (records: Records) => P;
}

export function makeBoard<P extends string, T extends number>(
  places: readonly P[],
  tiers: readonly T[],
  key: (place: P, tier: T) => string,
  premium?: PremiumParts<P>,
): Board<P, T> {
  // What counts toward the goals here: everything, or without Premium's parts where Premium is hidden. Asked at call
  // time (false in the prerender), not when the module loads.
  const hiding = () => !!premium && premiumHiddenHere();
  const shownTiers = () => (hiding() && premium?.game ? tiers.filter((tier) => !tierNeedsPremium(premium.game!, tier)) : tiers);
  const shownPlaces = () => (hiding() && premium?.place ? places.filter((place) => !premium.place!(place)) : places);
  const best = (records: Records, place: P, tier: T) => records[key(place, tier)]?.bestStars ?? 0;
  const tierStars = (records: Records, tier: T) => shownPlaces().reduce((n, p) => n + best(records, p, tier), 0);
  const finished = (records: Records, tier: T) => places.filter((p) => best(records, p, tier) > 0).length;
  const endlessOpen = (records: Records, tier: T) => finished(records, tier) === places.length;
  const perTier = () => shownPlaces().length * 3;
  const reached = (records: Records, place: P) => {
    const i = places.indexOf(place);
    return i <= 0 || tiers.some((tier) => best(records, places[i - 1], tier) > 0);
  };
  return {
    places,
    tiers,
    key,
    get total() {
      return shownPlaces().length * shownTiers().length * 3;
    },
    get perTier() {
      return perTier();
    },
    best,
    tierStars,
    stars: (records) => shownTiers().reduce((n, tier) => n + tierStars(records, tier), 0),
    finished,
    endlessOpen,
    farthest: (records, tier) => records[endlessLevel(tier)]?.bestScore ?? 0,
    justOpened: (records, place, tier) => records[key(place, tier)]?.runs === 1 && endlessOpen(records, tier),
    next(records, place, tier) {
      if (best(records, place, tier) < 3) return { kind: "again", place, tier };
      const open = shownPlaces().find((p) => best(records, p, tier) < 3);
      if (open) return { kind: "place", place: open, tier };
      for (const next of shownTiers()) {
        const left = shownPlaces().find((p) => best(records, p, next) < 3);
        if (left) return { kind: "tier", place: left, tier: next, done: tier };
      }
      return { kind: "all" };
    },
    nextTier: (records, tier) => (tierStars(records, tier) === perTier() ? shownTiers().find((x) => tierStars(records, x) < perTier()) : undefined),
    reached,
    // Not findLast: older Android WebViews lack it.
    lastReached: (records) => [...places].reverse().find((p) => reached(records, p)) ?? places[0],
  };
}

/** The usual key of a place at a difficulty. */
export const placeKey = <P extends string>(place: P, tier: number) => `${place}.${tier}`;

/**
 * Records kept before the board had difficulties were one per place (`terra`); they count as the first tier.
 * Returns the same object when there is nothing to move, so a page reading it does not re-render for nothing.
 */
export function upgradePlaces<R extends { bestStars: number }>(places: readonly string[], records: Partial<Record<string, R>>): Partial<Record<string, R>> {
  const old = places.filter((p) => records[p]);
  if (old.length === 0) return records;
  const out = { ...records };
  for (const p of old) {
    const before = out[p]!;
    const now = out[placeKey(p, 0)];
    out[placeKey(p, 0)] = now && now.bestStars >= before.bestStars ? now : before;
    delete out[p];
  }
  return out;
}

/** The star book key for a cell: the first tier keeps the Kotlin app's key (so saved stars can be matched), the others are new. */
export const tieredStarKey = (kotlinKey: string, tier: number) => (tier === 0 ? kotlinKey : `${kotlinKey}.tier${tier}`);

/** How many wrong answers an endless round allows. */
export const ENDLESS_LIVES = 3;

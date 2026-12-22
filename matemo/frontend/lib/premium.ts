"use client";

import { Capacitor } from "@capacitor/core";
import { topicsFor } from "./learn/catalog";
import { readStored, useHydrated, useStored, writeStored } from "./storage";

/**
 * Premium, as the Kotlin app sells it (services/payments: PremiumPlan, PremiumGameModePolicy, PremiumFeaturePolicy,
 * learning/LearningAccessPolicy, DailyGameLimitService, DailyPremiumBonusService). The same Play products, so a child
 * who bought Premium in the Kotlin app gets it back from Google Play here without doing anything.
 *
 * Free: every game at Temel, the first three Pazar shops, five Labirent rounds a day, the first six characters, two
 * lessons a grade. Premium: Orta and Zor, every shop, the Labirent without a limit, characters 7-15 (still bought with
 * stars), every lesson, five stars a day. Nothing a child has done is taken away: a lesson already started stays open,
 * a character already bought stays theirs, progress at a locked difficulty is kept.
 */

// The Play products (Kotlin's PremiumPlan): one lifetime purchase, one subscription with two base plans.
export const LIFETIME_PRODUCT = "matematik_macerasi_premium";
export const SUBSCRIPTION_PRODUCT = "matematik_macerasi_premium_subscription";
export const PLANS = ["yearly", "monthly", "lifetime"] as const;

/**
 * The App Store products (`store/README.md` → Uygulama içi satın almalar): Apple has no base plans, so each subscription
 * period is its own product, both in the "Premium" group; the lifetime one keeps Play's name.
 */
export const APPLE_PRODUCTS = {
  yearly: "matematik_macerasi_premium_yearly",
  monthly: "matematik_macerasi_premium_monthly",
  lifetime: LIFETIME_PRODUCT,
} as const;
export type Plan = (typeof PLANS)[number];

// What is free.

/** Games whose Orta and Zor are Premium (Kotlin's `advancedGames`); Orman Keşfi, Labirent and Pazar have other limits. */
const ADVANCED = new Set(["fractions", "time", "pattern", "operations", "geometry", "balloon", "space", "hunt"]);

export const tierNeedsPremium = (game: string, tier: number) => ADVANCED.has(game) && tier >= 1;

/**
 * The Pazar's free shops, in order (Kotlin: 3 of 10; the stall, the last, is Premium too). The tour through the shops
 * is open to all, its length these three or all ten (`tourShops`, lib/market/store.ts); Kendi Tezgâhın, the child's own
 * stall, is Premium only (Kotlin's MARKET_STALL).
 */
export const FREE_SHOPS = 3;
export const shopNeedsPremium = (shop: number) => shop >= FREE_SHOPS;

/** Labirent rounds a day without Premium. */
export const FREE_MAZE_ROUNDS = 5;

/** Characters from this id on need Premium as well as their stars (Kotlin: the first six are for everyone). */
export const PREMIUM_AVATAR_FROM = 7;
export const avatarNeedsPremium = (id: number) => id >= PREMIUM_AVATAR_FROM;

/** Launcher icons that need Premium (Kotlin's IconSelectorActivity: the robot and space ones); the one already on stays. */
export const iconNeedsPremium = (icon: string) => icon === "robot" || icon === "space";

/** Stars a Premium player is given each day, once, to spend on characters. */
export const DAILY_BONUS = 5;

/**
 * The two lessons a grade that are free (Kotlin's LearningAccessPolicy): the first lesson of the first topic, and the
 * first lesson of the first topic in another area, so both show a different strand of maths. Not a trial: they stay
 * open.
 */
export function freeLessons(grade: number): Set<string> {
  const topics = topicsFor(grade).filter((topic) => topic.area !== "review" && topic.lessons.length > 0);
  const first = topics[0];
  if (!first) return new Set();
  const second = topics.find((topic) => topic.area !== first.area) ?? topics.find((topic) => topic.id !== first.id);
  return new Set([first.lessons[0], second?.lessons[0]].filter((id): id is string => !!id));
}

/** A lesson the child may open: Premium, one of the grade's free two, or one they already started. */
export const lessonOpen = (grade: number, id: string, premium: boolean, started: boolean) => premium || started || freeLessons(grade).has(id);

// Whether the device has Premium.

export interface PremiumState {
  /** When the lifetime product was found bought. */
  lifetime?: number;
  /** The subscription, when Google Play last said it was active; good for a week offline (Kotlin's tolerance). */
  subscription?: { plan?: string; checked: number };
  /**
   * What Ayware's backend last said (lib/purchases.ts): a purchase it checked with the store, the account's purchase
   * from another install, or Premium given from Speys' panel. Good for a week offline, and never past its own end.
   */
  server?: { active: boolean; until: number | null; checked: number };
}

const KEY = "mm.premium";
const OFFLINE = 7 * 24 * 60 * 60 * 1000;

export function hasPremium(state: PremiumState, now: number): boolean {
  if (state.lifetime) return true;
  const server = state.server;
  if (server?.active && now - server.checked < OFFLINE && (server.until === null || now < server.until)) return true;
  return !!state.subscription && now - state.subscription.checked < OFFLINE;
}

export const readPremiumState = () => readStored<PremiumState>(KEY, {});
export const savePremiumState = (state: PremiumState) => writeStored(KEY, state);

const NONE: PremiumState = {};
export const usePremiumState = () => useStored<PremiumState>(KEY, NONE);

// Premium from a code (the Kotlin app's CloudflarePremiumClient; the network side is lib/premium-code.ts). Its own key,
// apart from Play's, so the code check and Play's check never write over each other.

export interface CodeState {
  /** The licence the Worker signed (RS256), bound to this device's id. */
  license?: string;
  /** The licence's `exp` (ms), written only after its signature and claims were checked on this device. */
  until?: number;
  /** The licence's `recheck_at` (ms): from then on it is renewed online. */
  recheck?: number;
  /** The Kotlin app's code was tried here once (no licence of its own): not tried again on every launch. */
  legacyTried?: boolean;
}

export const CODE_KEY = "mm.premiumCode";
export const readCodeState = () => readStored<CodeState>(CODE_KEY, {});
export const saveCodeState = (state: CodeState) => writeStored(CODE_KEY, state);
const NO_CODE: CodeState = {};
export const useCodeState = () => useStored<CodeState>(CODE_KEY, NO_CODE);

/** A code's Premium: a checked licence whose seven offline days are not over. */
export const codeActive = (code: CodeState, now: number) => !!code.license && !!code.until && now < code.until;

/** Premium from Play or from a code, as the device knows it now. */
export const premiumNow = (now = Date.now()) => hasPremium(readPremiumState(), now) || codeActive(readCodeState(), now);

/** Premium on this device; false until the device is read. */
export function usePremium(): boolean {
  const code = useCodeState();
  return hasPremium(usePremiumState(), Date.now()) || codeActive(code, Date.now());
}

/**
 * Whether the iPhone app sells Premium through the App Store (22 December 2026: `lib/billing.ts` buys there too). Turned
 * off, the iPhone goes back to hiding Premium as below.
 */
const IOS_SELLS = true;

/**
 * Until the iPhone app sold Premium (Selim, 8 December 2026) its places were hidden there. With `IOS_SELLS` off, what Premium opens is not shown there at all, rather than shown locked with no way to open it
 * (App Store rule 2.1): Orta and Zor (and İşlemler' higher levels), the Pazar's shops after the third and its stall,
 * characters 7-15, the lessons past the grade's free two, the Premium row and page. Everything free works as on Android.
 * The boards (lib/board.ts) leave those difficulties and shops out of their counts, so goals, "next" and the gold tick
 * stay true. Read at call time: false in the prerender and on the web, so the first paint is the same everywhere.
 * Goes once `canBuy` (lib/billing.ts) takes iOS.
 */
export const premiumHiddenHere = () => !IOS_SELLS && Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios";

/** Premium's places are left out on this device (the iPhone without Premium); false until the device is read. */
export function usePremiumHidden(): boolean {
  const hydrated = useHydrated();
  const premium = usePremium();
  return hydrated && !premium && premiumHiddenHere();
}

/** Where a locked place sends: the Premium page, or where it is hidden (the iPhone) `instead`. */
export const premiumPath = (instead: string) => (premiumHiddenHere() ? instead : "/premium");

/** A game's lock: which of its difficulties are closed on this device (none until the device is read). */
export function useTierLock(game: string): (tier: number) => boolean {
  const hydrated = useHydrated();
  const premium = usePremium();
  return (tier) => hydrated && !premium && tierNeedsPremium(game, tier);
}

// Labirent's daily limit.

interface MazeDay {
  day: string;
  rounds: number;
}

const MAZE_KEY = "mm.mazeDay";
export const today = (now: number) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export function mazeRoundsLeft(day: MazeDay | null, now: number): number {
  const played = day && day.day === today(now) ? day.rounds : 0;
  return Math.max(0, FREE_MAZE_ROUNDS - played);
}

export const useMazeRoundsLeft = () => mazeRoundsLeft(useStored<MazeDay | null>(MAZE_KEY, null), Date.now());

/** Counts a new Labirent round (a continued one is not new). */
export function recordMazeRound(now = Date.now()) {
  const day = readStored<MazeDay | null>(MAZE_KEY, null);
  writeStored(MAZE_KEY, { day: today(now), rounds: day && day.day === today(now) ? day.rounds + 1 : 1 });
}

/** Takes one of today's free Labirent rounds for a new round; false when none is left. With Premium always true. */
export function takeMazeRound(now = Date.now()): boolean {
  if (premiumNow(now)) return true;
  if (mazeRoundsLeft(readStored<MazeDay | null>(MAZE_KEY, null), now) === 0) return false;
  recordMazeRound(now);
  return true;
}

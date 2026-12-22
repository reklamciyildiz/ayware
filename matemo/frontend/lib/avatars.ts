import { avatarNeedsPremium } from "./premium";

/**
 * The avatar gallery, as the Kotlin app's AvatarService: fifteen characters, the first one owned from the start, the
 * others bought with stars. Pictures are `public/avatars/<id>.svg` (the Kotlin drawables, converted); names and lines
 * are `avatar.<id>.name` / `avatar.<id>.line` in the translations.
 *
 * Stars to spend are the stars earned in games minus the stars already spent: buying never takes stars off a game's
 * progress. Characters 7-15 also need Premium (`lib/premium.ts`, as in Kotlin); a Premium player is given five stars a
 * day on top (`bonus`).
 */
export const AVATARS = [
  { id: 1, price: 0 },
  { id: 2, price: 10 },
  { id: 3, price: 15 },
  { id: 4, price: 15 },
  { id: 5, price: 20 },
  { id: 6, price: 20 },
  { id: 7, price: 30 },
  { id: 8, price: 30 },
  { id: 9, price: 40 },
  { id: 10, price: 40 },
  { id: 11, price: 50 },
  { id: 12, price: 60 },
  { id: 13, price: 60 },
  { id: 14, price: 70 },
  { id: 15, price: 70 },
] as const;

export const FIRST_AVATAR = 1;

export interface Wallet {
  /** Ids bought so far; the first avatar is always owned, written or not. */
  owned: number[];
  /** Stars spent on avatars. */
  spent: number;
  /** Stars given by Premium's daily bonus, and the day it was last given. */
  bonus?: number;
  bonusDay?: string;
}

export const EMPTY_WALLET: Wallet = { owned: [FIRST_AVATAR], spent: 0 };

export function priceOf(id: number): number | null {
  return AVATARS.find((a) => a.id === id)?.price ?? null;
}

export function owns(wallet: Wallet, id: number): boolean {
  return id === FIRST_AVATAR || wallet.owned.includes(id);
}

export function balance(wallet: Wallet, earned: number): number {
  return Math.max(0, earned + (wallet.bonus ?? 0) - wallet.spent);
}

/**
 * The wallet after buying `id`, or null when it can't be bought (unknown, owned, too few stars, or a Premium character
 * without Premium; `premium` is left out where only stars count).
 */
export function buy(wallet: Wallet, id: number, earned: number, premium = true): Wallet | null {
  const price = priceOf(id);
  if (price === null || owns(wallet, id) || balance(wallet, earned) < price) return null;
  if (!premium && avatarNeedsPremium(id)) return null;
  return { ...wallet, owned: [...wallet.owned, id], spent: wallet.spent + price };
}

/** The wallet with today's Premium bonus given, or null when it was given today already. */
export function withBonus(wallet: Wallet, day: string, stars: number): Wallet | null {
  if (wallet.bonusDay === day) return null;
  return { ...wallet, bonus: (wallet.bonus ?? 0) + stars, bonusDay: day };
}

/** A stored wallet, checked; anything broken reads as a fresh one. */
export function readWallet(value: unknown): Wallet {
  if (typeof value !== "object" || value === null) return EMPTY_WALLET;
  const { owned, spent, bonus, bonusDay } = value as Partial<Wallet>;
  if (!Array.isArray(owned) || typeof spent !== "number" || !Number.isFinite(spent) || spent < 0) return EMPTY_WALLET;
  const ids = owned.filter((id) => priceOf(id) !== null);
  const wallet: Wallet = { owned: ids.includes(FIRST_AVATAR) ? ids : [FIRST_AVATAR, ...ids], spent };
  if (typeof bonus === "number" && Number.isFinite(bonus) && bonus > 0) wallet.bonus = bonus;
  if (typeof bonusDay === "string") wallet.bonusDay = bonusDay;
  return wallet;
}

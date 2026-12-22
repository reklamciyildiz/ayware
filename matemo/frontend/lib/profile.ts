"use client";

import { styleOf, type AvatarStyle, type StyleBook } from "./avatar-style";
import { buy, EMPTY_WALLET, FIRST_AVATAR, owns, readWallet, withBonus, type Wallet } from "./avatars";
import { DAILY_BONUS, premiumNow, today } from "./premium";
import { readStored, useStored, writeStored } from "./storage";

/**
 * The child's profile on this device: the school grade (1-8), which sets every game's questions, and stars.
 *
 * Stars are kept per game level as the best result there (as the Kotlin app's `StarManager`): replaying a level can
 * raise its stars, never add them twice. The total is the sum.
 */
const GRADE_KEY = "mm.grade";
const STARS_KEY = "mm.stars";
const NAME_KEY = "mm.name";
const AVATAR_KEY = "mm.avatar";
const WALLET_KEY = "mm.wallet";
const STYLE_KEY = "mm.avatarStyle";
export const NAME_MAX = 24;

/** The name on the home bar; empty until the child writes one (then the bar shows the Kotlin app's default). */
export function useName(): string {
  return useStored<string>(NAME_KEY, "");
}

export function setName(name: string) {
  writeStored(NAME_KEY, name.trim().slice(0, NAME_MAX));
}

export const GRADES = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export function useGrade(): number | null {
  return useStored<number | null>(GRADE_KEY, null);
}

export function setGrade(grade: number) {
  if (GRADES.includes(grade as (typeof GRADES)[number])) writeStored(GRADE_KEY, grade);
}

export function readGrade(): number | null {
  return readStored<number | null>(GRADE_KEY, null);
}

type StarBook = Record<string, number>;
const NO_STARS: StarBook = {};

export function useStarBook(): StarBook {
  return useStored<StarBook>(STARS_KEY, NO_STARS);
}

export function totalStars(book: StarBook): number {
  return Object.values(book).reduce((sum, n) => sum + n, 0);
}

/** Records `earned` stars for a level; returns how many the total grew by. */
export function awardStars(level: string, earned: number): number {
  const book = readStored<StarBook>(STARS_KEY, {});
  const before = book[level] ?? 0;
  if (earned <= before) return 0;
  writeStored(STARS_KEY, { ...book, [level]: earned });
  return earned - before;
}

/** The avatar the child chose; the first one until they pick another they own. */
export function useAvatar(): number {
  const id = useStored<number>(AVATAR_KEY, FIRST_AVATAR);
  return owns(useWallet(), id) ? id : FIRST_AVATAR;
}

export function setAvatar(id: number) {
  if (owns(readWallet(readStored<unknown>(WALLET_KEY, null)), id)) writeStored(AVATAR_KEY, id);
}

export function useWallet(): Wallet {
  return readWallet(useStored<unknown>(WALLET_KEY, EMPTY_WALLET));
}

/** Buys an avatar with stars and puts it on; false when it can't be bought. */
export function buyAvatar(id: number): boolean {
  const earned = totalStars(readStored<StarBook>(STARS_KEY, {}));
  const premium = premiumNow();
  const next = buy(readWallet(readStored<unknown>(WALLET_KEY, null)), id, earned, premium);
  if (!next) return false;
  writeStored(WALLET_KEY, next);
  writeStored(AVATAR_KEY, id);
  return true;
}

const NO_STYLES: StyleBook = {};

/** Each character's look, accessory and effect. */
export function useStyleBook(): StyleBook {
  return useStored<StyleBook>(STYLE_KEY, NO_STYLES);
}

/** Saves part of a character's style; only for a character the child owns (a locked one is only previewed). */
export function saveStyle(id: number, change: Partial<Omit<AvatarStyle, "previews">>): boolean {
  if (!owns(readWallet(readStored<unknown>(WALLET_KEY, null)), id)) return false;
  const book = readStored<StyleBook>(STYLE_KEY, {});
  writeStored(STYLE_KEY, { ...book, [id]: { ...styleOf(book, id), ...change } });
  return true;
}

/** Notes a look tried in the workshop (free for every character, locked or not). */
export function recordPreview(id: number, look: number) {
  const book = readStored<StyleBook>(STYLE_KEY, {});
  const style = styleOf(book, id);
  if (!style.previews.includes(look)) writeStored(STYLE_KEY, { ...book, [id]: { ...style, previews: [...style.previews, look] } });
}

/** Premium's five stars a day, given once a day when the app opens with Premium; true when given now. */
export function claimDailyBonus(now = Date.now()): boolean {
  if (!premiumNow(now)) return false;
  const next = withBonus(readWallet(readStored<unknown>(WALLET_KEY, null)), today(now), DAILY_BONUS);
  if (!next) return false;
  writeStored(WALLET_KEY, next);
  return true;
}

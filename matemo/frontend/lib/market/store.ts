"use client";

import { tieredStarKey } from "../board";
import { createGameStore } from "../game-store";
import { t, type MessageKey } from "../i18n";
import { FREE_SHOPS } from "../premium";
import { useStored, writeStored } from "../storage";
import { endlessLevel, marketLevel, tourLevel, upgradeRecords, type EndlessLevel, type MarketLevel, type TourLevel } from "./board";
import { isValid, score, SHOPS, stars, type Difficulty, type Label, type MarketRun, type Shop, type Text, type Unit } from "./engine";
import { freshStall, isValidStall, type StallState } from "./stall";

export interface MarketChoice {
  shop: Shop;
  difficulty: Difficulty;
  /** The chosen difficulty's endless trip is picked in the lobby (once open). */
  endless?: boolean;
  /** The tour through the shops in turn is picked in the lobby. */
  tour?: boolean;
}

/** The tour's length: Kotlin's marketShopCount, the free shops without Premium, all ten with it. */
export const tourShops = (premium: boolean) => (premium ? SHOPS.length : FREE_SHOPS);

/** Every shop at every difficulty has its own stars, and so has each difficulty's tour (Kotlin's journey had the only ones). */
export const marketStore = createGameStore<MarketRun, MarketLevel | EndlessLevel | TourLevel, MarketChoice>({
  game: "market",
  isValid,
  // A shop at a difficulty: each has its own three stars (lib/market/board.ts). Each difficulty's endless trip keeps
  // one record, its most right decisions, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : run.tour ? tourLevel(run.difficulty) : marketLevel(SHOPS[run.shop], run.difficulty)),
  stars,
  score,
  // The first tier keeps the old key, so its saved stars can be matched later; the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `market.${level}`;
    // The tour's first tier keeps the key of Kotlin's journey reward (MarketSimulatorActivity.FIRST_REWARD).
    if (level.startsWith("tour.")) return tieredStarKey("market_adventure_first_completion_v1", Number(level.split(".")[1]));
    const [shop, tier] = level.split(".");
    return tieredStarKey(`market_shop_${SHOPS.indexOf(shop as Shop) + 1}`, Number(tier));
  },
  upgrade: upgradeRecords,
  firstChoice: { shop: "greengrocer", difficulty: 0 },
});

export const itemName = (item: string) => t(`market.item.${item}` as MessageKey);
export const unitName = (unit: Unit) => t(`market.unit.${unit}` as MessageKey);
export const shopName = (shop: number) => t(`market.shop.${SHOPS[shop]}` as MessageKey);
export const tierName = (difficulty: Difficulty) => t(`tier.${difficulty}` as MessageKey);

/**
 * A text from the engine. Its values may be texts too (a product's name); the old shop's texts are written without
 * `market.` and carry product and unit ids, named here.
 */
export function say(text: Text): string {
  const old = !text.key.startsWith("market.");
  // In a question's sentence a product is a common noun ("3 kg elma"); the sentence still starts with a capital.
  const sentence = text.key.startsWith("market.b.");
  const vars: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(text.vars ?? {})) {
    if (typeof v !== "object") vars[k] = v;
    else vars[k] = sentence && v.key.startsWith("market.item.") ? say(v).toLocaleLowerCase("tr") : say(v);
  }
  if (old) {
    for (const key of ["item", "item2"]) if (typeof vars[key] === "string") vars[key] = itemName(String(vars[key]));
    if (typeof vars.unit === "string") vars.unit = unitName(vars.unit as Unit);
  }
  const said = t((old ? `market.${text.key}` : text.key) as MessageKey, vars);
  return sentence ? said.replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_, before: string, letter: string) => before + letter.toLocaleUpperCase("tr")) : said;
}
/** A choice as shown: written already, or a text. */
export const sayLabel = (label: Label) => (typeof label === "string" ? label : say(label));

const STALL = "mm.market.stall";
const FRESH_STALL = freshStall();

/** Kendi Tezgâhın, as last saved; a broken save starts the stall afresh (as Kotlin's MarketStallStore). */
export function useStall(): StallState {
  const saved = useStored<unknown>(STALL, null);
  return isValidStall(saved) ? saved : FRESH_STALL;
}
export const saveStall = (state: StallState) => writeStored(STALL, state);

/** The market's colours (Kotlin: MarketAdventureScreen). */
export const MARKET = {
  cream: "#fff5dc",
  ink: "#2c3c4c",
  turquoise: "#51e4cb",
  orange: "#ffd87d",
  dark: "#123e5d",
  panel: "#215775",
  card: "#255f7a",
  good: "#266a65",
  bad: "#78514b",
  note: "#f7dda1",
} as const;

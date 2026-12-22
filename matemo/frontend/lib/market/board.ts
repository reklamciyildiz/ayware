import { endlessLevel, makeBoard, placeKey, upgradePlaces, type EndlessLevel } from "../board";
import { FREE_SHOPS, shopNeedsPremium } from "../premium";
import { DIFFICULTIES, SHOPS, type Difficulty, type Shop } from "./engine";

/**
 * The market's star board (lib/board.ts): every shop at every difficulty, three stars each; a difficulty's endless
 * trip opens once its ten shops are finished.
 */
export type MarketLevel = `${Shop}.${Difficulty}`;
export const marketLevel = (shop: Shop, difficulty: Difficulty) => placeKey(shop, difficulty) as MarketLevel;

// The shops after the third are Premium: where Premium is hidden they are left out of the goals (lib/board.ts).
export const MARKET_BOARD = makeBoard(SHOPS, DIFFICULTIES, marketLevel, { place: (shop) => shopNeedsPremium(SHOPS.indexOf(shop)) });

/** The tour through the shops in turn (Kotlin's journey): one round per difficulty, three stars each, apart from the shops. */
export type TourLevel = `tour.${Difficulty}`;
export const tourLevel = (difficulty: Difficulty): TourLevel => `tour.${difficulty}`;
export const TOUR_BOARD = makeBoard(["tour"] as const, DIFFICULTIES, (_, difficulty) => tourLevel(difficulty));

/** Levels with stars, for the game's card: every shop and the tour at every difficulty. */
// Counted from the lists, not from the boards' totals: those leave Premium's shops out where it is hidden.
export const MARKET_LEVEL_COUNT = SHOPS.length * DIFFICULTIES.length + DIFFICULTIES.length;
/** Without Premium: the first three shops and the tour, at each difficulty (components/games.tsx `levelsHere`). */
export const MARKET_FREE_LEVEL_COUNT = FREE_SHOPS * DIFFICULTIES.length + DIFFICULTIES.length;

export { endlessLevel, type EndlessLevel };

/** Records kept before the board had difficulties were one per shop (`bakery`); they count as the first tier. */
export const upgradeRecords = <R extends { bestStars: number }>(records: Partial<Record<string, R>>) => upgradePlaces(SHOPS, records);

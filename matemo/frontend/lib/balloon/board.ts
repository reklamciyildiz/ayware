import { endlessLevel, makeBoard, placeKey, upgradePlaces, type EndlessLevel } from "../board";
import { openRealms, REALMS, TIERS, type RealmId, type Tier } from "./engine";

/**
 * The balloon game's star board (lib/board.ts): every realm the grade flies at every difficulty, three stars each; a
 * difficulty's endless flight opens once those realms are finished. The pace is a choice, not a place: it has no stars of its own.
 */
export type BalloonLevel = `${RealmId}.${Tier}`;
export const balloonLevel = (realm: RealmId, tier: Tier) => placeKey(realm, tier) as BalloonLevel;

/** The board for a grade: its open realms (× and ÷ from 2nd grade); with no grade yet, every realm. */
export const balloonBoard = (grade: number | null | undefined) =>
  makeBoard(
    openRealms(grade).map((r) => r.id),
    TIERS,
    balloonLevel,
    { game: "balloon" },
  );

/** Every realm at every difficulty: the most stars there are (2nd grade on). */
export const BALLOON_BOARD = balloonBoard(null);

export { endlessLevel, type EndlessLevel };

/** Records kept before the board had difficulties were one per realm (`sun`); they count as the first tier. */
export const upgradeRecords = <R extends { bestStars: number }>(records: Partial<Record<string, R>>) =>
  upgradePlaces(
    REALMS.map((r) => r.id),
    records,
  );

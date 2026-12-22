import { endlessLevel, makeBoard, placeKey, upgradePlaces, type EndlessLevel, type Goal as BoardGoal } from "../board";
import { PLANETS, TIERS, type PlanetId, type Tier } from "./engine";

/**
 * The space game's star board (lib/board.ts): every galaxy at every difficulty, three stars each; a difficulty's endless
 * flight opens once its five galaxies are finished. (User, 6 December 2026: "sanki 6'sını yapınca bitecek gibi".)
 */
export type SpaceLevel = `${PlanetId}.${Tier}`;
export const spaceLevel = (planet: PlanetId, tier: Tier) => placeKey(planet, tier) as SpaceLevel;

export const SPACE_BOARD = makeBoard(
  PLANETS.map((p) => p.id),
  TIERS,
  spaceLevel,
  { game: "space" },
);

export { endlessLevel, type EndlessLevel };
export type Goal = BoardGoal<PlanetId, Tier>;
// From the lists, not `SPACE_BOARD.total`, which leaves Premium's difficulties out where it is hidden.
export const BOARD_STARS = PLANETS.length * TIERS.length * 3;
export const TIER_STARS = SPACE_BOARD.perTier;
export const bestOf = SPACE_BOARD.best;
export const tierStars = SPACE_BOARD.tierStars;
export const boardStars = SPACE_BOARD.stars;
export const finishedIn = SPACE_BOARD.finished;
export const endlessOpen = SPACE_BOARD.endlessOpen;
export const farthest = SPACE_BOARD.farthest;
export const nextGoal = SPACE_BOARD.next;

/** Records kept before the board had difficulties were one per galaxy (`terra`); they count as the first tier. */
export const upgradeRecords = <R extends { bestStars: number }>(records: Partial<Record<string, R>>) =>
  upgradePlaces(
    PLANETS.map((p) => p.id),
    records,
  );

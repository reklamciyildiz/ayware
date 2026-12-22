import { endlessLevel, makeBoard, placeKey, upgradePlaces, type EndlessLevel } from "../board";
import { DIFFICULTIES, REGIONS, type Difficulty, type Region } from "./engine";

/**
 * The maze's star board (lib/board.ts): every region at every difficulty, three stars each; a difficulty's endless
 * walk opens once its eight regions are finished.
 */
export type MazeLevel = `${Region}.${Difficulty}`;
export const mazeLevel = (region: Region, difficulty: Difficulty) => placeKey(region, difficulty) as MazeLevel;

export const MAZE_BOARD = makeBoard(REGIONS, DIFFICULTIES, mazeLevel);

export { endlessLevel, type EndlessLevel };

/** Records kept before the board had difficulties were one per region (`meadow`); they count as the first tier. */
export const upgradeRecords = <R extends { bestStars: number }>(records: Partial<Record<string, R>>) => upgradePlaces(REGIONS, records);

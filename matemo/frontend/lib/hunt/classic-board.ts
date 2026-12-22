import { endlessLevel, makeBoard, placeKey, type Board, type EndlessLevel } from "../board";
import * as beach from "./beach";
import * as temple from "./temple";

/**
 * The star boards of the hunt's classic regions (lib/board.ts): Kumsal Koyu's five stages and Antik Tapınak's four
 * rooms at each difficulty, three stars each, opening in order as the region's story does (Selim, 7 December 2026: a
 * round is one stage, as in Orman Keşfi); finishing all of a region's at a difficulty opens its endless round there.
 */
export const BEACH_BOARD = makeBoard(beach.STAGES, beach.DIFFICULTIES, (place, d) => placeKey(place, d));
export const TEMPLE_BOARD = makeBoard(temple.RITUALS, temple.DIFFICULTIES, (place, d) => placeKey(place, d));

/** Either region's board by its name, for the sheet and the lobby that show one or the other; places as plain names. */
export type ClassicBoard = Board<string, beach.Difficulty>;
export const CLASSIC_BOARDS = { beach: BEACH_BOARD as unknown as ClassicBoard, temple: TEMPLE_BOARD as unknown as ClassicBoard };

export { endlessLevel, type EndlessLevel };

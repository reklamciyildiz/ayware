import { endlessLevel, makeBoard, type EndlessLevel } from "../board";
import { LEVELS, MODES, modeAllowed, type Level, type Mode } from "./engine";

/**
 * The four operations' star board (lib/board.ts): every mode the child's grade allows (multiplication and division
 * from grade 2; the mixed adventure always) at every level, three stars each. A level's endless round opens once all
 * of those modes are finished at that level, so the board depends on the grade. Records keep their `mode-level` keys.
 */
export type OpsLevelKey = `${Mode}-${Level}`;
export const levelKey = (mode: Mode, level: Level): OpsLevelKey => `${mode}-${level}`;

/** The board for a grade; with no grade yet every mode counts, as the hub shows them all open. */
export const opsBoard = (grade: number | null) =>
  makeBoard(
    MODES.filter((mode) => grade === null || modeAllowed(grade, mode)),
    LEVELS,
    levelKey,
    { game: "operations" },
  );

/** Every mode at every level: the most stars there are (grade 2 on). */
export const OPS_BOARD = opsBoard(null);

export { endlessLevel, type EndlessLevel };

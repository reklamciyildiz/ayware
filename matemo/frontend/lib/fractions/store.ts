"use client";

import { endlessLevel, makeBoard, placeKey, type EndlessLevel } from "../board";
import { createGameStore, type LevelRecord } from "../game-store";
import { t, type MessageKey } from "../i18n";
import { DIFFICULTIES, isValid, MODES, score, stars, type Difficulty, type FractionRun, type Mode } from "./engine";

export interface FractionChoice {
  difficulty: Difficulty;
  /** The kind picked in the lobby, 0-3 (`MODES`); none yet is the first. */
  place?: number;
  /** The chosen difficulty's endless round is picked in the lobby (once open). */
  endless?: boolean;
}

export type FractionLevel = `${Mode}.${Difficulty}`;
const roundLevel = (place: number, difficulty: Difficulty) => placeKey(MODES[place], difficulty) as FractionLevel;

/**
 * The star board (lib/board.ts): the four kinds at each difficulty, three stars each (Selim, 8 December 2026: a round
 * of one kind, as Geometri Kalesi's rooms); they open in order (`reached`), and finishing all four opens that
 * difficulty's endless round, which goes through them all.
 */
export const FRACTIONS_BOARD = makeBoard(MODES, DIFFICULTIES, (place, d) => placeKey(place, d), { game: "fractions" });

/**
 * Before 8 December 2026 a round was all four kinds (`level-<d>`, as the Kotlin app's); a finished one counts for each
 * of them, its runs and time once.
 */
export function upgradeRecords(records: Partial<Record<string, LevelRecord>>): Partial<Record<string, LevelRecord>> {
  const old = DIFFICULTIES.filter((d) => records[`level-${d}`]);
  if (old.length === 0) return records;
  const out = { ...records };
  for (const d of old) {
    const before = out[`level-${d}`]!;
    MODES.forEach((_, place) => {
      const key = roundLevel(place, d);
      const now = out[key];
      const moved = place === 0 ? before : { ...before, runs: 0, seconds: 0 };
      if (!now || now.bestStars < before.bestStars) out[key] = now ? { ...moved, runs: now.runs, seconds: now.seconds } : moved;
    });
    delete out[`level-${d}`];
  }
  return out;
}

export const fractionsStore = createGameStore<FractionRun, FractionLevel | EndlessLevel, FractionChoice>({
  game: "fractions",
  isValid,
  // An endless run keeps one record per difficulty, its most right answers, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : roundLevel(run.place ?? 0, run.difficulty)),
  stars,
  score,
  // The first kind keeps the Kotlin app's key of the whole round, the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `fractions.${level}`;
    const [place, d] = level.split(".");
    return place === MODES[0] ? `fraction_crystals_level_${d}` : `fractions.${place}.${d}`;
  },
  firstChoice: { difficulty: 0 },
  upgrade: upgradeRecords,
});

/** A kind's name, by its number. */
export const placeName = (place: number) => t(`fractions.mode.${MODES[place]}` as MessageKey);

/** The crystal's colours (Kotlin: FractionCrystalPalette). */
export const CRYSTAL = {
  navy: "#081a3d",
  teal: "#64ecf4",
  gold: "#ffd980",
  pearl: "#f1f9ff",
  violet: "#a984ff",
  empty: "#22365e",
} as const;

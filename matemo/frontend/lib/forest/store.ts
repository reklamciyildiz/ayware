"use client";

import { endlessLevel, makeBoard, placeKey, type EndlessLevel } from "../board";
import { createGameStore, type LevelRecord } from "../game-store";
import { t, type MessageKey } from "../i18n";
import { DIFFICULTIES, isValid, score, STAGES, stars, type Difficulty, type ForestRun, type Stage } from "./engine";

export interface ForestChoice {
  difficulty: Difficulty;
  /** The stage picked in the lobby, 0-3; none yet is the first. */
  part?: number;
  /** The chosen difficulty's endless round is picked in the lobby (once open). */
  endless?: boolean;
}

export type ForestLevel = `${Stage}.${Difficulty}`;
const roundLevel = (part: number, difficulty: Difficulty) => placeKey(STAGES[part], difficulty) as ForestLevel;

/**
 * The star board (lib/board.ts): the forest's four stages at each difficulty, three stars each, opening in order (the
 * road through the forest); finishing all four opens that difficulty's endless round, which goes through them all.
 */
export const FOREST_BOARD = makeBoard(STAGES, DIFFICULTIES, (place, d) => placeKey(place, d));

/**
 * Before 7 December 2026 a round was the whole forest (`level-<d>`); a finished one counts for each of its four stages,
 * its runs and time once.
 */
export function upgradeRecords(records: Partial<Record<string, LevelRecord>>): Partial<Record<string, LevelRecord>> {
  const old = DIFFICULTIES.filter((d) => records[`level-${d}`]);
  if (old.length === 0) return records;
  const out = { ...records };
  for (const d of old) {
    const before = out[`level-${d}`]!;
    STAGES.forEach((_, part) => {
      const key = roundLevel(part, d);
      const now = out[key];
      const moved = part === 0 ? before : { ...before, runs: 0, seconds: 0 };
      if (!now || now.bestStars < before.bestStars) out[key] = now ? { ...moved, runs: now.runs, seconds: now.seconds } : moved;
    });
    delete out[`level-${d}`];
  }
  return out;
}

export const forestStore = createGameStore<ForestRun, ForestLevel | EndlessLevel, ForestChoice>({
  game: "forest",
  isValid,
  // An endless run keeps one record per difficulty, its most right answers, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : roundLevel(run.part ?? 0, run.difficulty)),
  stars,
  score,
  // The first stage keeps the Kotlin app's key of the whole forest, the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `forest.${level}`;
    const [place, d] = level.split(".");
    return place === STAGES[0] ? `sayi_avi_forest_stage1_${d}` : `forest.${place}.${d}`;
  },
  firstChoice: { difficulty: 0 },
  upgrade: upgradeRecords,
});

/** A stage's name, by its number. */
export const stageName = (part: number) => t(`forest.stage.${STAGES[part]}` as MessageKey);

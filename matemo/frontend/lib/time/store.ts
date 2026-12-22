"use client";

import { endlessLevel, makeBoard, placeKey, type EndlessLevel } from "../board";
import { createGameStore, type LevelRecord } from "../game-store";
import { t, type MessageKey } from "../i18n";
import { DIFFICULTIES, dateParts, isValid, score, stars, WORLDS, type DateCode, type Difficulty, type Text, type TimeRun } from "./engine";

export interface TimeChoice {
  difficulty: Difficulty;
  /** The world picked in the lobby, 0-4; none yet is the first. */
  world?: number;
  /** The chosen difficulty's endless round is picked in the lobby (once open). */
  endless?: boolean;
}

export type TimeWorld = (typeof WORLDS)[number];
export type TimeLevel = `${TimeWorld}.${Difficulty}`;
const roundLevel = (world: number, difficulty: Difficulty) => placeKey(WORLDS[world], difficulty) as TimeLevel;

/**
 * The star board (lib/board.ts): the tower's five worlds at each difficulty, three stars each; finishing all five opens
 * that difficulty's endless round, which goes through them all.
 */
export const TIME_BOARD = makeBoard(WORLDS, DIFFICULTIES, (place, d) => placeKey(place, d), { game: "time" });

/**
 * Before 7 December 2026 a round was the whole tower (`level-<d>`); a finished one counts for each of its five worlds,
 * its runs and time once.
 */
export function upgradeRecords(records: Partial<Record<string, LevelRecord>>): Partial<Record<string, LevelRecord>> {
  const old = DIFFICULTIES.filter((d) => records[`level-${d}`]);
  if (old.length === 0) return records;
  const out = { ...records };
  for (const d of old) {
    const before = out[`level-${d}`]!;
    WORLDS.forEach((_, w) => {
      const key = roundLevel(w, d);
      const now = out[key];
      const moved = w === 0 ? before : { ...before, runs: 0, seconds: 0 };
      if (!now || now.bestStars < before.bestStars) out[key] = now ? { ...moved, runs: now.runs, seconds: now.seconds } : moved;
    });
    delete out[`level-${d}`];
  }
  return out;
}

export const timeStore = createGameStore<TimeRun, TimeLevel | EndlessLevel, TimeChoice>({
  game: "time",
  isValid,
  // An endless run keeps one record per difficulty, its most right answers, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : roundLevel(run.world ?? 0, run.difficulty)),
  stars,
  score,
  // The first world keeps the Kotlin app's key of the whole tower, the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `time.${level}`;
    const [place, d] = level.split(".");
    return place === WORLDS[0] ? `time_tower_level_${d}` : `time.${place}.${d}`;
  },
  firstChoice: { difficulty: 0 },
  upgrade: upgradeRecords,
});

/** A world's name, by its number. */
export const worldName = (world: number) => t(`time.world.${WORLDS[world]}` as MessageKey);

/** A text the engine gave, in the child's language; a value that is a text of its own is said first. */
export function say(text: Text): string {
  const vars = text.vars && Object.fromEntries(Object.entries(text.vars).map(([k, v]) => [k, typeof v === "object" ? say(v) : v]));
  return t(`time.${text.key}` as MessageKey, vars);
}
export const monthName = (m: number) => t(`time.month.${m}` as MessageKey);
/** "6 Aralık 2026". */
export function dateName(code: DateCode) {
  const { y, m, d } = dateParts(code);
  return `${d} ${monthName(m)} ${y}`;
}

/** The tower's colours (Kotlin: TimeStyle). */
export const TIME = {
  ink: "#091b42",
  ocean: "#122e65",
  panel: "#1c3f7b",
  gold: "#ffd98a",
  ice: "#75f1f6",
  white: "#f5faff",
  lilac: "#c9a8ff",
  soft: "#c9e5f5",
  tile: "#193d70",
  chosen: "#337db0",
  /** The right answer, as the panel that opens the door. */
  right: "#136a6b",
} as const;

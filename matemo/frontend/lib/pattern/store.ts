"use client";

import { endlessLevel, makeBoard, placeKey, type EndlessLevel } from "../board";
import { createGameStore, type LevelRecord } from "../game-store";
import { t, type MessageKey } from "../i18n";
import { DIFFICULTIES, isValid, score, stars, WORLDS, type Difficulty, type PatternRun, type Text, type Tile } from "./engine";

export interface PatternChoice {
  difficulty: Difficulty;
  /** The world picked in the lobby, 0-4; none yet is the first. */
  world?: number;
  /** The chosen difficulty's endless round is picked in the lobby (once open). */
  endless?: boolean;
}

export type PatternWorld = (typeof WORLDS)[number];
export type PatternLevel = `${PatternWorld}.${Difficulty}`;
const roundLevel = (world: number, difficulty: Difficulty) => placeKey(WORLDS[world], difficulty) as PatternLevel;

/**
 * The star board (lib/board.ts): the forest's five worlds at each difficulty, three stars each (Selim, 7 December 2026:
 * a round is one world); finishing all five opens that difficulty's endless round, which goes through them all.
 */
export const PATTERN_BOARD = makeBoard(WORLDS, DIFFICULTIES, (place, d) => placeKey(place, d), { game: "pattern" });

/**
 * Before 7 December 2026 a round was the whole forest (`level-<d>`); a finished one counts for each of its five
 * worlds, its runs and time once.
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

export const patternStore = createGameStore<PatternRun, PatternLevel | EndlessLevel, PatternChoice>({
  game: "pattern",
  isValid,
  // An endless run keeps one record per difficulty, its most right answers, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : roundLevel(run.world ?? 0, run.difficulty)),
  stars,
  score,
  // The first world keeps the Kotlin app's key of the whole forest, the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `pattern.${level}`;
    const [place, d] = level.split(".");
    return place === WORLDS[0] ? `pattern_forest_level_${d}` : `pattern.${place}.${d}`;
  },
  firstChoice: { difficulty: 0 },
  upgrade: upgradeRecords,
});

/** A world's name, by its number. */
export const worldName = (world: number) => t(`pattern.world.${WORLDS[world]}` as MessageKey);

/** A text the engine gave, in the child's language; a value that is a text of its own is said first. */
export function say(text: Text): string {
  const vars = text.vars && Object.fromEntries(Object.entries(text.vars).map(([k, v]) => [k, typeof v === "object" ? say(v) : v]));
  return t(`pattern.${text.key}` as MessageKey, vars);
}

/** A stone's name, read out instead of its picture. */
export function tileLabel(tile: Tile): string {
  if (tile.kind === "number") return tile.label ?? String(tile.value);
  if (tile.kind === "dots") return t("pattern.dots", { n: tile.value });
  if (tile.kind === "arrow") {
    const way = t(`pattern.arrow.${tile.value % 8}` as MessageKey);
    return tile.accent >= 3 ? way : `${t(`pattern.size.${tile.accent}` as MessageKey)} ${way.toLocaleLowerCase("tr")}`;
  }
  if (tile.kind === "dual") return `${t(`pattern.color.${tile.value % 6}` as MessageKey)} ${t(`pattern.shape.${tile.accent % 6}` as MessageKey)}`;
  const count = tile.kind === "direction" ? 4 : tile.kind === "size" ? 3 : 6;
  return t(`pattern.${tile.kind}.${tile.value % count}` as MessageKey);
}

/** The forest's colours (Kotlin: ForestPalette). */
export const FOREST = {
  deep: "#0c254d",
  jade: "#69e5c6",
  gold: "#ffd77c",
  cream: "#f6fbf7",
  mist: "#c8e5df",
  violet: "#b9a3ff",
  colors: ["#ff675f", "#5ec4fa", "#ffd66e", "#54dfa4", "#b77bee", "#ffa35c"],
} as const;

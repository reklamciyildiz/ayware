"use client";

import { tieredStarKey } from "../board";
import { createGameStore } from "../game-store";
import { t, type MessageKey } from "../i18n";
import { endlessLevel, mazeLevel, upgradeRecords, type EndlessLevel, type MazeLevel } from "./board";
import { isValid, REGIONS, score, stars, type Difficulty, type MazeRun, type Region, type Text } from "./engine";

export interface MazeChoice {
  region: Region;
  difficulty: Difficulty;
  /** The chosen difficulty's endless walk is picked in the lobby (once open). */
  endless?: boolean;
}

export const mazeStore = createGameStore<MazeRun, MazeLevel | EndlessLevel, MazeChoice>({
  game: "maze",
  isValid,
  // A region at a difficulty: each has its own three stars (lib/maze/board.ts). Each difficulty's endless walk keeps
  // one record, its most gates opened, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : mazeLevel(REGIONS[run.region], run.difficulty)),
  stars,
  score,
  // The first tier keeps the Kotlin app's region key, so its saved stars can be matched later; the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `maze.${level}`;
    const [region, tier] = level.split(".");
    return tieredStarKey(`math_maze_region_${REGIONS.indexOf(region as Region) + 1}`, Number(tier));
  },
  upgrade: upgradeRecords,
  firstChoice: { region: "meadow", difficulty: 0 },
});

/** A text of the maze, its values texts too ("bilye"); keys are under `maze.`, the old ones written without it. */
export function say(text: Text): string {
  const key = text.key.startsWith("maze.") ? text.key : `maze.${text.key}`;
  const vars = text.vars && Object.fromEntries(Object.entries(text.vars).map(([k, v]) => [k, typeof v === "object" ? say(v) : v]));
  return t(key as MessageKey, vars);
}
export const regionName = (region: number) => t(`maze.region.${REGIONS[region]}` as MessageKey);
export const tierName = (difficulty: Difficulty) => t(`tier.${difficulty}` as MessageKey);

/** The maze's colours (Kotlin: MazeColors and MazeMap). */
export const MAZE = {
  night: "#071b37",
  ocean: "#124675",
  panel: "#164469",
  teal: "#83eedb",
  gold: "#ffd479",
  white: "#f6faff",
  muted: "#bcd8e9",
  path: "#bce8d8",
  wall: "#143c56",
  open: "#3fbf9c",
  you: "#2186cc",
} as const;

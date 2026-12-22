"use client";

import { createGameStore } from "../game-store";
import { tieredStarKey } from "../board";
import { endlessLevel, spaceLevel, upgradeRecords, type EndlessLevel, type SpaceLevel } from "./board";
import { isValid, PLANETS, score, stars, type PlanetId, type SpaceRun, type Tier } from "./engine";

export interface SpaceChoice {
  planet: PlanetId;
  tier: Tier;
  /** The chosen difficulty's endless flight is picked on the map (once open). */
  endless?: boolean;
}

export const spaceStore = createGameStore<SpaceRun, SpaceLevel | EndlessLevel, SpaceChoice>({
  game: "space",
  isValid,
  // A galaxy at a difficulty: each has its own three stars (lib/space/board.ts).
  // Each difficulty's endless flight keeps one record, its farthest flight (score is meteors hit), and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.tier) : spaceLevel(run.planet, run.tier)),
  stars,
  score,
  // The first tier keeps the Kotlin app's key, so its saved stars can be matched later; the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `space.${level}`;
    const [planet, tier] = level.split(".");
    const key = `SpaceMathAdventureActivity_Level_${PLANETS.findIndex((p) => p.id === planet) + 1}`;
    return tieredStarKey(key, Number(tier));
  },
  upgrade: upgradeRecords,
  firstChoice: { planet: "terra", tier: 0 },
});

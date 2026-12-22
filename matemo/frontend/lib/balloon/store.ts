"use client";

import { tieredStarKey } from "../board";
import { createGameStore } from "../game-store";
import { t, type MessageKey } from "../i18n";
import { balloonLevel, endlessLevel, upgradeRecords, type BalloonLevel, type EndlessLevel } from "./board";
import { isValid, REALMS, score, stars, type BalloonRun, type Pace, type RealmId, type Tier } from "./engine";

export interface BalloonChoice {
  realm: RealmId;
  tier: Tier;
  pace: Pace;
  /** The chosen difficulty's endless flight is picked on the map (once open). */
  endless?: boolean;
}

export const balloonStore = createGameStore<BalloonRun, BalloonLevel | EndlessLevel, BalloonChoice>({
  game: "balloon",
  isValid,
  // A realm at a difficulty: each has its own three stars (lib/balloon/board.ts). Each difficulty's endless flight
  // keeps one record, its most right balloons, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.tier) : balloonLevel(run.realm, run.tier)),
  stars,
  score,
  // The first tier keeps the Kotlin app's key, so its saved stars can be matched later; the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `balloon.${level}`;
    const [realm, tier] = level.split(".");
    return tieredStarKey(`BalloonPopGameActivity_level_${REALMS.findIndex((r) => r.id === realm) + 1}`, Number(tier));
  },
  upgrade: upgradeRecords,
  firstChoice: { realm: "sun", tier: 0, pace: "relaxed" },
});

export const realmName = (id: RealmId) => t(`balloon.realm.${id}` as MessageKey);
export const realmSkill = (id: RealmId) => t(`balloon.skill.${id}` as MessageKey);
export const paceName = (pace: Pace) => t(`balloon.pace.${pace}` as MessageKey);
export const tierName = (tier: Tier) => t(`tier.${tier}` as MessageKey);

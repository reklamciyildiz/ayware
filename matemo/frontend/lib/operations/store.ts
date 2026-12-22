"use client";

import { createGameStore } from "../game-store";
import { t, type MessageKey } from "../i18n";
import type { Operation } from "../space/engine";
import { endlessLevel, levelKey, type EndlessLevel, type OpsLevelKey } from "./board";
import { isValid, score, stars, type Level, type Mode, type OpsRun } from "./engine";

export { levelKey, type OpsLevelKey };

export interface OpsChoice {
  level: Level;
}

/** The Kotlin app's star keys: `addition_game_1` … for each operation and level. */
const KOTLIN_GAME: Record<Mode, string> = {
  add: "addition_game",
  subtract: "subtraction_game",
  multiply: "multiplication_game",
  divide: "division_game",
  mixed: "operations_mixed",
};

export const opsStore = createGameStore<OpsRun, OpsLevelKey | EndlessLevel, OpsChoice>({
  game: "operations",
  isValid,
  // A mode at a level has its own three stars (lib/operations/board.ts). Each level's endless round keeps one record,
  // its most right answers, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.level) : levelKey(run.mode, run.level)),
  stars,
  score,
  starKey: (key) => {
    if (key.startsWith("endless.")) return `operations.${key}`;
    const [mode, level] = key.split("-") as [Mode, string];
    return `${KOTLIN_GAME[mode]}_${Number(level) + 1}`;
  },
  firstChoice: { level: 0 },
});

export const modeName = (mode: Mode) => t(`operations.mode.${mode}` as MessageKey);
export const levelName = (level: Level) => t(`operations.level.${level}` as MessageKey);

/** Card colours on the hub (Kotlin: OperationsHubActivity.tint) and the play screen's accent (EnhancedMathGameScreen). */
export const OP_TINT: Record<Operation, string> = { add: "#29a6ff", subtract: "#ff6388", multiply: "#22ca8e", divide: "#ffb74b" };
export const OP_ACCENT: Record<Operation, string> = { add: "#6ce5ff", subtract: "#ff94b7", multiply: "#74f1ba", divide: "#ffd275" };
/** The mixed adventure's three phases (Keşif, Yıldız Yolu, Ustalık). */
export const PHASE_ACCENT = ["#77e9ff", "#ffd775", "#bd9bff"] as const;

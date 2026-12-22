"use client";

import { placeKey } from "../board";
import { createGameStore, type LevelRecord } from "../game-store";
import { endlessLevel, type EndlessLevel } from "./classic-board";
import { t, type MessageKey } from "../i18n";
import { readStored, useStored, writeStored } from "../storage";
import * as beach from "./beach";
import { NO_HISTORY, type ReviewHistory, type ReviewKind } from "./review";
import * as temple from "./temple";

/**
 * The hunt's classic regions (Kotlin's "Klasik Kumsal Koyu": the old atlas of Kumsal Koyu, Gizemli Orman and Antik
 * Tapınak). Each keeps its own runs under `mm.hunt.<region>.*`; a finished run counts on the day's path as Sayı Avı.
 * The difficulty is one choice for both, as Kotlin used the same counting-in-threes level for them; it is kept with
 * Kumsal Koyu's store (`mm.hunt.beach.choice`).
 */
export type ClassicRegion = "beach" | "temple";
export interface ClassicChoice {
  difficulty: beach.Difficulty;
  /** The stage picked in Kumsal Koyu's sheet, 0-4, and the room in Antik Tapınak's, 0-3; none yet is the first. */
  beachPart?: number;
  templePart?: number;
  /** The region whose endless round was picked last (once open), so its sheet opens on it. */
  endless?: ClassicRegion;
}

type BeachLevel = `${beach.Stage}.${beach.Difficulty}`;
type TempleLevel = `${temple.Ritual}.${temple.Difficulty}`;

/**
 * Before 7 December 2026 a round was the whole region (`beach-<d>`, `temple-<d>`); a finished one counts for each of
 * its stages, its runs and time once (on the first).
 */
function splitRecords(old: (d: number) => string, places: readonly string[]) {
  return (records: Partial<Record<string, LevelRecord>>): Partial<Record<string, LevelRecord>> => {
    const tiers = beach.DIFFICULTIES.filter((d) => records[old(d)]);
    if (tiers.length === 0) return records;
    const out = { ...records };
    for (const d of tiers) {
      const before = out[old(d)]!;
      places.forEach((place, part) => {
        const key = placeKey(place, d);
        const now = out[key];
        const moved = part === 0 ? before : { ...before, runs: 0, seconds: 0 };
        if (!now || now.bestStars < before.bestStars) out[key] = now ? { ...moved, runs: now.runs, seconds: now.seconds } : moved;
      });
      delete out[old(d)];
    }
    return out;
  };
}
export const upgradeBeach = splitRecords((d) => `beach-${d}`, beach.STAGES);
export const upgradeTemple = splitRecords((d) => `temple-${d}`, temple.RITUALS);

// A stage (a room) at a difficulty has its own three stars (lib/hunt/classic-board.ts); each difficulty's endless round
// keeps one record, its most right moves, and gives no stars. The first stage keeps the Kotlin app's key of the whole
// region, the others are new.
export const beachStore = createGameStore<beach.BeachRun, BeachLevel | EndlessLevel, ClassicChoice>({
  game: "hunt.beach",
  daily: "hunt",
  isValid: beach.isValid,
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : (placeKey(beach.STAGES[run.part ?? 0], run.difficulty) as BeachLevel)),
  stars: beach.stars,
  score: beach.score,
  starKey: (level) => {
    if (level.startsWith("endless.")) return `hunt.beach.${level}`;
    const [place, d] = level.split(".");
    return place === beach.STAGES[0] ? `sayi_avi_2_stage1_${d}` : `hunt.beach.${place}.${d}`;
  },
  firstChoice: { difficulty: 0 },
  upgrade: upgradeBeach,
});

export const templeStore = createGameStore<temple.TempleRun, TempleLevel | EndlessLevel, ClassicChoice>({
  game: "hunt.temple",
  daily: "hunt",
  isValid: temple.isValid,
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : (placeKey(temple.RITUALS[run.part ?? 0], run.difficulty) as TempleLevel)),
  stars: temple.stars,
  score: temple.score,
  starKey: (level) => {
    if (level.startsWith("endless.")) return `hunt.temple.${level}`;
    const [place, d] = level.split(".");
    return place === temple.RITUALS[0] ? `temple_adventure_${d}` : `hunt.temple.${place}.${d}`;
  },
  firstChoice: { difficulty: 0 },
  upgrade: upgradeTemple,
});

/** The levels the two regions add to Sayı Avı's star count: every stage and room at every difficulty. */
export const CLASSIC_LEVELS = beach.STAGES.length * beach.DIFFICULTIES.length + temple.RITUALS.length * temple.DIFFICULTIES.length;

/** The shared choice changed in part, from where the current one isn't at hand (a result page's effect). */
export function updateClassicChoice(change: Partial<ClassicChoice>) {
  beachStore.saveChoice({ ...readStored<ClassicChoice>("mm.hunt.beach.choice", { difficulty: 0 }), ...change });
}

/** A region's stages (rooms), and one's name by its number. */
export const classicPlaces = (region: ClassicRegion): readonly string[] => (region === "beach" ? beach.STAGES : temple.RITUALS);
export const classicStageName = (region: ClassicRegion, part: number) => t(`${region}.stage.${classicPlaces(region)[part]}` as MessageKey);

/** A text an engine gave, in the child's language. */
export const say = (text: { key: string; vars?: Record<string, string | number> }) => t(text.key as MessageKey, text.vars);

const REVIEW = "mm.review";
type Reviews = Partial<Record<ReviewKind, ReviewHistory>>;

export const useReviewHistory = (kind: ReviewKind): ReviewHistory => useStored<Reviews>(REVIEW, {})[kind] ?? NO_HISTORY;
export const readReviewHistory = (kind: ReviewKind): ReviewHistory => readStored<Reviews>(REVIEW, {})[kind] ?? NO_HISTORY;
export function saveReviewHistory(kind: ReviewKind, history: ReviewHistory) {
  writeStored(REVIEW, { ...readStored<Reviews>(REVIEW, {}), [kind]: history });
}

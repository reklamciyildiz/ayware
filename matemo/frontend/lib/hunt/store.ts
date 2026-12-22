"use client";

import { endlessLevel, makeBoard, placeKey, type EndlessLevel } from "../board";
import { createGameStore, type LevelRecord } from "../game-store";
import { t, type MessageKey } from "../i18n";
import { CHAPTER_LIST, DIFFICULTIES, isValid, score, stars, type Chapter, type Difficulty, type HuntRun, type Text, type World } from "./engine";

export interface HuntChoice {
  difficulty: Difficulty;
  /** The chapter picked in the lobby; none yet is the first. */
  chapter?: Chapter;
  /** The chosen difficulty's endless round is picked in the lobby (once open). */
  endless?: boolean;
}

/** The board's places: the world's four chapters (the same four in every world, each grade asks its own maths). */
export const CHAPTER_PLACES = ["chapter1", "chapter2", "chapter3", "chapter4"] as const;
export type ChapterPlace = (typeof CHAPTER_PLACES)[number];
export const chapterPlace = (chapter: Chapter): ChapterPlace => CHAPTER_PLACES[chapter];
export const placeChapter = (place: ChapterPlace) => CHAPTER_PLACES.indexOf(place) as Chapter;

export type HuntLevel = `${ChapterPlace}.${Difficulty}`;
const roundLevel = (chapter: Chapter, difficulty: Difficulty) => placeKey(chapterPlace(chapter), difficulty) as HuntLevel;

/**
 * The star board (lib/board.ts): the four chapters at each difficulty, three stars each; finishing all four opens that
 * difficulty's endless round, which goes through them all.
 */
export const HUNT_BOARD = makeBoard(CHAPTER_PLACES, DIFFICULTIES, (place, d) => placeKey(place, d), { game: "hunt" });

/**
 * Before 7 December 2026 a round was all four chapters (`level-<d>`); a finished one counts for each of them, its runs
 * and time once.
 */
export function upgradeRecords(records: Partial<Record<string, LevelRecord>>): Partial<Record<string, LevelRecord>> {
  const old = DIFFICULTIES.filter((d) => records[`level-${d}`]);
  if (old.length === 0) return records;
  const out = { ...records };
  for (const d of old) {
    const before = out[`level-${d}`]!;
    for (const c of CHAPTER_LIST) {
      const key = roundLevel(c, d);
      const now = out[key];
      const moved = c === 0 ? before : { ...before, runs: 0, seconds: 0 };
      if (!now || now.bestStars < before.bestStars) out[key] = now ? { ...moved, runs: now.runs, seconds: now.seconds } : moved;
    }
    delete out[`level-${d}`];
  }
  return out;
}

export const huntStore = createGameStore<HuntRun, HuntLevel | EndlessLevel, HuntChoice>({
  game: "hunt",
  isValid,
  // An endless run keeps one record per difficulty, its most right answers, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : roundLevel(run.chapter ?? 0, run.difficulty)),
  stars,
  score,
  // The first chapter keeps the Kotlin app's key of the whole hunt, the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `hunt.${level}`;
    const [place, d] = level.split(".");
    const chapter = placeChapter(place as ChapterPlace);
    return chapter === 0 ? `number_hunt_level_${d}` : `hunt.${place}.${d}`;
  },
  firstChoice: { difficulty: 0 },
  upgrade: upgradeRecords,
});

/** A text the engine gave, in the child's language. */
export const say = (text: Text) => t(`hunt.${text.key}` as MessageKey, text.vars);

/** The hunt's colours (Kotlin: NumberHuntV3Screen) and each world's accent. */
export const HUNT = {
  ink: "#081c30",
  ocean: "#123f5e",
  cream: "#fff5dc",
  amber: "#ffd075",
  mint: "#83efcb",
  tile: "#19567d",
  found: "#17765e",
  spent: "#183f51",
} as const;

export const WORLD_ACCENT: Record<World, string> = {
  beach: "#59d8dd",
  temple: "#ffc66e",
  crystals: "#b7a2ff",
  universe: "#7aaefe",
};

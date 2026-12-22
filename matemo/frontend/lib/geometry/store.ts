"use client";

import { endlessLevel, makeBoard, placeKey, type EndlessLevel } from "../board";
import { createGameStore, type LevelRecord } from "../game-store";
import { t, type MessageKey } from "../i18n";
import { readStored, writeStored } from "../storage";
import { DIFFICULTIES, isValid, ROOMS, score, SHAPES, stars, type Difficulty, type GeometryRun, type Room, type Shape, type Text } from "./engine";
import type { Flat, Solid } from "./shapes";

export interface GeometryChoice {
  difficulty: Difficulty;
  /** The room picked in the lobby, 0-3; none yet is the first. */
  room?: number;
  /** The chosen difficulty's endless round is picked in the lobby (once open). */
  endless?: boolean;
}

export type GeometryLevel = `${Room}.${Difficulty}`;
const roundLevel = (room: number, difficulty: Difficulty) => placeKey(ROOMS[room], difficulty) as GeometryLevel;

/**
 * The star board (lib/board.ts): the castle's four rooms at each difficulty, three stars each; the rooms open in order
 * (`reached`), and finishing all four opens that difficulty's endless round, which goes through them all.
 */
export const GEOMETRY_BOARD = makeBoard(ROOMS, DIFFICULTIES, (place, d) => placeKey(place, d), { game: "geometry" });

/**
 * Before 7 December 2026 a round was the whole castle (`level-<d>`); a finished one counts for each of its four rooms,
 * its runs and time once.
 */
export function upgradeRecords(records: Partial<Record<string, LevelRecord>>): Partial<Record<string, LevelRecord>> {
  const old = DIFFICULTIES.filter((d) => records[`level-${d}`]);
  if (old.length === 0) return records;
  const out = { ...records };
  for (const d of old) {
    const before = out[`level-${d}`]!;
    ROOMS.forEach((_, room) => {
      const key = roundLevel(room, d);
      const now = out[key];
      const moved = room === 0 ? before : { ...before, runs: 0, seconds: 0 };
      if (!now || now.bestStars < before.bestStars) out[key] = now ? { ...moved, runs: now.runs, seconds: now.seconds } : moved;
    });
    delete out[`level-${d}`];
  }
  return out;
}

/** Records per room and difficulty. (The Kotlin app gave one star once, for the first castle.) */
export const geometryStore = createGameStore<GeometryRun, GeometryLevel | EndlessLevel, GeometryChoice>({
  game: "geometry",
  isValid,
  // An endless run keeps one record per difficulty, its most right answers, and gives no stars.
  level: (run) => (run.endless ? endlessLevel(run.difficulty) : roundLevel(run.room ?? 0, run.difficulty)),
  stars,
  score,
  // The first room keeps the Kotlin app's key of the whole castle, the others are new.
  starKey: (level) => {
    if (level.startsWith("endless.")) return `geometry.${level}`;
    const [place, d] = level.split(".");
    return place === ROOMS[0] ? `geometry_castle_level_${d}` : `geometry.${place}.${d}`;
  },
  firstChoice: { difficulty: 0 },
  upgrade: upgradeRecords,
});

/** A room's name, by its number. */
export const roomName = (room: number) => t(`geometry.room.${ROOMS[room]}` as MessageKey);

/**
 * The weak shape (Kotlin: GeometryCastleProgressStore's weak_shape): the last one got wrong; the next castle starts on
 * it. A castle with no mistake and no hint clears it.
 */
const WEAK = "mm.geometry.weak";
export function readWeak(): Shape | null {
  const value = readStored<unknown>(WEAK, null);
  return SHAPES.includes(value as Shape) ? (value as Shape) : null;
}
export const noteWeak = (shape: Shape) => writeStored(WEAK, shape);
export const clearWeak = () => writeStored(WEAK, null);

export const shapeName = (shape: Shape) => t(`geometry.shape.${shape}` as MessageKey);

/** A text from the engine, the texts in its values said first. */
export function say(text: Text): string {
  const vars = text.vars && Object.fromEntries(Object.entries(text.vars).map(([k, v]) => [k, typeof v === "object" ? say(v) : v]));
  return t(`geometry.${text.key}` as MessageKey, vars);
}

/** The castle's colours (Kotlin: GeometryCastleScreen and its shape tints). */
export const GEO = {
  gold: "#ffd78a",
  ink: "#0f2940",
  mint: "#7ef1da",
  panel: "#17455e",
  pale: "#e9f7f5",
  navy: "#102f52",
} as const;

export const SHAPE_TINT: Record<Flat, string> = {
  circle: "#73ecf4",
  disc: "#73ecf4",
  hexagon: "#73ecf4",
  irrHexagon: "#73ecf4",
  triangle: "#ffcb79",
  isosceles: "#ffcb79",
  scalene: "#ffcb79",
  rightTri: "#ffcb79",
  rightIso: "#ffcb79",
  obtuseTri: "#ffcb79",
  acuteTri: "#ffcb79",
  pentagon: "#ffcb79",
  irrPentagon: "#ffcb79",
  square: "#b9a9ff",
  octagon: "#b9a9ff",
  irrOctagon: "#b9a9ff",
  rectangle: "#ffa5cb",
  trapezoid: "#ffa5cb",
  rightTrapezoid: "#ffa5cb",
  rhombus: "#76eab8",
  parallelogram: "#76eab8",
  irrQuad: "#76eab8",
};
export const SOLID_TINT: Record<Solid, string> = {
  cube: "#b9a9ff",
  squarePrism: "#9b8cf0",
  rectPrism: "#ffa5cb",
  triPrism: "#ffcb79",
  pyramid: "#f2b45f",
  cylinder: "#73ecf4",
  cone: "#76eab8",
  sphere: "#ff8fb1",
};

import type { Tier } from "./engine";

/**
 * The arena in normalised space: x and y from 0 to 1 across the arena, y growing downwards. Ported from the Kotlin
 * app's `SpaceCombatPhysics`. Only a confirmed hit leaves the arena; flight is visual.
 */
export interface Laser {
  id: number;
  x: number;
  y: number;
}

export interface Target {
  id: number;
  /** The meteor's place, left to right: the option it carries. */
  value: number;
  baseX: number;
  phase: number;
}

export interface CombatFrame {
  elapsed: number;
  lasers: Laser[];
  nextLaserId: number;
}

export const SHIP_Y = 0.85;
export const SHIP_MIN_X = 0.06;
export const SHIP_MAX_X = 0.94;
const LASER_START_Y = 0.81;
const SHOT_SPEED = 1.3;
const MAX_LASERS = 7;
const MAX_STEP = 0.06;

export function emptyFrame(): CombatFrame {
  return { elapsed: 0, lasers: [], nextLaserId: 1 };
}

export function clampShip(x: number): number {
  return Math.min(SHIP_MAX_X, Math.max(SHIP_MIN_X, x));
}

/** One meteor per option, spread across the arena. */
export function targets(count: number): Target[] {
  return Array.from({ length: count }, (_, index) => ({ id: index, value: index, baseX: (index + 0.5) / count, phase: index * 0.19 }));
}

const SPEEDS: Record<Tier, number> = { 0: 0.102, 1: 0.122, 2: 0.143 };

/** Where a meteor is: falling, swaying a little, back at the top when it leaves the arena. */
export function position(target: Target, time: number, tier: Tier): { x: number; y: number; cycle: number } {
  const cycle = (Math.max(time, 0) * SPEEDS[tier] + target.phase) % 1;
  const sway = Math.sin(time * 1.05 + target.id * 1.7) * 0.025;
  return { x: Math.min(0.93, Math.max(0.07, target.baseX + sway)), y: -0.1 + cycle * 0.84, cycle };
}

export function fire(frame: CombatFrame, shipX: number): CombatFrame {
  if (!Number.isFinite(shipX) || frame.lasers.length >= MAX_LASERS) return frame;
  return {
    ...frame,
    lasers: [...frame.lasers, { id: frame.nextLaserId, x: clampShip(shipX), y: LASER_START_Y }],
    nextLaserId: frame.nextLaserId + 1,
  };
}

/** Moves time and lasers on; the first laser that reaches a meteor reports its value. */
export function advance(
  frame: CombatFrame,
  dt: number,
  list: readonly Target[],
  tier: Tier,
): { frame: CombatFrame; impact: Target | null } {
  if (!Number.isFinite(dt) || dt <= 0) return { frame, impact: null };
  const step = Math.min(dt, MAX_STEP);
  const elapsed = frame.elapsed + step;
  const survivors: Laser[] = [];
  let impact: Target | null = null;
  for (const laser of frame.lasers) {
    const y = laser.y - step * SHOT_SPEED;
    if (y < -0.14) continue;
    if (!impact) {
      const struck = list.find((target) => {
        const p = position(target, elapsed, tier);
        return Math.abs(laser.x - p.x) < 0.082 && Math.abs(y - p.y) < 0.078;
      });
      if (struck) {
        impact = struck;
        continue;
      }
    }
    survivors.push({ ...laser, y });
  }
  return { frame: { ...frame, elapsed, lasers: survivors }, impact };
}

import { ENDLESS_LIVES } from "./board";
import { mixSeed } from "./random";

/**
 * The endless round of a game with one round per difficulty (lib/board.ts): the round's tasks again and again, lap
 * after lap, each lap on a seed of its own so the questions differ; the first lap is the round itself. Every wrong
 * answer (what the game counts in `errors`) costs one of the three lives; the last one ends it.
 */
export const lapSeed = (seed: number, lap: number) => (lap === 0 ? seed : mixSeed(seed, 0xe9d1e55, lap) || 1);

/** Lives left after `errors` wrong answers. */
export const livesLeft = (errors: number) => Math.max(0, ENDLESS_LIVES - errors);

/** The wrong answer that took the last life ends the run. */
export const outOfLives = (errors: number) => errors >= ENDLESS_LIVES;

export { ENDLESS_LIVES };

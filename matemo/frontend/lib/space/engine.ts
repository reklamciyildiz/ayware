import { formatNumber } from "../operations/curriculum";
import { createRandom, mixSeed } from "../random";
import { makers, type Board, type Label, type Spec, type Text } from "./content";

/**
 * Uzay Macerası: 15 questions, each answered by shooting the meteor that carries the answer. Ported from the Kotlin
 * app's `SpaceExpeditionEngine` (same planets, stars and score).
 *
 * Runs begun now (`v: 2`) ask after the 2024 programme for grades 1-8 (lib/space/content.ts): each planet is a way of
 * thinking about numbers, each difficulty a step further within the grade; the hardest level has four meteors. Runs
 * saved before keep the Kotlin questions (`puzzle`), grades 1-4.
 */
export const STAGES = 15;
export const MAX_SHIELDS = 3;

export type PlanetId = "terra" | "aqua" | "pyra" | "luna" | "nova";
export type Tier = 0 | 1 | 2;
export type Operation = "add" | "subtract" | "multiply" | "divide";

export interface Planet {
  id: PlanetId;
  index: number;
  /** The planet's colour in the Kotlin app (GalaxyPaint.planets): the arena's frame, the chosen row. */
  color: string;
}

export const PLANETS: readonly Planet[] = [
  { id: "terra", index: 0, color: "#68e6ac" },
  { id: "aqua", index: 1, color: "#7acfef" },
  { id: "pyra", index: 2, color: "#fd8b6b" },
  { id: "luna", index: 3, color: "#c4a6ff" },
  { id: "nova", index: 4, color: "#fd9ed1" },
];

export const TIERS: readonly Tier[] = [0, 1, 2];

export function planetById(id: string | null | undefined): Planet | undefined {
  return PLANETS.find((p) => p.id === id);
}

export interface SpaceRun {
  seed: number;
  planet: PlanetId;
  tier: Tier;
  /** The profile grade when the run began: 1-8, or 1-4 in a run saved before the new questions. */
  grade: number;
  /** The questions after the programme (lib/space/content.ts); a run without it keeps the Kotlin ones. */
  v?: 2;
  /** Questions answered. */
  stage: number;
  completed: boolean;
  attempts: number;
  errors: number;
  hints: number;
  /** Questions answered without a wrong shot or a hint. */
  firstTry: number;
  /** The current question already had a wrong shot or a hint. */
  tainted: boolean;
  hintVisible: boolean;
  combo: number;
  bestCombo: number;
  /** Lost on a wrong shot, never below one: a wrong answer costs stars, not the game. In the endless flight the last
   * one lost ends it. */
  shields: number;
  /** A difficulty's endless flight, open once its five galaxies are finished (lib/space/board.ts): no last question,
   * the galaxies come in turn at that difficulty; it ends when the shields are gone. `planet` follows the leg. */
  endless?: boolean;
}

/** In the endless flight a new galaxy comes every this many meteors. */
export const ENDLESS_LEG = 5;

const legPlanet = (stage: number): PlanetId => PLANETS[Math.floor(stage / ENDLESS_LEG) % PLANETS.length].id;

export interface SpacePuzzle {
  a: number;
  b: number;
  operation: Operation;
  answer: number;
  /** Three values, one of them the answer: the meteors. */
  choices: number[];
}

export const SYMBOLS: Record<Operation, string> = { add: "+", subtract: "−", multiply: "×", divide: "÷" };

/** The grade a run plays: the profile's, 1-8 (`classic`: the Kotlin questions' 1-4). */
export function gameGrade(profileGrade: number | null | undefined, classic = false): number {
  return Math.min(classic ? 4 : 8, Math.max(1, Math.round(profileGrade ?? 1)));
}

export function begin(seed: number, planet: PlanetId, tier: Tier, profileGrade: number | null | undefined): SpaceRun {
  return {
    seed,
    planet,
    tier,
    grade: gameGrade(profileGrade),
    v: 2,
    stage: 0,
    completed: false,
    attempts: 0,
    errors: 0,
    hints: 0,
    firstTry: 0,
    tainted: false,
    hintVisible: false,
    combo: 0,
    bestCombo: 0,
    shields: MAX_SHIELDS,
  };
}

export function beginEndless(seed: number, tier: Tier, profileGrade: number | null | undefined): SpaceRun {
  return { ...begin(seed, legPlanet(0), tier, profileGrade), endless: true };
}

const ORDER: readonly Operation[] = ["add", "subtract", "multiply", "divide"];

function operationFor(grade: number, planet: Planet, stage: number, seed: number): Operation {
  if (grade === 1) return planet.id === "aqua" || stage % 5 === 4 ? "subtract" : "add";
  if (grade === 2) return planet.id === "aqua" || stage % 4 === 3 ? "subtract" : "add";
  if (grade === 3) {
    if (planet.id === "pyra") return "multiply";
    if (planet.id === "luna") return "divide";
    if (planet.id === "aqua") return "subtract";
    return ORDER[(stage + planet.index) % 4];
  }
  if (planet.id === "nova") return ORDER[(stage + ((seed >>> 0) >>> 2)) % 4];
  return ORDER[planet.index];
}

/** The largest sum (or the largest number subtracted from) for a grade and tier. */
function additionCap(grade: number, tier: Tier): number {
  if (grade === 1) return [10, 15, 20][tier];
  if (grade === 2) return [20, 50, 100][tier];
  if (grade === 3) return [50, 100, 200][tier];
  return [100, 250, 500][tier];
}

function factorCap(grade: number, tier: Tier): number {
  return grade === 3 ? [5, 7, 10][tier] : [6, 9, 12][tier];
}

/** The Kotlin question of a run saved before the new ones. */
export function puzzle(run: SpaceRun): SpacePuzzle {
  const planet = planetById(run.planet) ?? PLANETS[0];
  const stage = run.endless ? Math.max(run.stage, 0) : Math.min(Math.max(run.stage, 0), STAGES - 1);
  const rng = createRandom(mixSeed(run.seed, planet.index, stage, run.tier, run.grade));
  const operation = operationFor(run.grade, planet, stage, run.seed);
  let a: number;
  let b: number;
  let answer: number;
  if (operation === "add") {
    answer = rng.int(4, additionCap(run.grade, run.tier) + 1);
    a = rng.int(1, answer);
    b = answer - a;
  } else if (operation === "subtract") {
    a = rng.int(4, additionCap(run.grade, run.tier) + 1);
    b = rng.int(1, a);
    answer = a - b;
  } else if (operation === "multiply") {
    const cap = factorCap(run.grade, run.tier);
    a = rng.int(2, cap + 1);
    b = rng.int(2, cap + 1);
    answer = a * b;
  } else {
    const cap = factorCap(run.grade, run.tier);
    b = rng.int(2, cap + 1);
    answer = rng.int(2, cap + 1);
    a = answer * b;
  }

  // Wrong values close to the answer, so the meteors can't be told apart by size alone.
  const choices = new Set<number>([answer]);
  const distance = run.grade === 1 ? 2 : run.grade === 2 ? 4 : run.grade === 3 ? 5 : 8;
  for (let tries = 1; choices.size < 3 && tries <= 100; tries++) {
    const delta = rng.int(1, distance + 2) * (tries % 2 === 0 ? -1 : 1);
    const other = answer + delta;
    if (other >= 0 && other !== answer) choices.add(other);
  }
  for (let candidate = answer + 1; choices.size < 3; candidate++) choices.add(candidate);

  return { a, b, operation, answer, choices: rng.shuffle([...choices]) };
}

// ———————————————————————————————————————— the questions after the programme

/** One question as the screen shows it, from either kind of run. */
export interface SpaceTask {
  ask?: Text;
  /** The question in numbers and signs, written large. */
  show?: string;
  board?: Board;
  /** The meteors, left to right. */
  options: Label[];
  right: number;
  way: Text;
}

export const labelKey = (l: Label) => (typeof l === "string" ? l : JSON.stringify(l));
const specId = (s: Spec) => JSON.stringify([s.ask, s.show, s.board, s.answer]);

/** A question that can be shown: an answer and at least two different wrong meteors, nothing broken in them. */
export function wellFormed(s: Spec): boolean {
  const bad = (l: Label) => {
    const k = labelKey(l);
    return !k || /NaN|undefined|Infinity|null/.test(k);
  };
  if (bad(s.answer) || /NaN|undefined|Infinity/.test(JSON.stringify([s.ask, s.show ?? "", s.board ?? null, s.way]))) return false;
  const wrong = new Set(s.wrong.filter((w) => !bad(w)).map(labelKey));
  wrong.delete(labelKey(s.answer));
  return wrong.size >= 2;
}

/** How many meteors a question has: four at the hardest level. */
export const meteorsAt = (tier: Tier) => (tier === 2 ? 4 : 3);

const specCache = new Map<string, Spec[]>();

/**
 * The questions of a stretch of flight (a whole run, or an endless leg), built in turn so none repeats: each takes
 * the first well-formed question of its seed not asked before in the stretch, trying up to 40 seeds.
 */
function specsFor(run: SpaceRun, planet: Planet, start: number, upto: number): Spec[] {
  const key = `${run.seed}|${planet.id}|${run.tier}|${run.grade}|${start}`;
  const have = specCache.get(key) ?? [];
  if (have.length > upto - start) return have;
  const menu = makers(run.grade, planet.id, run.tier);
  const order = createRandom(mixSeed(run.seed, start, planet.index, run.tier, run.grade, 7)).shuffle(menu.map((_, i) => i));
  const list = [...have];
  const seen = new Set(list.map(specId));
  for (let n = start + list.length; n <= upto; n++) {
    const maker = menu[order[(n - start) % order.length]];
    let chosen: Spec | null = null;
    let fallback: Spec | null = null;
    for (let k = 0; k < 40 && !chosen; k++) {
      const spec = maker(createRandom(mixSeed(run.seed, n, k + 1, planet.index, run.tier, run.grade, 2)));
      if (!wellFormed(spec)) continue;
      fallback ??= spec;
      if (!seen.has(specId(spec))) chosen = spec;
    }
    const spec = chosen ?? fallback;
    if (!spec) throw new Error(`space: no question for ${key} at ${n}`);
    seen.add(specId(spec));
    list.push(spec);
  }
  if (specCache.size > 64) specCache.delete(specCache.keys().next().value!);
  specCache.set(key, list);
  return list;
}

function stageOf(run: SpaceRun): number {
  return run.endless ? Math.max(run.stage, 0) : Math.min(Math.max(run.stage, 0), STAGES - 1);
}

/** The question in front of the ship. */
export function currentTask(run: SpaceRun): SpaceTask {
  const planet = planetById(run.planet) ?? PLANETS[0];
  const stage = stageOf(run);
  if (run.v !== 2) {
    const q = puzzle(run);
    return {
      show: `${formatNumber(q.a)} ${SYMBOLS[q.operation]} ${formatNumber(q.b)} = ?`,
      options: q.choices.map(formatNumber),
      right: q.choices.indexOf(q.answer),
      way: { key: `space.hint.${q.operation}`, vars: { a: q.a, b: q.b } },
    };
  }
  const start = run.endless ? stage - (stage % ENDLESS_LEG) : 0;
  const spec = specsFor(run, planet, start, stage)[stage - start];
  const wrong: Label[] = [];
  for (const w of spec.wrong) {
    const k = labelKey(w);
    if (k !== labelKey(spec.answer) && !wrong.some((x) => labelKey(x) === k)) wrong.push(w);
  }
  const rng = createRandom(mixSeed(run.seed, stage, 99, planet.index, run.tier, run.grade, 2));
  const options = rng.shuffle([spec.answer, ...wrong.slice(0, meteorsAt(run.tier) - 1)]);
  return {
    ask: spec.ask,
    show: spec.show,
    board: spec.board,
    options,
    right: options.findIndex((o) => labelKey(o) === labelKey(spec.answer)),
    way: spec.way,
  };
}

/** A laser hit meteor `index` (left to right). A right answer brings the next question at once. */
export function shoot(run: SpaceRun, index: number): SpaceRun {
  if (run.completed) return run;
  const t = currentTask(run);
  if (!Number.isInteger(index) || index < 0 || index >= t.options.length) return run;
  return settle(run, index === t.right);
}

/** A laser hit the meteor carrying `value` (in a run with the new questions, `value` is the meteor's index). */
export function fireAt(run: SpaceRun, value: number): SpaceRun {
  if (run.completed) return run;
  if (run.v === 2) return shoot(run, value);
  const q = puzzle(run);
  if (!q.choices.includes(value)) return run;
  return settle(run, value === q.answer);
}

function settle(run: SpaceRun, right: boolean): SpaceRun {
  if (!right) {
    const shields = run.endless ? run.shields - 1 : Math.max(run.shields - 1, 1);
    return {
      ...run,
      attempts: run.attempts + 1,
      errors: run.errors + 1,
      tainted: true,
      combo: 0,
      shields,
      completed: run.endless === true && shields === 0,
    };
  }
  const stage = run.stage + 1;
  const combo = run.combo + 1;
  return {
    ...run,
    ...(run.endless ? { planet: legPlanet(stage) } : {}),
    stage,
    completed: !run.endless && stage === STAGES,
    attempts: run.attempts + 1,
    firstTry: run.firstTry + (run.tainted ? 0 : 1),
    combo,
    bestCombo: Math.max(run.bestCombo, combo),
    tainted: false,
    hintVisible: false,
  };
}

export function hint(run: SpaceRun): SpaceRun {
  if (run.completed || run.hintVisible) return run;
  return { ...run, hints: run.hints + 1, tainted: true, hintVisible: true };
}

export function stars(run: SpaceRun): number {
  if (!run.completed || run.endless) return 0;
  if (run.firstTry >= 13 && run.errors <= 2 && run.hints <= 1) return 3;
  if (run.firstTry >= 10 && run.errors <= 6) return 2;
  return 1;
}

/** The endless flight's score is how far it went: the record is the most meteors hit. */
export function score(run: SpaceRun): number {
  if (run.endless) return run.stage;
  return Math.max(0, run.stage * 100 + run.firstTry * 30 + run.bestCombo * 12 - run.errors * 22 - run.hints * 15);
}

/** A run read back from storage is usable. */
export function isValid(run: unknown): run is SpaceRun {
  if (!run || typeof run !== "object") return false;
  const r = run as SpaceRun;
  return (
    typeof r.seed === "number" &&
    r.seed > 0 &&
    !!planetById(r.planet) &&
    TIERS.includes(r.tier) &&
    (r.v === undefined || r.v === 2) &&
    r.grade >= 1 &&
    r.grade <= (r.v === 2 ? 8 : 4) &&
    r.stage >= 0 &&
    r.shields <= MAX_SHIELDS &&
    (r.endless === true
      ? r.completed === (r.shields === 0) && r.shields >= 0 && r.planet === legPlanet(r.stage)
      : r.endless === undefined && r.stage <= STAGES && r.completed === (r.stage === STAGES) && r.shields >= 1)
  );
}

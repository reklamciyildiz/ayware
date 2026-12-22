import { ENDLESS_LIVES } from "../board";
import { createRandom, mixSeed, type Random } from "../random";
import { gameGrade } from "./kit";
import { beachFor, type Beach, type Board, type Route, type SealQuestion, type Shells, type Text, type Vault } from "./beach-content";

/**
 * Kumsal Koyu, the hunt's classic first region, five stages. Since v2 (Selim, December 2026: every region by grade) the
 * cove is the profile's grade's (lib/hunt/beach-content.ts); runs saved before keep the Kotlin threes, below.
 *
 * The Kotlin cove: counting in threes over five stages. Shells grouped in threes, a
 * board with the five multiples of 3 among sixteen stones, a vault whose code is the next of three numbers going up
 * by 3, a route of four stones each 3 more than the last, and a seal of three word problems. Ported from the Kotlin
 * app's `SayiAviEngine` (generators, numbers, choices) and `SayiAvi2Screen` with its stage screens (the order, what
 * counts as a move, when a hint is shown); the briefing screen before the first stage is not here. A round is one
 * stage (the endless round goes through all five).
 *
 * Texts come out as keys with values (`beach.*` in the locale), the page writes them.
 */
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const STAGES = ["shells", "board", "vault", "route", "seal"] as const;
export type Stage = (typeof STAGES)[number];
export const BOARD_TARGETS = 5;
export const ROUTE_STEPS = 4;
export const SEAL_QUESTIONS = 3;
/** The answers each stage asks for: the shells' total, the board's check, the vault's code, four steps, three questions. */
export const STAGE_STEPS = [1, 1, 1, ROUTE_STEPS, SEAL_QUESTIONS] as const;

export type { Text, Beach, Board, Route, RouteNode, SealQuestion, Shells, Vault } from "./beach-content";
const text = (key: string, vars?: Text["vars"]): Text => (vars ? { key, vars } : { key });

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const by = <X>(d: Difficulty, values: [X, X, X]) => values[d];
/** Labels for numbers, shuffled, and the right one's place. */
const labelled = (r: Random, values: number[], right: number) => {
  const all = r.shuffle(values);
  return { choices: all.map(String), answer: all.indexOf(right) };
};

/** Kabuk kümeleri: 2 groups on Temel, 2–4 on Orta, 4–6 on Zor, three shells each. */
function shells(d: Difficulty, r: Random): Shells {
  const groups = by(d, [2, r.int(2, 5), r.int(4, 7)]);
  const total = groups * 3;
  return {
    size: 3,
    groups,
    count: text("beach.shells.count"),
    ...labelled(r, [total, total - 3, total + 3, total + 1], total),
    right: text("beach.shells.right", { g: groups, n: total }),
    hint: text("beach.shells.hint"),
  };
}

/** Sayı tahtası: five multiples of 3 and eleven numbers that are not, sixteen stones. */
function board(d: Difficulty, r: Random): Board {
  const maxMultiplier = by(d, [5, 12, 20]);
  const targets = r
    .shuffle(range(1, maxMultiplier).map((n) => n * 3))
    .slice(0, BOARD_TARGETS)
    .sort((a, b) => a - b);
  const maxOther = by(d, [22, 35, 65]);
  const others = r.shuffle(range(1, maxOther).filter((n) => n % 3 !== 0)).slice(0, 11);
  const numbers = r.shuffle([...targets, ...others]);
  return { stones: numbers.map(String), targets: targets.map((n) => numbers.indexOf(n)), ask: text("beach.board.ask"), hint: text("beach.board.hint.0") };
}

/** Şifre kasası: start, start + 3, start + 6, and the code is start + 9. */
function vault(d: Difficulty, r: Random): Vault {
  const start = by(d, [r.int(1, 4), r.int(1, 9), r.int(10, 21)]) * 3;
  const answer = start + 9;
  const others = [answer - 2, answer - 1, answer + 3].filter((n) => n > 0);
  const c = labelled(r, [answer, ...others], answer);
  return { sequence: [start, start + 3, start + 6].map(String), options: c.choices, answer: c.answer, hint: text("beach.vault.hint") };
}

/** Where the eight stones lie on the sea (Kotlin's fixed layout), the route's four on the even places. */
const ROUTE_XY: [number, number][] = [
  [0.22, 0.78],
  [0.68, 0.74],
  [0.38, 0.58],
  [0.78, 0.52],
  [0.52, 0.38],
  [0.24, 0.34],
  [0.74, 0.2],
  [0.35, 0.16],
];

/** Hazine rotası: four stones each 3 more than the last, four stones off the route. */
function route(d: Difficulty, r: Random): Route {
  const starts = by(d, [[3, 6], [3, 6, 9, 12, 15], [18, 21, 24, 27, 30]]);
  const start = starts[r.int(0, starts.length)];
  const targets = range(0, 3).map((i) => start + 3 * i);
  const others = r.shuffle(range(2, start + 20).filter((n) => !targets.includes(n))).slice(0, 4);
  const values = [targets[0], others[0], targets[1], others[1], targets[2], others[2], targets[3], others[3]];
  const nodes = values.map((value, i) => ({
    id: i + 1,
    label: String(value),
    step: i % 2 === 0 ? i / 2 : -1,
    x: ROUTE_XY[i][0],
    y: ROUTE_XY[i][1],
  }));
  return { nodes, targets: targets.map(String), op: "+ 3", hint: text("beach.route.wrong") };
}

/** Hazine mührü: the threes grouped again, in bags, packs and boxes. */
function seal(d: Difficulty, r: Random): SealQuestion[] {
  const bags = by(d, [r.int(2, 4), r.int(2, 5), r.int(5, 9)]);
  const packs = by(d, [3, r.int(3, 6), r.int(6, 10)]);
  const boxes = by(d, [2, r.int(2, 5), r.int(5, 9)]);
  const choices = (answer: number) => {
    const out = [...new Set([answer, answer + 3, answer + 1, Math.max(1, answer - 3)])];
    for (let next = answer + 2; out.length < 4; next++) if (!out.includes(next)) out.push(next);
    return labelled(r, out, answer);
  };
  const q = (kind: string, answer: number, vars: Text["vars"], explain: Text["vars"]): SealQuestion => ({
    prompt: text(`beach.seal.${kind}`, vars),
    ...choices(answer),
    hint: text(`beach.seal.${kind}.hint`, vars),
    explanation: text(`beach.seal.${kind}.explain`, explain),
  });
  if (d === 2) {
    const total = (bags + 2) * 3;
    const left = (packs - 2) * 3;
    const lanterns = (boxes + 1) * 3;
    return [
      q("moreBags", total, { n: bags }, { n: bags, bags: bags + 2, total }),
      q("usedPacks", left, { n: packs }, { n: packs, packs: packs - 2, left }),
      q("boxesInOut", lanterns, { n: boxes }, { boxes: boxes + 1, total: lanterns }),
    ];
  }
  return [
    q("bags", bags * 3, { n: bags }, { n: bags, total: bags * 3 }),
    q("packs", packs * 3, { n: packs }, { n: packs, total: packs * 3 }),
    q("oneMore", (boxes + 1) * 3, { n: boxes }, { boxes: boxes + 1, total: (boxes + 1) * 3 }),
  ];
}

/** The Kotlin cove (counting in threes), the same for the same seed: runs saved before v2. */
export function generate(seed: number, difficulty: Difficulty): Beach {
  const r = (salt: number) => createRandom(mixSeed(seed, salt, difficulty));
  return check({
    shells: shells(difficulty, r(17)),
    board: board(difficulty, r(101)),
    vault: vault(difficulty, r(202)),
    route: route(difficulty, r(303)),
    seal: seal(difficulty, r(55)),
  });
}

/** The grade's cove (lib/hunt/beach-content.ts). */
export function generateFor(seed: number, difficulty: Difficulty, grade: number): Beach {
  return check(beachFor(createRandom(mixSeed(seed, 0xbe2c, difficulty, grade)), gameGrade(grade), difficulty));
}

export { gameGrade };

const distinct = (items: readonly unknown[]) => new Set(items).size === items.length;
const oneOf = (choices: string[], answer: number) => choices.length >= 3 && distinct(choices) && Number.isInteger(answer) && answer >= 0 && answer < choices.length;
function check(b: Beach): Beach {
  const ok =
    b.shells.size >= 2 && b.shells.groups >= 2 && oneOf(b.shells.choices, b.shells.answer) &&
    b.board.stones.length === 16 && distinct(b.board.stones) && b.board.targets.length === BOARD_TARGETS && distinct(b.board.targets) &&
    b.board.targets.every((i) => i >= 0 && i < 16) &&
    b.vault.sequence.length === 3 && oneOf(b.vault.options, b.vault.answer) && !b.vault.sequence.includes(b.vault.options[b.vault.answer]) &&
    b.route.nodes.length === 8 && distinct(b.route.nodes.map((n) => n.label)) && b.route.targets.length === ROUTE_STEPS &&
    b.route.targets.every((t, i) => b.route.nodes.find((n) => n.step === i)?.label === t) &&
    b.seal.length === SEAL_QUESTIONS && b.seal.every((q) => q.choices.length === 4 && oneOf(q.choices, q.answer));
  if (!ok) throw new Error(`beach broke its own rules: ${JSON.stringify(b)}`);
  return b;
}

export interface BeachRun {
  seed: number;
  difficulty: Difficulty;
  /** 2: the grade's cove (`grade`); left out on runs saved before, the Kotlin threes. */
  v?: 2;
  grade?: number;
  /** 0–4, the stage in `STAGES`; 5 when the run is over. */
  stage: number;
  /** Shells: groups finished, and shells in the next one. */
  groups: number;
  partial: number;
  /** Board: the stones chosen (their places). */
  picked: number[];
  /**
   * Board: the chosen stones the last check found wrong; vault: the code just tried (its place); route: the stone just
   * tapped that is not the next.
   */
  marked: number[];
  /** Route: steps taken; seal: the question. */
  step: number;
  /** The current step's hint is open. */
  hint: boolean;
  /** The stage's last answer was right; the page moves on after a moment. */
  solved: boolean;
  /** Per stage: moves, wrong ones, hints shown (Kotlin's `SayiAviRunCounters`). */
  attempts: number[];
  errors: number[];
  hints: number[];
  completed: boolean;
  /**
   * A difficulty's endless round, open once its round has a star (lib/hunt/classic-board.ts): after the seal the cove
   * starts again with new shells, stones, code, route and seal, lap after lap. A wrong move costs a life and the last
   * one ends it; the record is the most right moves. The per-stage counts add up over the laps.
   */
  endless?: boolean;
  /** Lives left in an endless round (lib/board.ts ENDLESS_LIVES). */
  lives?: number;
  /** Endless: laps of the five stages finished; with the seed it sets the current lap's puzzles. */
  lap?: number;
  /**
   * The stage a round plays, 0-4 (Selim, 7 December 2026: a round is one stage, as in Orman Keşfi): a round is that
   * one stage, over when the stage is. An endless run has none, it goes through all five.
   */
  part?: number;
}

let last: { key: string; beach: Beach } | null = null;
/** The run's five stages: one set per run, or in the endless round a new set every lap (the last one is kept). */
export function beachOf(run: BeachRun): Beach {
  const seed = run.endless ? mixSeed(run.seed, 0xbeac, run.lap ?? 0) : run.seed;
  const key = `${seed}|${run.difficulty}|${run.v === 2 ? gameGrade(run.grade) : 0}`;
  if (last?.key !== key) last = { key, beach: run.v === 2 ? generateFor(seed, run.difficulty, gameGrade(run.grade)) : generate(seed, run.difficulty) };
  return last.beach;
}

function fresh(seed: number, difficulty: Difficulty, stage: number, profileGrade?: number | null): BeachRun {
  return {
    seed,
    difficulty,
    ...(profileGrade !== undefined ? { v: 2 as const, grade: gameGrade(profileGrade) } : {}),
    stage,
    groups: 0,
    partial: 0,
    picked: [],
    marked: [],
    step: 0,
    hint: false,
    solved: false,
    attempts: [0, 0, 0, 0, 0],
    errors: [0, 0, 0, 0, 0],
    hints: [0, 0, 0, 0, 0],
    completed: false,
  };
}

/** A round: one stage of the cove, for the profile's grade (left out: the Kotlin threes, as runs saved before v2). */
export function begin(seed: number, difficulty: Difficulty, part: number, profileGrade?: number | null): BeachRun {
  const stage = Math.min(STAGES.length - 1, Math.max(0, Math.floor(part)));
  return { ...fresh(seed, difficulty, stage, profileGrade), part: stage };
}

export function beginEndless(seed: number, difficulty: Difficulty, profileGrade?: number | null): BeachRun {
  return { ...fresh(seed, difficulty, 0, profileGrade), endless: true, lives: ENDLESS_LIVES, lap: 0 };
}

export const stageOf = (run: BeachRun): Stage | null => (run.completed ? null : STAGES[run.stage]);

const bump = (list: number[], at: number, by = 1) => list.map((n, i) => (i === at ? n + by : n));
/** A move counted, right or wrong; a wrong one on the board, the vault or the route also shows its hint (Kotlin). */
const counted = (run: BeachRun, right: boolean, autoHint = false): BeachRun => ({
  ...run,
  attempts: bump(run.attempts, run.stage),
  errors: right ? run.errors : bump(run.errors, run.stage),
  hints: !right && autoHint ? bump(run.hints, run.stage) : run.hints,
  // The endless round: a wrong move costs a life, the last one ends it.
  ...(run.endless && !right ? { lives: (run.lives ?? ENDLESS_LIVES) - 1, completed: (run.lives ?? ENDLESS_LIVES) === 1 } : {}),
});

/** Shells: one more shell in the open group; the last one it holds closes it. */
export function addShell(run: BeachRun): BeachRun {
  if (stageOf(run) !== "shells") return run;
  const { groups, size } = beachOf(run).shells;
  if (run.groups >= groups) return run;
  return run.partial === size - 1 ? { ...run, groups: run.groups + 1, partial: 0 } : { ...run, partial: run.partial + 1 };
}

/** Shells: once one group is made shell by shell, the next ones can be filled at once (equal groups). */
export const canFillGroup = (run: BeachRun) => stageOf(run) === "shells" && run.groups >= 1 && run.groups < beachOf(run).shells.groups;
export function fillGroup(run: BeachRun): BeachRun {
  return canFillGroup(run) ? { ...run, groups: run.groups + 1, partial: 0 } : run;
}

/** Shells: the last shell back. */
export function removeShell(run: BeachRun): BeachRun {
  if (stageOf(run) !== "shells") return run;
  const { groups, size } = beachOf(run).shells;
  if (run.groups >= groups) return run;
  if (run.partial > 0) return { ...run, partial: run.partial - 1 };
  if (run.groups > 0) return { ...run, groups: run.groups - 1, partial: size - 1 };
  return run;
}

export const shellsReady = (run: BeachRun) => run.groups >= beachOf(run).shells.groups;

const inRange = (index: number, length: number) => Number.isInteger(index) && index >= 0 && index < length;

/** Shells, once every group is made: the count (the choice at `index`). */
export function countShells(run: BeachRun, index: number): BeachRun {
  if (stageOf(run) !== "shells" || run.solved || !shellsReady(run)) return run;
  const { answer, choices } = beachOf(run).shells;
  if (!inRange(index, choices.length)) return run;
  const after = counted(run, index === answer);
  return index === answer ? { ...after, solved: true } : after;
}

/** Board: the stone at `value` (its place) chosen or put back; a sixth is not taken (the page says so). */
export function toggleStone(run: BeachRun, value: number): BeachRun {
  if (stageOf(run) !== "board" || run.solved) return run;
  if (!inRange(value, beachOf(run).board.stones.length)) return run;
  const marked = run.marked.filter((n) => n !== value);
  if (run.picked.includes(value)) return { ...run, marked, picked: run.picked.filter((n) => n !== value) };
  if (run.picked.length >= BOARD_TARGETS) return run;
  return { ...run, marked, picked: [...run.picked, value] };
}

/** Board: the five chosen stones checked; the wrong ones are marked and stay chosen until tapped. */
export function checkBoard(run: BeachRun): BeachRun {
  if (stageOf(run) !== "board" || run.solved || run.picked.length !== BOARD_TARGETS) return run;
  const { targets } = beachOf(run).board;
  const wrong = run.picked.filter((n) => !targets.includes(n));
  const after = counted(run, wrong.length === 0, true);
  return wrong.length === 0 ? { ...after, marked: [], solved: true } : { ...after, marked: wrong, hint: true };
}

/** Vault: the code at `option` (its place) tried. */
export function tryCode(run: BeachRun, option: number): BeachRun {
  if (stageOf(run) !== "vault" || run.solved) return run;
  const { answer, options } = beachOf(run).vault;
  if (!inRange(option, options.length)) return run;
  const after = counted(run, option === answer, true);
  return option === answer ? { ...after, marked: [], solved: true } : { ...after, marked: [option], hint: true };
}

/** Route: a stone stepped on; the next one follows the rule from the last. */
export function stepOn(run: BeachRun, id: number): BeachRun {
  if (stageOf(run) !== "route" || run.solved) return run;
  const { nodes, targets } = beachOf(run).route;
  const node = nodes.find((n) => n.id === id);
  if (!node || (node.step >= 0 && node.step < run.step)) return run;
  const right = node.step === run.step && node.label === targets[run.step];
  const after = counted(run, right, true);
  if (!right) return { ...after, marked: [id] };
  const step = run.step + 1;
  return { ...after, marked: [], step, solved: step === ROUTE_STEPS };
}

/** Route: the last step taken back (not counted). */
export function stepBack(run: BeachRun): BeachRun {
  if (stageOf(run) !== "route" || run.solved || run.step === 0) return run;
  return { ...run, step: run.step - 1, marked: [] };
}

/** Seal: the answer at `choice` (its place) to the current question. */
export function answerSeal(run: BeachRun, choice: number): BeachRun {
  if (stageOf(run) !== "seal" || run.solved) return run;
  const q = beachOf(run).seal[run.step];
  if (!inRange(choice, q.choices.length)) return run;
  const after = counted(run, choice === q.answer);
  return choice === q.answer ? { ...after, solved: true } : after;
}

/** The hint, where the stage has one to ask for (shells once grouped, the board, the seal), once a step. */
export function showHint(run: BeachRun): BeachRun {
  const stage = stageOf(run);
  if (run.hint || run.solved || !(stage === "board" || stage === "seal" || (stage === "shells" && shellsReady(run)))) return run;
  return { ...run, hint: true, hints: bump(run.hints, run.stage) };
}

/**
 * On from a solved step: the next seal question, else the stage is done. A round is over (it was that stage); an
 * endless run goes on to the next stage, and after the seal into a new cove.
 */
export function advance(run: BeachRun): BeachRun {
  if (!run.solved || run.completed) return run;
  if (stageOf(run) === "seal" && run.step < SEAL_QUESTIONS - 1) return { ...run, step: run.step + 1, hint: false, solved: false };
  const cleared = { picked: [], marked: [], step: 0, hint: false, solved: false };
  if (!run.endless) return { ...run, ...cleared, stage: STAGES.length, completed: true };
  const stage = run.stage + 1;
  if (stage === STAGES.length) return { ...run, ...cleared, lap: (run.lap ?? 0) + 1, stage: 0, groups: 0, partial: 0 };
  return { ...run, ...cleared, stage };
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
/** Stages done without a wrong move or a hint. */
export const cleanStages = (run: BeachRun) => STAGES.filter((_, i) => run.errors[i] === 0 && run.hints[i] === 0).length;

/** A wrong move on the board, the vault or the route opens its hint itself (Kotlin): part of that move, not a slip more. */
const AUTO_HINT = [false, true, true, true, false] as const;

/** A round's wrong moves and the hints asked for, all in its one stage. */
export const slips = (run: BeachRun) =>
  STAGES.reduce((n, _, i) => n + run.errors[i] + (AUTO_HINT[i] ? Math.max(0, run.hints[i] - run.errors[i]) : run.hints[i]), 0);

/** The most slips that still give two stars: the one-answer stages 2, the route's four steps and the seal's three 3. */
const TWO_STARS = [2, 2, 2, 3, 3] as const;

/**
 * Stars by the stage's slips (Kotlin gave one star, once): none or one 3, then two up to what fits the stage's length,
 * else 1. One slip still gets three, as one of five stages with a slip did when a round was the whole cove.
 */
export function stars(run: BeachRun): number {
  if (!run.completed || run.endless) return 0;
  const n = slips(run);
  return n <= 1 ? 3 : n <= TWO_STARS[run.part ?? 0] ? 2 : 1;
}

/** Kotlin's "doğru hamle oranı": right moves out of all, out of 100. */
/** Right moves in all: the endless round's count and record. */
export const rightMoves = (run: BeachRun) => sum(run.attempts) - sum(run.errors);

export function score(run: BeachRun): number {
  if (run.endless) return rightMoves(run);
  const attempts = sum(run.attempts);
  return attempts === 0 ? 0 : Math.floor(((attempts - sum(run.errors)) * 100) / attempts);
}
export const totalErrors = (run: BeachRun) => sum(run.errors);
export const totalHints = (run: BeachRun) => sum(run.hints);

/** What to practise next (Kotlin's `practiceRecommendation`), a locale key. */
export function advice(run: BeachRun): string {
  const [group, board, vault, , seal] = run.errors;
  // A grade's cove speaks of its own rules, the Kotlin one of threes.
  const at = run.v === 2 ? "beach.g.advice" : "beach.advice";
  if (totalErrors(run) === 0 && totalHints(run) === 0) return `${at}.newPattern`;
  if (group > 0 || seal > 0) return `${at}.groups`;
  if (board > 0) return `${at}.board`;
  if (vault > 0) return `${at}.vault`;
  return `${at}.route`;
}

const counts = (v: unknown) => Array.isArray(v) && v.length === STAGES.length && v.every((n) => Number.isInteger(n) && n >= 0);

export function isValid(value: unknown): value is BeachRun {
  if (!value || typeof value !== "object") return false;
  const r = value as BeachRun;
  if (
    !(typeof r.seed === "number" && r.seed > 0) ||
    !DIFFICULTIES.includes(r.difficulty) ||
    !(Number.isInteger(r.stage) && r.stage >= 0 && r.stage <= STAGES.length) ||
    !(r.v === undefined ? r.grade === undefined : r.v === 2 && Number.isInteger(r.grade) && r.grade! >= 1 && r.grade! <= 8) ||
    (r.endless === true
      ? !(Number.isInteger(r.lives) && r.lives! >= 0 && r.lives! <= ENDLESS_LIVES && r.completed === (r.lives === 0)) ||
        !(Number.isInteger(r.lap) && r.lap! >= 0) ||
        r.stage >= STAGES.length
      : r.endless !== undefined ||
        !(Number.isInteger(r.part) && r.part! >= 0 && r.part! < STAGES.length) ||
        // A round is at its stage, or over.
        !(r.completed ? r.stage === STAGES.length : r.stage === r.part)) ||
    (r.endless === true && r.part !== undefined) ||
    !counts(r.attempts) || !counts(r.errors) || !counts(r.hints) ||
    r.errors.some((e, i) => e > r.attempts[i]) ||
    !Array.isArray(r.picked) || !Array.isArray(r.marked) ||
    typeof r.hint !== "boolean" || typeof r.solved !== "boolean"
  )
    return false;
  if (r.completed) return !r.solved;
  const b = beachOf(r);
  if (!(r.groups >= 0 && r.groups <= b.shells.groups && r.partial >= 0 && r.partial < b.shells.size)) return false;
  // Stones are kept by place since v2 (before, by value): a Kotlin run caught with stones chosen is let go.
  if (r.picked.length > BOARD_TARGETS || !r.picked.every((n) => inRange(n, 16)) || (r.v === undefined && r.picked.length > 0)) return false;
  const stage = STAGES[r.stage];
  const maxStep = stage === "route" ? ROUTE_STEPS : stage === "seal" ? SEAL_QUESTIONS - 1 : 0;
  return Number.isInteger(r.step) && r.step >= 0 && r.step <= maxStep;
}

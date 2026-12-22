import { ENDLESS_LIVES } from "../board";
import { createRandom, mixSeed, type Random } from "../random";
import type { Operation } from "../space/engine";
import { MIN_GRADE, problem, wrongAnswers, type Problem } from "./curriculum";

/**
 * Dört İşlem: the four operation games and the mixed adventure, ported from the Kotlin app
 * (`GradeAwareOperationPolicy`, `OperationPracticeState`, `MixedOperationEngine`, the four `*GameActivity`s).
 *
 * The grade sets what kind of numbers come and which operations open (multiplication and division from grade 2); the
 * level steps through that grade's work (curriculum.ts). The level never opens an operation. Every run is seeded, so a saved
 * run replays the same questions.
 */
export const LEVELS = [0, 1, 2, 3, 4] as const;
export type Level = (typeof LEVELS)[number];
export type Mode = Operation | "mixed";
export const OPERATIONS: readonly Operation[] = ["add", "subtract", "multiply", "divide"];
export const MODES: readonly Mode[] = [...OPERATIONS, "mixed"];

/** Questions per level in a single-operation game (Kotlin: initializeGameWithDifficulty). */
const QUESTIONS_BY_LEVEL = [10, 10, 12, 15, 15];
export const MIXED_ROUNDS = 12;
/**
 * Seconds per question from grade 3 on (grades 1-2 play without a clock). More for the harder levels, whose questions
 * take a written working: a 3rd grader's two carries, an 8th grader's 47,3 × (−2,08).
 */
const SECONDS_BY_GRADE: Record<number, readonly number[]> = { 3: [25, 25, 30, 30, 35] };
const SECONDS_AFTER = [25, 30, 35, 40, 45] as const;
export function secondsFor(grade: number, level: number): number {
  const l = Math.min(4, Math.max(0, level));
  return (SECONDS_BY_GRADE[clampGrade(grade)] ?? SECONDS_AFTER)[l];
}
/** `picked` when the time ran out: never an answer (answers go below zero from grade 7). */
export const TIMEOUT = Number.MIN_SAFE_INTEGER;
export const MIXED_PHASES = 3;

export function allowed(grade: number, op: Operation): boolean {
  return clampGrade(grade) >= MIN_GRADE[op];
}

export function modeAllowed(grade: number, mode: Mode): boolean {
  return mode === "mixed" || allowed(grade, mode);
}

export const clampGrade = (grade: number | null | undefined) => Math.min(8, Math.max(1, Math.round(grade ?? 1)));

export function timed(run: Pick<OpsRun, "grade">): boolean {
  return run.grade > 2;
}

export interface Question extends Problem {
  choices: number[];
}

/**
 * A question for the grade, operation and level: lib/operations/curriculum.ts, a recipe per grade × level after the
 * MEB programme (a 3rd grader's Orta division is 7 × 8's table, a 6th grader's is 437,5 ÷ 100).
 */
export function generate(grade: number, op: Operation, level: number, r: Random): Problem {
  return problem(clampGrade(grade), op, level, r);
}

/** Swapped addends or factors count as the same question. */
export function questionKey(q: Pick<Question, "op" | "a" | "b" | "quotient">): string {
  const swap = q.op === "add" || q.op === "multiply";
  return `${q.op}${q.quotient === undefined ? "" : "%"}:${swap ? Math.min(q.a, q.b) : q.a}:${swap ? Math.max(q.a, q.b) : q.b}`;
}

/** The answer and three wrong ones a child could really get (curriculum.ts `wrongAnswers`), shuffled. */
export function options(q: Problem, r: Random): number[] {
  return r.shuffle([q.answer, ...wrongAnswers(q, r)]);
}

export interface OpsRun {
  seed: number;
  mode: Mode;
  level: Level;
  grade: number;
  total: number;
  /** Questions answered so far. */
  index: number;
  question: Question | null;
  /** The pick for the current question: null before it, `TIMEOUT` when the time ran out (-1 in runs saved before 2.0.9). */
  picked: number | null;
  asked: string[];
  correct: number;
  wrong: number;
  streak: number;
  bestStreak: number;
  points: number;
  /** Two misses in a row step practice down a level; two right answers there bring it back (single operations). */
  missedInRow: number;
  supported: boolean;
  rightInSupport: number;
  /** Mixed: how often each operation came, and which ones need another look. */
  exposure: Record<Operation, number>;
  review: Record<Operation, number>;
  previous: Operation | null;
  completed: boolean;
  /**
   * A level's endless round, open once every mode the child's grade allows is finished at that level
   * (lib/operations/board.ts): the mixed adventure's choice of operations, with no last question. A wrong answer (or
   * the time running out) costs a life; the last one ends it once its answer has been seen. `total` is not used.
   */
  endless?: boolean;
  /** Lives left in an endless round (lib/board.ts ENDLESS_LIVES). */
  lives?: number;
}

/** The questions an endless round remembers so as not to ask them again soon (the list would grow forever). */
const ENDLESS_MEMORY = 40;

const zero = (): Record<Operation, number> => ({ add: 0, subtract: 0, multiply: 0, divide: 0 });

export function begin(seed: number, mode: Mode, level: Level, grade: number): OpsRun {
  const run: OpsRun = {
    seed,
    mode,
    level,
    grade: clampGrade(grade),
    total: mode === "mixed" ? MIXED_ROUNDS : QUESTIONS_BY_LEVEL[level],
    index: 0,
    question: null,
    picked: null,
    asked: [],
    correct: 0,
    wrong: 0,
    streak: 0,
    bestStreak: 0,
    points: 0,
    missedInRow: 0,
    supported: false,
    rightInSupport: 0,
    exposure: zero(),
    review: zero(),
    previous: null,
    completed: false,
  };
  return withQuestion(run);
}

export function beginEndless(seed: number, level: Level, grade: number): OpsRun {
  return { ...begin(seed, "mixed", level, grade), endless: true, lives: ENDLESS_LIVES };
}

/** The level questions are drawn at now: one lower while the child is being supported. */
export function effectiveLevel(run: OpsRun): number {
  return run.supported && run.level > 0 ? run.level - 1 : run.level;
}

function nextOperation(run: OpsRun, r: Random): Operation {
  if (run.mode !== "mixed") return run.mode;
  const kinds = OPERATIONS.filter((op) => allowed(run.grade, op));
  const priority = (op: Operation) =>
    run.exposure[op] * 4 - run.review[op] * 2 + (run.previous === op && kinds.length > 1 ? 2 : 0);
  const lowest = Math.min(...kinds.map(priority));
  const candidates = kinds.filter((op) => priority(op) === lowest);
  return candidates[r.int(0, candidates.length)];
}

function withQuestion(run: OpsRun): OpsRun {
  const r = createRandom(mixSeed(run.seed, 0x51a7e, run.index + 1));
  const op = nextOperation(run, r);
  const level = effectiveLevel(run);
  const seen = new Set(run.asked);
  let q = generate(run.grade, op, level, r);
  for (let tries = 0; tries < 100 && seen.has(questionKey(q)); tries++) q = generate(run.grade, op, level, r);
  const question = { ...q, choices: options(q, r) };
  return {
    ...run,
    question,
    picked: null,
    asked: [...run.asked, questionKey(question)].slice(run.endless ? -ENDLESS_MEMORY : 0),
    exposure: run.mode === "mixed" ? { ...run.exposure, [op]: run.exposure[op] + 1 } : run.exposure,
    previous: op,
  };
}

/** A tap on a choice, or `null` when the time ran out. */
export function pick(run: OpsRun, value: number | null): OpsRun {
  if (run.completed || !run.question || run.picked !== null) return run;
  if (value !== null && !run.question.choices.includes(value)) return run;
  const right = value === run.question.answer;
  const op = run.question.op;
  const streak = right ? run.streak + 1 : 0;
  let { missedInRow, supported, rightInSupport } = run;
  if (right) {
    missedInRow = 0;
    if (supported && ++rightInSupport >= 2) {
      supported = false;
      rightInSupport = 0;
    }
  } else {
    rightInSupport = 0;
    if (++missedInRow >= 2) {
      supported = true;
      missedInRow = 0;
    }
  }
  const gained = !right ? 0 : run.mode === "mixed" ? 10 + Math.min(streak, 5) * 2 : 10 * (run.level + 1);
  return {
    ...run,
    picked: value ?? TIMEOUT,
    correct: run.correct + (right ? 1 : 0),
    wrong: run.wrong + (right ? 0 : 1),
    streak,
    bestStreak: Math.max(run.bestStreak, streak),
    points: run.points + gained,
    missedInRow: run.mode === "mixed" ? 0 : missedInRow,
    supported: run.mode === "mixed" ? false : supported,
    rightInSupport: run.mode === "mixed" ? 0 : rightInSupport,
    review: run.mode === "mixed" ? { ...run.review, [op]: right ? Math.max(0, run.review[op] - 1) : Math.min(3, run.review[op] + 1) } : run.review,
    ...(run.endless && !right ? { lives: (run.lives ?? ENDLESS_LIVES) - 1 } : {}),
  };
}

/** The time ran out on the current question. */
export function timedOut(run: OpsRun): boolean {
  return run.picked === TIMEOUT || (run.picked === -1 && !run.question?.choices.includes(-1));
}

export function answeredRight(run: OpsRun): boolean {
  return run.picked !== null && run.picked === run.question?.answer;
}

/** After the answer has been seen: the next question, or the end. */
export function next(run: OpsRun): OpsRun {
  if (run.picked === null || run.completed) return run;
  const index = run.index + 1;
  if (run.endless ? run.lives === 0 : index >= run.total) return { ...run, index, question: null, picked: null, completed: true };
  return withQuestion({ ...run, index });
}

/** Mixed adventure phases: Keşif, Yıldız Yolu, Ustalık, four rounds each. */
export function phase(run: OpsRun): number {
  return Math.min(MIXED_PHASES - 1, Math.floor(run.index / 4));
}

/** As the Kotlin app: 90 % right is three stars, 70 % two, 50 % one. */
export function stars(run: OpsRun): number {
  if (!run.completed || run.endless) return 0;
  const percent = (run.correct / run.total) * 100;
  return percent >= 90 ? 3 : percent >= 70 ? 2 : percent >= 50 ? 1 : 0;
}

/** The endless round's score is its right answers: the record. */
export function score(run: OpsRun): number {
  if (run.endless) return run.correct;
  return run.points;
}

export function isValid(value: unknown): value is OpsRun {
  if (!value || typeof value !== "object") return false;
  const r = value as OpsRun;
  return (
    typeof r.seed === "number" &&
    MODES.includes(r.mode) &&
    LEVELS.includes(r.level) &&
    typeof r.grade === "number" &&
    typeof r.total === "number" &&
    r.index >= 0 &&
    (r.endless === true
      ? r.mode === "mixed" && Number.isInteger(r.lives) && r.lives! >= 0 && r.lives! <= ENDLESS_LIVES && (!r.completed || r.lives === 0)
      : r.endless === undefined && r.index <= r.total && r.completed === (r.index === r.total)) &&
    (r.completed ? r.question === null : !!r.question && Array.isArray(r.question.choices)) &&
    Array.isArray(r.asked) &&
    !!r.exposure &&
    !!r.review
  );
}

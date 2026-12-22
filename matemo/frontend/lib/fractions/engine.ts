import { ENDLESS_LIVES, lapSeed, outOfLives } from "../endless";
import { createRandom, mixSeed, type Random } from "../random";
import { F, seen, sound, task as contentTask, type Task } from "./content";

export type { Amount, Task } from "./content";

/**
 * Kesir Kristalleri: short hands-on tasks of four kinds: light a crystal's parts, build a bridge from unit fractions,
 * weigh two fractions, find the same amount another way (an equivalent fraction, a percentage from grade 5, a sum of
 * like fractions from grade 6). Ported from the Kotlin app's `FractionCrystalEngine` and `FractionCrystalStore`; exact
 * arithmetic, no floating-point equality. No clock.
 *
 * A round is one kind's five tasks (Selim, 8 December 2026: "diğerlerinde yaptığımız gibi 4'e bölsek"; the Kotlin app's
 * round was twelve, the four kinds in turn); the endless round goes through the four kinds, five each, again and again.
 *
 * Since 8 December 2026 the tasks follow the grade, kind and difficulty after the MEB programme (content.ts): words in
 * 2nd grade, improper and mixed fractions over several crystals from 4th, decimals and percents, operations, rational
 * numbers, powers and roots. A run saved before then (no `v`) keeps the Kotlin app's tasks, shown through `fromClassic`.
 */
export const MODES = ["fill", "bridge", "compare", "portal"] as const;
export type Mode = (typeof MODES)[number];
export const TASKS_PER_MODE = 5;
/** One lap of the endless round: every kind's five. */
export const TASKS = MODES.length * TASKS_PER_MODE;
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export type Side = "left" | "equal" | "right";
export const SIDES: readonly Side[] = ["left", "equal", "right"];

export interface Fraction {
  n: number;
  d: number;
}

const gcd = (a: number, b: number): number => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) [x, y] = [y, x % y];
  return Math.max(1, x);
};
export const fr = (n: number, d: number): Fraction => ({ n, d });
export const canonical = (f: Fraction): Fraction => {
  const g = gcd(f.n, f.d);
  return fr(f.n / g, f.d / g);
};
export const compare = (a: Fraction, b: Fraction) => Math.sign(a.n * b.d - b.n * a.d);
export const plus = (a: Fraction, b: Fraction) => canonical(fr(a.n * b.d + b.n * a.d, a.d * b.d));
export const format = (f: Fraction) => `${f.n}/${f.d}`;

/** A task as the Kotlin app made them (a run saved before 8 December 2026). */
interface ClassicTask {
  mode: Mode;
  target: Fraction;
  rival: Fraction;
  portal: "equivalent" | "percent" | "sum" | null;
  other: Fraction | null;
  choices: string[];
  answer: string;
}

export function denominators(grade: number, difficulty: number): number[] {
  if (grade <= 3) return difficulty === 0 ? [2, 4] : [2, 4, 8];
  if (grade === 4) return difficulty === 0 ? [2, 3, 4] : [2, 3, 4, 5, 6, 8];
  if (grade === 5) return difficulty === 0 ? [2, 4, 5, 10] : [2, 4, 5, 10, 20];
  return difficulty === 0 ? [2, 3, 4, 5, 10] : [2, 3, 4, 5, 6, 8, 10, 20];
}

const pick = <T>(items: readonly T[], r: Random) => items[r.int(0, items.length)];
const unique = (items: string[]) => [...new Set(items)];

function makeTask(mode: Mode, target: Fraction, rival: Fraction, grade: number, r: Random, sum: boolean): ClassicTask {
  const base = { mode, target, rival, portal: null, other: null, choices: [] as string[], answer: format(target) };
  if (mode === "fill" || mode === "bridge") return base;
  if (mode === "compare") {
    const c = compare(target, rival);
    return { ...base, choices: [...SIDES], answer: c > 0 ? "left" : c < 0 ? "right" : "equal" };
  }
  if (sum) {
    const other = fr(r.int(1, target.d - target.n + 1), target.d);
    const sum = plus(target, other);
    const answer = format(sum);
    const s = target.n + other.n;
    const wrong = unique(
      [fr(s, target.d * 2), fr(s - 1, target.d), fr(s + 1, target.d), fr(target.n, target.d + other.n)].map((f) => format(canonical(f))),
    ).filter((w) => w !== answer);
    return { ...base, portal: "sum", other, answer, choices: r.shuffle([...r.shuffle(wrong).slice(0, 3), answer]) };
  }
  if (grade >= 5 && [2, 4, 5, 10, 20].includes(target.d)) {
    const p = Math.floor((target.n * 100) / target.d);
    const answer = `%${p}`;
    let choices = r.shuffle(
      unique([...[p, Math.min(100, p + 10), Math.max(0, p - 10), 100 - p, 0, 100].filter((v, i, a) => a.indexOf(v) === i).slice(0, 5).map((v) => `%${v}`), answer]),
    ).slice(0, 4);
    if (!choices.includes(answer)) choices = r.shuffle([...choices.slice(0, 3), answer]);
    return { ...base, portal: "percent", answer, choices };
  }
  const answer = format(fr(target.n * 2, target.d * 2));
  const choices = r.shuffle(unique([answer, format(fr(target.n, target.d + 1)), format(fr(Math.min(target.n + 1, target.d), target.d)), format(fr(target.n, target.d * 2))]));
  return { ...base, portal: "equivalent", answer, choices };
}

/** What the child sees of a task: the fraction asked (the rival too when two are weighed). */
const shown = (mode: Mode, target: Fraction, rival: Fraction) => (mode === "compare" ? `${format(target)}:${format(rival)}` : format(target));

/**
 * A run saved before 8 December 2026: one kind's five tasks as the Kotlin app made them, the same for the same seed. A
 * portal's second task is a sum from grade 6, as the Kotlin app's eighth task (its second portal) was.
 */
export function classicGenerate(seed: number, grade: number, difficulty: number, mode: Mode): ClassicTask[] {
  const r = createRandom(seed + MODES.indexOf(mode) * 7919);
  const allowed = denominators(grade, difficulty);
  const seen = new Set<string>();
  let last = "";
  return Array.from({ length: TASKS_PER_MODE }, (_, index) => {
    let target = fr(1, 2);
    let rival = fr(1, 2);
    for (let tries = 0; tries < 160; tries++) {
      const d = pick(allowed, r);
      target = fr(r.int(1, d), d);
      const rd = grade >= 4 ? pick(allowed, r) : d;
      rival = fr(r.int(1, rd), rd);
      const key = shown(mode, target, rival);
      if (tries < 100 ? seen.has(key) : key === last) continue;
      break;
    }
    last = shown(mode, target, rival);
    seen.add(last);
    return makeTask(mode, target, rival, grade, r, mode === "portal" && grade >= 6 && index === 1);
  });
}

/** An old task in today's shape: one crystal or bar of `d` parts, `n` of them; bars under a comparison. */
function fromClassic(c: ClassicTask): Task {
  const label = format(c.target);
  const value = F(c.target.n, c.target.d);
  const plain = { vars: {}, wholes: 1, rival: null, bars: true, show: null, solution: "", choices: c.choices, answer: c.answer };
  const piece = `1/${c.target.d}`;
  const at = { target: { label, value }, parts: c.target.d, need: c.target.n, piece };
  if (c.mode === "fill") return { ...plain, ...at, mode: "fill", ask: "fill", vars: { x: label }, way: "unit" };
  if (c.mode === "bridge") return { ...plain, ...at, mode: "bridge", ask: "bridge", vars: { x: label, piece }, way: "unit" };
  if (c.mode === "compare") return { ...plain, ...at, mode: "compare", ask: "compare", rival: { label: format(c.rival), value: F(c.rival.n, c.rival.d) }, way: "unlike" };
  if (c.portal === "sum") {
    const e = `${label} + ${format(c.other!)}`;
    return { ...plain, ...at, mode: "portal", ask: "calc", vars: { e }, way: "likeAdd", solution: `${e} = ${c.answer}` };
  }
  if (c.portal === "percent") return { ...plain, ...at, mode: "portal", ask: "percent", vars: { x: label }, way: "percent", solution: `${label} = ${c.answer}` };
  return { ...plain, ...at, mode: "portal", ask: "same", vars: { x: label }, way: "equivalent", solution: `${label} = ${c.answer}` };
}

/**
 * One kind's five tasks for a grade and difficulty (content.ts), the same for the same seed. None shows the same as
 * another while the kind has enough (2nd grade's words have a handful); then only the one before it is avoided.
 */
export function generate(seed: number, grade: number, difficulty: number, mode: Mode): Task[] {
  const r = createRandom(mixSeed(seed, MODES.indexOf(mode) + 1, grade, difficulty + 1, 2));
  const shown = new Set<string>();
  let last = "";
  return Array.from({ length: TASKS_PER_MODE }, () => {
    let t = contentTask(grade, mode, difficulty, r);
    for (let tries = 0; tries < 120; tries++) {
      const key = seen(t);
      if (sound(t) && (tries < 80 ? !shown.has(key) : key !== last)) break;
      t = contentTask(grade, mode, difficulty, r);
    }
    last = seen(t);
    shown.add(last);
    return t;
  });
}

export interface FractionRun {
  /** 2: the tasks follow the grade (content.ts); absent in a run saved before, which keeps the Kotlin app's. */
  v?: 2;
  seed: number;
  grade: number;
  difficulty: Difficulty;
  index: number;
  /** Fill: the lit parts, one bit each. */
  lit: number;
  /** Bridge: the unit pieces laid. */
  built: number;
  /** Compare and portal: the last choice, kept on screen when wrong. */
  chosen: string | null;
  solved: boolean;
  attempts: number;
  errors: number;
  hints: number;
  clean: number;
  hadError: boolean;
  usedHint: boolean;
  completed: boolean;
  /** The kind a round plays, 0-3 (`MODES`); an endless run has none, it goes through all four. */
  place?: number;
  /**
   * The difficulty's endless round (lib/board.ts): the four kinds' tasks again and again, each lap on a seed of its own;
   * `index` keeps counting (it is the right answers). Every wrong check or choice costs a life, hints cost nothing; the
   * third ends it.
   */
  endless?: boolean;
}

function fresh(seed: number, grade: number, difficulty: Difficulty): FractionRun {
  return {
    v: 2,
    seed,
    grade: Math.min(8, Math.max(1, grade)),
    difficulty,
    index: 0,
    lit: 0,
    built: 0,
    chosen: null,
    solved: false,
    attempts: 0,
    errors: 0,
    hints: 0,
    clean: 0,
    hadError: false,
    usedHint: false,
    completed: false,
  };
}

/** A round: one kind's five tasks. */
export function begin(seed: number, grade: number, difficulty: Difficulty, place: number): FractionRun {
  return { ...fresh(seed, grade, difficulty), place: Math.min(MODES.length - 1, Math.max(0, Math.floor(place))) };
}

export function beginEndless(seed: number, grade: number, difficulty: Difficulty): FractionRun {
  return { ...fresh(seed, grade, difficulty), endless: true };
}

/** The kind of the task on screen: a round's own; an endless run's by where it is in its lap. */
export const placeOf = (run: FractionRun) => (run.endless ? Math.floor((run.index % TASKS) / TASKS_PER_MODE) : (run.place ?? 0));

/** A round's tasks, worked out once per round. */
const rounds = new Map<string, Task[]>();
function tasksOf(run: FractionRun, seed: number, mode: Mode): Task[] {
  const key = `${run.v ?? 1}.${seed}.${run.grade}.${run.difficulty}.${mode}`;
  let list = rounds.get(key);
  if (!list) {
    if (rounds.size > 16) rounds.clear();
    list = run.v === 2 ? generate(seed, run.grade, run.difficulty, mode) : classicGenerate(seed, run.grade, run.difficulty, mode).map(fromClassic);
    rounds.set(key, list);
  }
  return list;
}

export function currentTask(run: FractionRun): Task | null {
  if (run.completed) return null;
  if (!run.endless) return run.index < TASKS_PER_MODE ? tasksOf(run, run.seed, MODES[run.place ?? 0])[run.index] : null;
  const lap = Math.floor(run.index / TASKS);
  return tasksOf(run, lapSeed(run.seed, lap), MODES[placeOf(run)])[run.index % TASKS_PER_MODE];
}

/** Fill and bridge: every part on screen (the crystals or the bars, all wholes). */
export const allParts = (t: Task) => t.parts * t.wholes;

export const litCount = (mask: number) => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};

/** Fill: a tap on a part lights it or puts it out. */
export function toggle(run: FractionRun, part: number): FractionRun {
  const t = currentTask(run);
  if (!t || t.mode !== "fill" || run.solved || part < 0 || part >= allParts(t)) return run;
  return { ...run, lit: run.lit ^ (1 << part) };
}

/**
 * Bridge: one unit piece more or less. Up to the bars on screen: the Kotlin app stopped at the target, which gave the
 * answer away.
 */
export function build(run: FractionRun, delta: 1 | -1): FractionRun {
  const t = currentTask(run);
  if (!t || t.mode !== "bridge" || run.solved) return run;
  const built = Math.min(allParts(t), Math.max(0, run.built + delta));
  return built === run.built ? run : { ...run, built };
}

function judge(run: FractionRun, right: boolean, chosen: string | null): FractionRun {
  const errors = run.errors + (right ? 0 : 1);
  return {
    ...run,
    chosen,
    solved: right,
    attempts: run.attempts + 1,
    errors,
    hadError: run.hadError || !right,
    completed: run.endless === true && outOfLives(errors),
  };
}

/** Fill and bridge: check what was made. */
export function submit(run: FractionRun): FractionRun {
  const t = currentTask(run);
  if (!t || run.solved || (t.mode !== "fill" && t.mode !== "bridge")) return run;
  const made = t.mode === "fill" ? litCount(run.lit) : run.built;
  return judge(run, made === t.need, null);
}

/** Compare and portal: a choice is the answer. */
export function answer(run: FractionRun, choice: string): FractionRun {
  const t = currentTask(run);
  if (!t || run.solved || (t.mode !== "compare" && t.mode !== "portal") || !t.choices.includes(choice)) return run;
  return judge(run, choice === t.answer, choice);
}

export function hint(run: FractionRun): FractionRun {
  if (run.solved || run.usedHint || run.completed) return run;
  return { ...run, hints: run.hints + 1, usedHint: true };
}

export function advance(run: FractionRun): FractionRun {
  if (!run.solved || run.completed) return run;
  const index = run.index + 1;
  return {
    ...run,
    index,
    lit: 0,
    built: 0,
    chosen: null,
    solved: false,
    hadError: false,
    usedHint: false,
    clean: run.clean + (!run.hadError && !run.usedHint ? 1 : 0),
    completed: !run.endless && index === TASKS_PER_MODE,
  };
}

/**
 * Stars by the round's five tasks solved first time without a hint: one slip still gets three (the Kotlin app gave
 * three once, for the first finish).
 */
export function stars(run: FractionRun): number {
  if (!run.completed || run.endless) return 0;
  return run.clean >= 4 ? 3 : run.clean === 3 ? 2 : 1;
}

/** As the Kotlin app's statistics: clean answers out of 100. An endless run's: its right answers. */
export function score(run: FractionRun): number {
  if (run.endless) return run.index;
  return Math.round((run.clean * 100) / TASKS_PER_MODE);
}

export function isValid(value: unknown): value is FractionRun {
  if (!value || typeof value !== "object") return false;
  const r = value as FractionRun;
  if (
    !(typeof r.seed === "number" && r.seed > 0) ||
    !(r.v === undefined || r.v === 2) ||
    !(r.grade >= 1 && r.grade <= 8) ||
    !DIFFICULTIES.includes(r.difficulty) ||
    !(Number.isInteger(r.index) && r.index >= 0) ||
    !(r.endless === true
      ? r.errors <= ENDLESS_LIVES && r.completed === outOfLives(r.errors) && r.place === undefined
      : r.endless === undefined &&
        Number.isInteger(r.place) &&
        r.place! >= 0 &&
        r.place! < MODES.length &&
        r.index <= TASKS_PER_MODE &&
        r.completed === (r.index === TASKS_PER_MODE)) ||
    !(r.errors >= 0 && r.errors <= r.attempts) ||
    !(r.clean >= 0 && r.clean <= r.index)
  )
    return false;
  // An endless run ends on a wrong answer, with what was made still on screen.
  if (r.endless && r.completed) return !r.solved;
  if (r.completed) return !r.solved && r.lit === 0 && r.built === 0;
  const t = currentTask(r)!;
  if (t.mode === "fill") return r.built === 0 && r.lit >= 0 && r.lit >>> allParts(t) === 0;
  if (t.mode === "bridge") return r.lit === 0 && r.built >= 0 && r.built <= allParts(t);
  return r.lit === 0 && r.built === 0;
}

import { ENDLESS_LIVES, lapSeed, outOfLives } from "../endless";
import { createRandom, mixSeed, type Random } from "../random";
import { n$, TOPICS, type Ex, type Level, type Text, type Token, type Topic } from "./content";

/**
 * Sayı Avı: a world for each pair of grades, four chapters of six tasks, six kinds of task in a new order every
 * chapter. What the tasks ask is content.ts: each grade's four topics after the MEB programme, each level a real step. A round is one chapter (Selim, 7 December 2026: 24 tasks in one go were too many to finish); the endless
 * round goes through all four. The kinds: find the numbers that fit a rule, lay a bridge from the smallest value up, set a dial to a result, join
 * equal values, crack a code, open four portals in a row. Ported from the Kotlin app's Sayı Avı 3.1
 * (`NumberHuntRichContent`, content version 2, and `NumberHuntV3Store`); its classic regions are in `beach.ts`,
 * `temple.ts` and `../forest/` (Orman Keşfi). No clock.
 *
 * Texts are not built here: prompts, hints and explanations come out as keys with values (under `hunt.` in the
 * locale), the page writes them. Numbers and expressions ("7 × 4", "√49") are not words and stay as they are.
 * Ported from the Kotlin app's Sayı Avı 3.1 (the worlds, chapters, the six kinds of task); its content was rewritten.
 */
export const CHAPTERS = 4;
export const TASKS_PER_CHAPTER = 6;
export const TASKS = CHAPTERS * TASKS_PER_CHAPTER;
export const CHAPTER_LIST = [0, 1, 2, 3] as const;
export type Chapter = (typeof CHAPTER_LIST)[number];
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const MECHANICS = ["scan", "bridge", "dial", "pairs", "cipher", "trail"] as const;
export type Mechanic = (typeof MECHANICS)[number];
export const WORLDS = ["beach", "temple", "crystals", "universe"] as const;
export type World = (typeof WORLDS)[number];
export const SIGNS = ["positive", "negative", "zero", "unknown"] as const;

export type { Text, Token } from "./content";

export interface MatchPair {
  id: number;
  left: string;
  right: string;
}
export interface Checkpoint {
  prompt: Text;
  choices: string[];
  answer: string;
}

interface Base {
  chapter: number;
  prompt: Text;
  hint: Text;
  explanation: Text;
}
export type Task = Base &
  (
    /** `targets`: the indexes of the four stones that fit. */
    | { mechanic: "scan"; options: string[]; targets: number[] }
    | { mechanic: "bridge"; tokens: Token[] }
    | { mechanic: "dial"; target: number; initial: number; lower: number; upper: number }
    | { mechanic: "pairs"; pairs: MatchPair[] }
    /** `sign`: the choices are the keys of `SIGNS`, written by the page. */
    | { mechanic: "cipher"; choices: string[]; answer: string; sign: boolean }
    | { mechanic: "trail"; checkpoints: Checkpoint[] }
  );

/** Grades 1–2 on the island, 3–4 in the temple, 5–6 in the mines, 7–8 in space. */
export const worldOf = (grade: number): World => WORLDS[Math.floor((Math.min(8, Math.max(1, grade)) - 1) / 2)];

/** Every grade has chapters of its own (until 8 December 2026 grades 4 and 6 borrowed 3's and 5's). */
export const missionGroup = (grade: number) => Math.min(8, Math.max(1, grade));

const text = (key: string, vars?: Text["vars"]): Text => (vars ? { key, vars } : { key });
const between = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);

/** The largest number a grade has met in a chapter (MEB): 20 for 1st-grade sums, 100 in 2nd grade, 1000 in 3rd. */
const limit = (g: number, c: number) => (g === 1 ? (c >= 2 ? 20 : 100) : g === 2 ? 100 : g === 3 ? 1000 : Infinity);

/** Whether a choice is a number the grade knows: no negatives before 7, no decimals before 5, nothing past its range. */
export function fits(g: number, c: number): (s: string) => boolean {
  const max = limit(g, c);
  return (s) => (g >= 7 || !s.startsWith("−")) && (g >= 5 || !/\d,\d/.test(s)) && !(Number(s.replace(/\./g, "")) > max);
}

/** Three wrong answers: the question's own (a child's real slips), then near misses; only numbers the grade knows. */
function wrongOf(ex: Ex, fit: (s: string) => boolean, r: Random): string[] {
  const ok = (c: string) => c !== ex.answer && fit(c);
  const out = [...new Set(r.shuffle(ex.wrong).filter(ok))];
  if (ex.value !== null) {
    const v = ex.value;
    for (const c of [v + 1, v - 1, v + 2, v - 2, v + 10, v - 10, v + 3, v + 5].map(n$)) if (out.length < 3 && ok(c) && !out.includes(c)) out.push(c);
  }
  return out.slice(0, 3);
}

// --- Sayı İzleri: four of twelve stones fit the chapter's rule. ---

function scan(topic: Topic, c: number, d: Level, r: Random): Task {
  const { key, vars, yes, no } = topic.scan(d, r);
  const right = r.shuffle([...new Set(yes)]).slice(0, 4);
  const wrong = r.shuffle([...new Set(no)].filter((x) => !right.includes(x))).slice(0, 8);
  const options = r.shuffle([...right, ...wrong]);
  const targets = right.map((x) => options.indexOf(x)).sort((a, b) => a - b);
  return {
    mechanic: "scan",
    chapter: c,
    prompt: text(`scan.${key}`, vars),
    hint: text(`scan.${key}.hint`, vars),
    explanation: text("explain.scan", { list: targets.map((i) => options[i]).join(" · ") }),
    options,
    targets,
  };
}

// --- Kayıp Köprü: four values, smallest first. ---

function bridge(topic: Topic, c: number, d: Level, r: Random): Task {
  const tokens = topic.bridge(d, r);
  return {
    mechanic: "bridge",
    chapter: c,
    prompt: text("bridge.ask"),
    hint: text("bridge.hint"),
    explanation: text("explain.bridge", { list: [...tokens].sort((a, b) => a.value - b.value).map((t) => t.label).join(" → ") }),
    tokens: r.shuffle(tokens),
  };
}

// --- Enerji Kilidi: turn the dial to the result. ---

function dial(topic: Topic, c: number, d: Level, g: number, r: Random): Task {
  const ex = (topic.dial ?? topic.ex)(d, r);
  const target = ex.value!;
  const lower = g >= 7 ? target - 14 : Math.max(0, target - 14);
  const upper = Math.max(target, Math.min(limit(g, c), target + 14));
  const initial = Math.min(upper, Math.max(lower, target + (r.next() < 0.5 ? between(r, 3, 9) : -between(r, 3, 9))));
  return { mechanic: "dial", chapter: c, prompt: ex.prompt, hint: ex.hint, explanation: text("explain.dial", { n: ex.answer }), target, initial: initial !== target ? initial : target < upper ? target + 1 : target - 1, lower, upper };
}

// --- Sayı Mührü: three expressions, each to its equal value. ---

function pairs(topic: Topic, c: number, d: Level, r: Random): Task {
  let chosen: [string, string][];
  if (topic.pairs) chosen = topic.pairs(d, r);
  else {
    const seen = new Map<string, [string, string]>();
    for (let i = 0; i < 200 && seen.size < 3; i++) {
      const ex = topic.ex(d, r);
      if (![...seen.values()].some(([l, a]) => l === ex.label || a === ex.answer)) seen.set(ex.label, [ex.label, ex.answer]);
    }
    chosen = [...seen.values()];
  }
  return {
    mechanic: "pairs",
    chapter: c,
    prompt: text("pairs.ask"),
    hint: text("pairs.hint"),
    explanation: text("explain.pairs", { list: chosen.map(([a, b]) => `${a} = ${b}`).join(" · ") }),
    pairs: r.shuffle(chosen.map(([left, right], id) => ({ id, left, right }))),
  };
}

// --- Şifre Analizi: one of four codes is right. ---

function cipher(topic: Topic, c: number, d: Level, fit: (s: string) => boolean, r: Random): Task {
  const ex = (topic.cipher ?? topic.ex)(d, r);
  const sign = SIGNS.includes(ex.answer as (typeof SIGNS)[number]);
  return {
    mechanic: "cipher",
    chapter: c,
    prompt: ex.prompt,
    hint: ex.hint,
    explanation: sign ? text(`explain.sign.${ex.answer}`) : text("explain.cipher", { a: ex.answer }),
    choices: r.shuffle([ex.answer, ...(sign ? ex.wrong.slice(0, 3) : wrongOf(ex, fit, r))]),
    answer: ex.answer,
    sign,
  };
}

// --- Yıldız Yolu: four portals, one after another. ---

function trail(topic: Topic, c: number, d: Level, fit: (s: string) => boolean, r: Random): Task {
  const checkpoints = [0, 1, 2, 3].map((): Checkpoint => {
    const ex = topic.ex(d, r);
    return { prompt: ex.prompt, choices: r.shuffle([ex.answer, ...wrongOf(ex, fit, r)]), answer: ex.answer };
  });
  return {
    mechanic: "trail",
    chapter: c,
    prompt: text("trail.ask"),
    hint: text("trail.hint"),
    explanation: text("explain.trail", { list: checkpoints.map((p) => p.answer).join(" → ") }),
    checkpoints,
  };
}

/** The run's 24 tasks, the same for the same seed: each chapter has all six kinds, in its own order (content.ts). */
export function generate(seed: number, grade: number, difficulty: Difficulty): Task[] {
  const g = Math.min(8, Math.max(1, grade));
  const r = createRandom(mixSeed(seed, g, difficulty, 2));
  const tasks = TOPICS[g].flatMap((topic, c) =>
    r.shuffle([scan(topic, c, difficulty, r), bridge(topic, c, difficulty, r), dial(topic, c, difficulty, g, r), pairs(topic, c, difficulty, r), cipher(topic, c, difficulty, fits(g, c), r), trail(topic, c, difficulty, fits(g, c), r)]),
  );
  for (const t of tasks) check(t);
  return tasks;
}

const distinct = (items: readonly unknown[]) => new Set(items).size === items.length;
function check(t: Task) {
  const ok =
    t.mechanic === "scan" ? t.options.length === 12 && distinct(t.options) && t.targets.length === 4 && distinct(t.targets) && t.targets.every((i) => i >= 0 && i < 12)
    : t.mechanic === "bridge" ? t.tokens.length === 4 && distinct(t.tokens.map((x) => x.value)) && distinct(t.tokens.map((x) => x.label))
    : t.mechanic === "dial" ? Number.isInteger(t.target) && t.lower <= t.target && t.target <= t.upper && t.lower <= t.initial && t.initial <= t.upper && t.initial !== t.target
    : t.mechanic === "pairs" ? t.pairs.length === 3 && distinct(t.pairs.map((p) => p.left)) && distinct(t.pairs.map((p) => p.right))
    : t.mechanic === "cipher" ? t.choices.length === 4 && distinct(t.choices) && t.choices.includes(t.answer)
    : t.checkpoints.length === 4 && t.checkpoints.every((p) => p.choices.length === 4 && distinct(p.choices) && p.choices.includes(p.answer));
  if (!ok) throw new Error(`hunt task broke its own rules: ${JSON.stringify(t)}`);
}

export interface HuntRun {
  seed: number;
  grade: number;
  difficulty: Difficulty;
  /** The chapter a round plays; an endless run has none, it goes through all four. */
  chapter?: Chapter;
  /** Tasks solved: a round's, out of its chapter's six; an endless run's, all of them. */
  index: number;
  /**
   * The task's right moves so far: scan, the stones found (option indexes); bridge, the stones laid (token indexes,
   * in order); pairs, the seals joined (pair ids); trail, one entry per portal opened.
   */
  steps: number[];
  /** Dial: where it stands; null is the task's own start. */
  dial: number | null;
  solved: boolean;
  attempts: number;
  errors: number;
  hints: number;
  clean: number;
  hadError: boolean;
  usedHint: boolean;
  completed: boolean;
  /**
   * The difficulty's endless round (lib/board.ts): the 24 tasks again and again, each lap on a seed of its own; `index`
   * keeps counting (it is the right answers, one per task). Every wrong move costs a life (a task of several moves,
   * like four stones or four portals, can cost more than one), hints cost nothing; the third ends it.
   */
  endless?: boolean;
}

export function begin(seed: number, grade: number, difficulty: Difficulty, chapter: Chapter): HuntRun {
  return { ...fresh(seed, grade, difficulty), chapter };
}

function fresh(seed: number, grade: number, difficulty: Difficulty): HuntRun {
  return {
    seed,
    grade: Math.min(8, Math.max(1, grade)),
    difficulty,
    index: 0,
    steps: [],
    dial: null,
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

export function beginEndless(seed: number, grade: number, difficulty: Difficulty): HuntRun {
  return { ...fresh(seed, grade, difficulty), endless: true };
}

/** The task's place among the world's 24: a round's within its chapter; an endless run goes round the 24 again. */
export const lapIndex = (run: HuntRun) => (run.endless ? run.index % TASKS : (run.chapter ?? 0) * TASKS_PER_CHAPTER + run.index);

/** The chapter the current task belongs to. */
export const chapterOf = (run: HuntRun) => Math.floor(lapIndex(run) / TASKS_PER_CHAPTER) as Chapter;

export const currentTask = (run: HuntRun): Task | null =>
  run.completed ? null : generate(run.endless ? lapSeed(run.seed, Math.floor(run.index / TASKS)) : run.seed, run.grade, run.difficulty)[lapIndex(run)];

/** A wrong move: counted, the task stays to be fixed. */
const miss = (run: HuntRun): HuntRun => ({
  ...run,
  attempts: run.attempts + 1,
  errors: run.errors + 1,
  hadError: true,
  completed: run.endless === true && outOfLives(run.errors + 1),
});
/** A right move; the last one solves the task. */
const hit = (run: HuntRun, steps: number[], needed: number): HuntRun =>
  steps.length === needed ? { ...run, steps, solved: true, attempts: run.attempts + 1 } : { ...run, steps };

/** Scan: a stone. Bridge: the next stone of the bridge. */
export function pickStone(run: HuntRun, index: number): HuntRun {
  const t = currentTask(run);
  if (!t || run.solved || run.steps.includes(index)) return run;
  if (t.mechanic === "scan") {
    if (index < 0 || index >= t.options.length) return run;
    return t.targets.includes(index) ? hit(run, [...run.steps, index], 4) : miss(run);
  }
  if (t.mechanic === "bridge") {
    if (index < 0 || index >= t.tokens.length) return run;
    const next = [...t.tokens].sort((a, b) => a.value - b.value)[run.steps.length];
    return t.tokens[index].value === next.value ? hit(run, [...run.steps, index], 4) : miss(run);
  }
  return run;
}

/** Pairs: a left seal joined to a right one. */
export function match(run: HuntRun, left: number, right: number): HuntRun {
  const t = currentTask(run);
  if (!t || t.mechanic !== "pairs" || run.solved || run.steps.includes(left) || !t.pairs.some((p) => p.id === left)) return run;
  return left === right ? hit(run, [...run.steps, left], 3) : miss(run);
}

/** Dial: turned to `value`, kept inside its range. */
export function turn(run: HuntRun, value: number): HuntRun {
  const t = currentTask(run);
  if (!t || t.mechanic !== "dial" || run.solved) return run;
  const dial = Math.min(t.upper, Math.max(t.lower, Math.round(value)));
  return dial === dialValue(run, t) ? run : { ...run, dial };
}
export const dialValue = (run: HuntRun, t: Task) => (t.mechanic === "dial" ? (run.dial ?? t.initial) : 0);

export function unlock(run: HuntRun): HuntRun {
  const t = currentTask(run);
  if (!t || t.mechanic !== "dial" || run.solved) return run;
  return dialValue(run, t) === t.target ? hit(run, [0], 1) : miss(run);
}

/** Cipher: the code. Trail: the answer at the current portal. */
export function choose(run: HuntRun, choice: string): HuntRun {
  const t = currentTask(run);
  if (!t || run.solved) return run;
  if (t.mechanic === "cipher") return !t.choices.includes(choice) ? run : choice === t.answer ? hit(run, [0], 1) : miss(run);
  if (t.mechanic === "trail") {
    const portal = t.checkpoints[run.steps.length];
    if (!portal || !portal.choices.includes(choice)) return run;
    return choice === portal.answer ? hit(run, [...run.steps, run.steps.length], 4) : miss(run);
  }
  return run;
}

export function hint(run: HuntRun): HuntRun {
  if (run.solved || run.usedHint || run.completed) return run;
  return { ...run, hints: run.hints + 1, usedHint: true };
}

export function advance(run: HuntRun): HuntRun {
  if (!run.solved || run.completed) return run;
  const index = run.index + 1;
  return {
    ...run,
    index,
    steps: [],
    dial: null,
    solved: false,
    hadError: false,
    usedHint: false,
    clean: run.clean + (!run.hadError && !run.usedHint ? 1 : 0),
    completed: !run.endless && index === TASKS_PER_CHAPTER,
  };
}

/**
 * Stars by the chapter's six tasks solved without a slip or a hint: one slip still gets three, as two of 24 did when a
 * round was the whole hunt (the Kotlin app gave one star, once per grade).
 */
export function stars(run: HuntRun): number {
  if (!run.completed || run.endless) return 0;
  return run.clean >= 5 ? 3 : run.clean >= 4 ? 2 : 1;
}

/** As the Kotlin app's statistics: right moves out of all moves, out of 100. An endless run's: its right answers. */
export function score(run: HuntRun): number {
  if (run.endless) return run.index;
  return run.attempts === 0 ? 100 : Math.round(((run.attempts - run.errors) * 100) / run.attempts);
}

export function isValid(value: unknown): value is HuntRun {
  if (!value || typeof value !== "object") return false;
  const r = value as HuntRun;
  if (
    !(typeof r.seed === "number" && r.seed > 0) ||
    !(r.grade >= 1 && r.grade <= 8) ||
    !DIFFICULTIES.includes(r.difficulty) ||
    !(Number.isInteger(r.index) && r.index >= 0) ||
    !(r.endless === true
      ? r.errors <= ENDLESS_LIVES && r.completed === outOfLives(r.errors) && r.chapter === undefined
      : r.endless === undefined &&
        CHAPTER_LIST.includes(r.chapter as Chapter) &&
        r.index <= TASKS_PER_CHAPTER &&
        r.completed === (r.index === TASKS_PER_CHAPTER)) ||
    !Array.isArray(r.steps) ||
    !(r.errors >= 0 && r.errors <= r.attempts) ||
    !(r.clean >= 0 && r.clean <= r.index)
  )
    return false;
  // An endless run ends on a wrong move, with the task's right moves so far still in place.
  if (r.endless && r.completed) return !r.solved;
  if (r.completed) return !r.solved && r.steps.length === 0;
  const t = currentTask(r)!;
  const needed = t.mechanic === "scan" || t.mechanic === "bridge" || t.mechanic === "trail" ? 4 : t.mechanic === "pairs" ? 3 : 1;
  if (r.steps.length > needed || r.solved !== (r.steps.length === needed) || !distinct(r.steps)) return false;
  if (t.mechanic === "dial") return r.dial === null || (r.dial >= t.lower && r.dial <= t.upper);
  return r.dial === null;
}

import { ENDLESS_LIVES, lapSeed, outOfLives } from "../endless";
import { createRandom, mixSeed, type Random } from "../random";
import { forestFor, type BridgeSpec, type Forest, type LeafRound, type RootQuestion, type Text, type TrailSpec } from "./content";

export type { BridgeSpec, Forest, LeafRound, RootQuestion, Text, TrailSpec, TrailStep } from "./content";

/**
 * Orman Keşfi (Gizemli Orman): four stages in a row. A log bridge of three spans, each filled exactly with the logs; three
 * rows of leaves that follow a rule, one wrong leaf to find; a lit path of four jumps by one rule; three questions at the
 * old tree. Ported from the Kotlin app's `ForestEngine`, `ForestProgressStore` and `ForestAdventureScreen` (what counts
 * as a move, the hint of each step), where everything was counting in fours, a grade-2 skill.
 *
 * Since v2 (Selim, December 2026: "sınıfa ve seviyeye göre") the forest is the profile's grade's (lib/forest/content.ts,
 * after the 2024 programme): tens and fifths, quarters, fractions, decimals, rationals and powers on the bridge; the
 * grade's sequences on the leaves and the trail; its problems at the old tree. Runs saved before v2 keep the fours.
 * Answers are by place (the log, the leaf, the stone, the option), the values are shown as the grade writes them.
 * A round is one stage (the endless round goes through all four).
 */
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const STAGES = ["bridge", "leaves", "trail", "roots"] as const;
export type Stage = (typeof STAGES)[number];
export const SPAN = 4;
export const SPANS = 3;
export const LOGS = [1, 2, 3] as const;
export const LEAF_ROUNDS = 3;
export const TRAIL_STEPS = 4;
export const ROOT_ROUNDS = 3;
/** The steps of each stage: spans, leaf rows, jumps, root questions. */
export const STAGE_STEPS = [SPANS, LEAF_ROUNDS, TRAIL_STEPS, ROOT_ROUNDS] as const;
/** The longest span any grade's bridge has, in its units (isValid's bound on a span's fill). */
const MAX_SPAN = 64;

const by = <X>(d: Difficulty, values: [X, X, X]) => values[d];
const T = (key: string, vars?: Text["vars"]): Text => ({ key, vars });

/** Five leaves going up by 4 from a multiple of 4; one of the last three is off by 1 or 2. */
function leaves(d: Difficulty, r: Random): LeafRound[] {
  return Array.from({ length: LEAF_ROUNDS }, () => {
    const start = 4 * by(d, [r.int(1, 3), r.int(1, 6), r.int(7, 15)]);
    const wrong = r.int(2, 5);
    const right = start + 4 * wrong;
    const values = Array.from({ length: 5 }, (_, i) => (i === wrong ? right + [-2, -1, 1, 2][r.int(0, 4)] : start + 4 * i));
    return { values: values.map(String), wrong, right: String(right), rule: T("forest.leaves.hint") };
  });
}

/** Four jumps of 4; the wrong stones are 2 and 6 on. */
function trail(d: Difficulty, r: Random): TrailSpec {
  const start = 4 * by(d, [r.int(1, 3), r.int(1, 5), r.int(7, 14)]);
  const steps = Array.from({ length: TRAIL_STEPS }, (_, i) => {
    const from = start + 4 * i;
    const choices = r.shuffle([from + 2, from + 4, from + 6]).map(String);
    return { from: String(from), to: String(from + 4), choices, target: choices.indexOf(String(from + 4)) };
  });
  return { op: "+ 4", hint: T("forest.trail.hint"), steps };
}

/** Seeds in nests of four, a keeper stepping back by fours, nuts shared four to a squirrel. */
function roots(d: Difficulty, r: Random): RootQuestion[] {
  const nests = by(d, [r.int(2, 4), r.int(3, 6), r.int(6, 10)]);
  const ahead = 4 * by(d, [r.int(4, 7), r.int(5, 10), r.int(12, 20)]);
  const squirrels = by(d, [r.int(2, 4), r.int(3, 6), r.int(7, 12)]);
  const options = (answer: number) => {
    const all = r.shuffle([answer, answer + 4, answer + 2, answer + 1]);
    return { options: all.map(String), answer: all.indexOf(answer) };
  };
  return [
    { prompt: T("forest.root.nests", { n: nests }), ...options(nests * 4), hint: T("forest.root.nests.hint"), reason: T("forest.root.nests.reason", { n: nests, total: nests * 4 }) },
    { prompt: T("forest.root.back", { n: ahead }), ...options(ahead - 8), hint: T("forest.root.back.hint", { n: ahead }), reason: T("forest.root.back.reason", { n: ahead, total: ahead - 8 }) },
    { prompt: T("forest.root.share", { n: squirrels * 4 }), ...options(squirrels), hint: T("forest.root.share.hint"), reason: T("forest.root.share.reason", { n: squirrels * 4, groups: squirrels }) },
  ];
}

/** The Kotlin bridge: three spans of 4 from logs of 1, 2 and 3. */
const CLASSIC_BRIDGE: BridgeSpec = { targets: [SPAN, SPAN, SPAN], logs: [...LOGS], logLabels: LOGS.map(String), show: String, hint: T("forest.bridge.hint") };

/** The forest's own rules, whatever its grade. */
function check(out: Forest): Forest {
  const distinct = (items: readonly unknown[]) => new Set(items).size === items.length;
  const b = out.bridge;
  const ok =
    b.targets.length === SPANS && b.logs.length === 3 && b.logLabels.length === 3 && distinct(b.logLabels) &&
    b.logs.every((l) => Number.isInteger(l) && l > 0) &&
    b.targets.every((t) => Number.isInteger(t) && t > Math.min(...b.logs) && t <= MAX_SPAN) &&
    out.leaves.length === LEAF_ROUNDS &&
    out.leaves.every((l) => l.values.length === 5 && l.wrong >= 2 && l.wrong <= 4 && l.values[l.wrong] !== l.right && distinct(l.values)) &&
    out.trail.steps.length === TRAIL_STEPS &&
    out.trail.steps.every((s) => s.choices.length === 3 && distinct(s.choices) && s.choices[s.target] === s.to) &&
    out.roots.length === ROOT_ROUNDS &&
    out.roots.every((q) => q.options.length === 4 && distinct(q.options) && q.answer >= 0 && q.answer < 4);
  if (!ok) throw new Error(`forest broke its own rules: ${JSON.stringify(out)}`);
  return out;
}

/** The Kotlin forest (runs saved before v2). */
export function generate(seed: number, difficulty: Difficulty): Forest {
  const r = (salt: number) => createRandom(mixSeed(seed, salt, difficulty));
  return check({ bridge: CLASSIC_BRIDGE, leaves: leaves(difficulty, r(0x6215)), trail: trail(difficulty, r(0x4a27)), roots: roots(difficulty, r(0x22ab)) });
}

/** The grade's forest (lib/forest/content.ts). */
export function generateFor(seed: number, difficulty: Difficulty, grade: number): Forest {
  return check(forestFor(createRandom(mixSeed(seed, 0x0f02, difficulty, grade)), gameGrade(grade), difficulty));
}

/** The grade a run plays: the profile's, 1 when there is none, kept within 1-8. */
export function gameGrade(profileGrade: number | null | undefined): number {
  return Math.min(8, Math.max(1, Math.round(profileGrade ?? 1)));
}

export interface ForestRun {
  seed: number;
  difficulty: Difficulty;
  /** 2: the grade's forest (`grade`); left out on runs saved before, the Kotlin fours. */
  v?: 2;
  grade?: number;
  /** 0–3, the stage in `STAGES`; 4 when the run is over. */
  stage: number;
  /** Bridge: spans done, and units laid in the open one. */
  span: number;
  fill: number;
  /** Leaves, trail, roots: the round within the stage. */
  round: number;
  /** The current step's hint is open. */
  hint: boolean;
  /** The last root question was right; the page moves on after a moment. */
  solved: boolean;
  /** Per stage: moves, wrong ones, hints (Kotlin's session counted them for the run). */
  attempts: number[];
  errors: number[];
  hints: number[];
  completed: boolean;
  /**
   * The difficulty's endless round (lib/board.ts): the four stages again and again, each lap a new forest (its own
   * seed). A right answer is a step done: a span filled, the wrong leaf found, a jump, a root question (13 a lap); a
   * log that does not finish its span is a move, not an answer. Every wrong move costs a life (what `errors` counts),
   * hints cost nothing; the third ends it.
   */
  endless?: boolean;
  /** Endless: the forests finished, and the steps done (the right answers). */
  lap?: number;
  right?: number;
  /**
   * The stage a round plays, 0-3 (Selim, 7 December 2026: "ormanın turunu da 4 bölüme böl"): a round is that one stage,
   * over when the stage is. An endless run has none, it goes through all four.
   */
  part?: number;
}

function fresh(seed: number, difficulty: Difficulty, stage: number, profileGrade?: number | null): ForestRun {
  return {
    seed,
    difficulty,
    ...(profileGrade !== undefined ? { v: 2 as const, grade: gameGrade(profileGrade) } : {}),
    stage,
    span: 0,
    fill: 0,
    round: 0,
    hint: false,
    solved: false,
    attempts: [0, 0, 0, 0],
    errors: [0, 0, 0, 0],
    hints: [0, 0, 0, 0],
    completed: false,
  };
}

/** A round: one stage of the forest, for the profile's grade (left out: the Kotlin fours, as runs saved before v2). */
export function begin(seed: number, difficulty: Difficulty, part: number, profileGrade?: number | null): ForestRun {
  const stage = Math.min(STAGES.length - 1, Math.max(0, Math.floor(part)));
  return { ...fresh(seed, difficulty, stage, profileGrade), part: stage };
}

export function beginEndless(seed: number, difficulty: Difficulty, profileGrade?: number | null): ForestRun {
  return { ...fresh(seed, difficulty, 0, profileGrade), endless: true, lap: 0, right: 0 };
}

let last: { key: string; forest: Forest } | null = null;
/** The run's forest: an endless run's lap has its own (the last one is kept, a page asks for it on every move). */
export function forestOf(run: ForestRun): Forest {
  const seed = lapSeed(run.seed, run.lap ?? 0);
  const key = `${seed}|${run.difficulty}|${run.v === 2 ? gameGrade(run.grade) : 0}`;
  if (last?.key !== key) last = { key, forest: run.v === 2 ? generateFor(seed, run.difficulty, gameGrade(run.grade)) : generate(seed, run.difficulty) };
  return last.forest;
}

export const stageOf = (run: ForestRun): Stage | null => (run.completed ? null : STAGES[run.stage]);
const bump = (list: number[], at: number) => list.map((n, i) => (i === at ? n + 1 : n));
const counted = (run: ForestRun, right: boolean): ForestRun => {
  const errors = right ? run.errors : bump(run.errors, run.stage);
  return {
    ...run,
    attempts: bump(run.attempts, run.stage),
    errors,
    completed: run.endless === true && outOfLives(sum(errors)),
  };
};
/** A step done: in an endless run, one more right answer. */
const scored = (run: ForestRun): ForestRun => (run.endless ? { ...run, right: (run.right ?? 0) + 1 } : run);
/** A stage done: a round is over (it was that stage); an endless run goes on to the next stage. */
const stageDone = (run: ForestRun): ForestRun =>
  run.endless ? { ...run, stage: run.stage + 1, round: 0, hint: false } : { ...run, stage: STAGES.length, round: 0, hint: false, completed: true };
/** The next step of a stage, or the stage done; the hint closes. */
const nextStep = (run: ForestRun, last: boolean): ForestRun => (last ? stageDone(run) : { ...run, round: run.round + 1, hint: false });

/** The open span's length, in the bridge's units. */
export const spanTarget = (run: ForestRun) => forestOf(run).bridge.targets[Math.min(run.span, SPANS - 1)];

/** Bridge: the log at `index` laid; one that goes past the span is a wrong move and stays off. */
export function lay(run: ForestRun, index: number): ForestRun {
  if (stageOf(run) !== "bridge") return run;
  const { bridge } = forestOf(run);
  const length = bridge.logs[index];
  if (!Number.isInteger(index) || length === undefined) return run;
  const target = bridge.targets[run.span];
  const total = run.fill + length;
  const counts = counted(run, total <= target);
  if (total > target) return counts;
  if (total < target) return { ...counts, fill: total };
  const after = scored(counts);
  const span = run.span + 1;
  return span === SPANS ? stageDone({ ...after, span, fill: 0 }) : { ...after, span, fill: 0, hint: false };
}

/** Bridge: the open span emptied (not counted). */
export const clearSpan = (run: ForestRun): ForestRun => (stageOf(run) === "bridge" && run.fill > 0 ? { ...run, fill: 0 } : run);

/** Leaves: the leaf that breaks the rule. */
export function tapLeaf(run: ForestRun, index: number): ForestRun {
  if (stageOf(run) !== "leaves") return run;
  const round = forestOf(run).leaves[run.round];
  if (!Number.isInteger(index) || index < 0 || index >= round.values.length) return run;
  const right = index === round.wrong;
  const after = counted(run, right);
  return right ? nextStep(scored(after), run.round === LEAF_ROUNDS - 1) : after;
}

/** Trail: the stone at `index` among the choices. */
export function jump(run: ForestRun, index: number): ForestRun {
  if (stageOf(run) !== "trail") return run;
  const step = forestOf(run).trail.steps[run.round];
  if (!Number.isInteger(index) || index < 0 || index >= step.choices.length) return run;
  const right = index === step.target;
  const after = counted(run, right);
  return right ? nextStep(scored(after), run.round === TRAIL_STEPS - 1) : after;
}

/** Roots: the option at `index`; the last right one solves the run. */
export function answerRoot(run: ForestRun, index: number): ForestRun {
  if (stageOf(run) !== "roots" || run.solved) return run;
  const q = forestOf(run).roots[run.round];
  if (!Number.isInteger(index) || index < 0 || index >= q.options.length) return run;
  const right = index === q.answer;
  const counts = counted(run, right);
  if (!right) return counts;
  const after = scored(counts);
  return run.round === ROOT_ROUNDS - 1 ? { ...after, solved: true, hint: false } : { ...after, round: run.round + 1, hint: false };
}

/** The step's hint, once a step. */
export function showHint(run: ForestRun): ForestRun {
  if (run.completed || run.hint || run.solved) return run;
  return { ...run, hint: true, hints: bump(run.hints, run.stage) };
}

/** The roots solved: the run is over; an endless run goes on into the next forest. */
export function finish(run: ForestRun): ForestRun {
  if (stageOf(run) !== "roots" || !run.solved) return run;
  if (run.endless) return { ...run, lap: (run.lap ?? 0) + 1, stage: 0, span: 0, fill: 0, round: 0, hint: false, solved: false };
  return { ...run, stage: STAGES.length, round: 0, solved: false, completed: true };
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
export const cleanStages = (run: ForestRun) => STAGES.filter((_, i) => run.errors[i] === 0 && run.hints[i] === 0).length;

/** A round's wrong moves and hints, all in its one stage. */
export const slips = (run: ForestRun) => totalErrors(run) + totalHints(run);

/**
 * Stars by the stage's slips, wrong moves and hints together (Kotlin gave one, once): none or one 3, up to three 2,
 * else 1. One slip still gets three, as one of four stages with a slip did when a round was the whole forest.
 */
export function stars(run: ForestRun): number {
  if (!run.completed || run.endless) return 0;
  const n = slips(run);
  return n <= 1 ? 3 : n <= 3 ? 2 : 1;
}

/** Kotlin's "doğru hamle oranı". An endless run's: its right answers (steps done). */
export function score(run: ForestRun): number {
  if (run.endless) return run.right ?? 0;
  const attempts = sum(run.attempts);
  return attempts === 0 ? 0 : Math.floor(((attempts - sum(run.errors)) * 100) / attempts);
}
export function totalErrors(run: ForestRun) {
  return sum(run.errors);
}
export function totalHints(run: ForestRun) {
  return sum(run.hints);
}

const counts = (v: unknown) => Array.isArray(v) && v.length === STAGES.length && v.every((n) => Number.isInteger(n) && n >= 0);
const ROUNDS = [0, LEAF_ROUNDS - 1, TRAIL_STEPS - 1, ROOT_ROUNDS - 1, 0];

export function isValid(value: unknown): value is ForestRun {
  if (!value || typeof value !== "object") return false;
  const r = value as ForestRun;
  return (
    typeof r.seed === "number" && r.seed > 0 &&
    DIFFICULTIES.includes(r.difficulty) &&
    (r.v === undefined ? r.grade === undefined : r.v === 2 && Number.isInteger(r.grade) && r.grade! >= 1 && r.grade! <= 8) &&
    Number.isInteger(r.stage) && r.stage >= 0 && r.stage <= STAGES.length &&
    counts(r.attempts) && counts(r.errors) && counts(r.hints) &&
    (r.endless === true
      ? r.stage < STAGES.length && Number.isInteger(r.lap) && r.lap! >= 0 && Number.isInteger(r.right) && r.right! >= 0 &&
        sum(r.errors) <= ENDLESS_LIVES && r.completed === outOfLives(sum(r.errors))
      : r.endless === undefined &&
        Number.isInteger(r.part) &&
        r.part! >= 0 &&
        r.part! < STAGES.length &&
        // A round is at its stage, or over.
        (r.completed ? r.stage === STAGES.length : r.stage === r.part)) &&
    (r.endless !== true || r.part === undefined) &&
    r.errors.every((e, i) => e <= r.attempts[i]) &&
    Number.isInteger(r.span) && r.span >= 0 && r.span <= SPANS &&
    Number.isInteger(r.fill) && r.fill >= 0 && r.fill < (r.v === 2 ? MAX_SPAN : SPAN) &&
    Number.isInteger(r.round) && r.round >= 0 && r.round <= ROUNDS[r.stage] &&
    typeof r.hint === "boolean" && typeof r.solved === "boolean"
  );
}

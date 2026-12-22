import { ENDLESS_LIVES, lapSeed, outOfLives } from "../endless";
import { createRandom, mixSeed, type Random } from "../random";
import { fits, recipe, sameTile, textId, type Far, type Kind, type Recipe, type Text, type Tile } from "./content";

export { sameTile, type Kind, type Text, type Tile };

/**
 * Örüntü Ormanı: 30 tasks, five worlds of six; a round is one world's six (the endless round goes through all 30). Each world has its kind of pattern (colours, shapes, numbers, directions
 * and sizes, hidden rules), each task in a world its own mechanic (complete, place, order, name the rule, spot the
 * wrong stone, build). Ported from the Kotlin app's `PatternForestEngine` and `PatternForestStore`; no clock.
 *
 * Texts are not built here: rules and explanations come out as keys with values, the page writes them.
 *
 * Since December 2026 the patterns follow the grade and the level (content.ts, after the MEB programme). A run saved
 * before then (no `v`) keeps the Kotlin app's patterns (`classicTask`), so a round left half way still ends as it began.
 */
export const STOPS = 30;
export const TASKS_PER_WORLD = 6;
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const WORLDS = ["colors", "shapes", "numbers", "motion", "rules"] as const;
export type World = (typeof WORLDS)[number];
export const MECHANICS = ["complete", "place", "order", "rule", "spot", "create"] as const;
export type Mechanic = (typeof MECHANICS)[number];
export interface Task {
  world: World;
  mechanic: Mechanic;
  shown: Tile[];
  answer: Tile[];
  options: Tile[];
  missingIndex: number;
  corruptIndex: number;
  ruleChoices: Text[];
  correctRule: number;
  /** Far-term question ("the 10th number"), set when the rule task asks for one (the old patterns only). */
  nth: number | null;
  /** What the task asks, under `pattern.`. */
  ask: Text;
  /** The hint, under `pattern.`; none for the old patterns (the world's hint). */
  way: Text | null;
  /** The pattern's rule, for the explanation after a right answer. */
  rule: Text;
  explanation: Text[];
}

export const worldOf = (index: number): World => WORLDS[Math.floor(index / TASKS_PER_WORLD)];
export const mechanicOf = (index: number): Mechanic => MECHANICS[index % TASKS_PER_WORLD];

const tile = (kind: Kind, value: number, accent = 0): Tile => ({ kind, value, accent });
const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

function at(r: ClassicRecipe, index: number): Tile {
  if (r.kind !== "number") return r.cycle[index % r.cycle.length];
  const diff = r.alternating ? Math.floor(index / 2) * (r.step + r.alt) + (index % 2) * r.step : index * r.step;
  return tile("number", r.initial + diff);
}

function rule(r: ClassicRecipe): Text {
  if (r.kind === "number") {
    return r.alternating ? { key: "rule.alternate", vars: { a: signed(r.step), b: signed(r.alt) } } : { key: "rule.step", vars: { n: signed(r.step) } };
  }
  const n = r.cycle.length;
  if (r.kind === "direction") return { key: n === 4 ? "rule.turnRight" : "rule.twoDirections" };
  if (r.kind === "size") return { key: "rule.sizes", vars: { n } };
  if (r.kind === "dual") return { key: "rule.pairs", vars: { n } };
  return { key: r.kind === "color" ? "rule.colors" : "rule.shapes", vars: { n } };
}

function wrongRules(r: ClassicRecipe): Text[] {
  if (r.kind === "number") {
    const step = r.step;
    const abs = Math.abs;
    if (r.alternating) {
      return [
        { key: "rule.step", vars: { n: `+${abs(step)}` } },
        { key: "rule.step", vars: { n: `+${abs(r.alt)}` } },
        { key: "rule.alternate", vars: { a: `+${abs(step) + 1}`, b: `+${abs(r.alt)}` } },
        { key: "rule.step", vars: { n: `-${abs(step)}` } },
      ];
    }
    return [
      { key: "rule.step", vars: { n: signed(step + (step >= 0 ? 1 : -1)) } },
      { key: "rule.step", vars: { n: signed(step + (step >= 0 ? 2 : -2)) } },
      { key: "rule.step", vars: { n: signed(-step) } },
      { key: "rule.alternate", vars: { a: `+${abs(step)}`, b: `+${abs(step) + 1}` } },
    ];
  }
  if (r.kind === "direction") return ["rule.turnLeft", "rule.threeDirections", "rule.sameDirection", "rule.randomDirection"].map((key) => ({ key }));
  if (r.kind === "size") return [{ key: "rule.sameSize" }, { key: "rule.sizes", vars: { n: 4 } }, { key: "rule.sizesNoRepeat" }, { key: "rule.onlyColors" }];
  if (r.kind === "dual") return [{ key: "rule.onlyColorRepeats" }, { key: "rule.onlyShapeRepeats" }, { key: "rule.pairs", vars: { n: 5 } }, { key: "rule.noRepeat" }];
  const own = r.kind === "color" ? "colors" : "shapes";
  return [{ key: `rule.same.${r.kind}` }, { key: `rule.${own}`, vars: { n: 5 } }, { key: `rule.random.${r.kind}` }, { key: `rule.${own}`, vars: { n: 6 } }];
}


function pick<T>(items: readonly T[], r: Random): T {
  return items[r.int(0, items.length)];
}

interface ClassicRecipe {
  kind: Kind;
  cycle: Tile[];
  initial: number;
  step: number;
  alt: number;
  alternating: boolean;
}

function classicRecipe(seed: number, grade: number, diff: number, index: number): ClassicRecipe {
  const r = createRandom(mixSeed(seed, 0x9e3779b9, index + 1));
  const w = worldOf(index);
  const kind: Kind =
    w === "colors" ? "color"
    : w === "shapes" ? "shape"
    : w === "numbers" ? "number"
    : w === "motion" ? (index % 2 === 0 ? "direction" : "size")
    : (["number", "dual", "direction"] as const)[index % 3];

  if (kind === "number") {
    const deltas =
      grade === 1 ? [1, 2, 5, 10]
      : grade === 2 ? [1, 2, 3, 5, 10]
      : grade === 3 ? [2, 3, 5, 10]
      : grade === 4 ? [2, 3, 4, 5, 10]
      : grade === 5 ? [2, 3, 4, 5, 6, 8]
      : [3, 4, 5, 6, 7, 9, 12];
    let step = pick(deltas, r);
    const alternating = grade >= 6 && diff >= 1 && index % 4 === 0;
    const alt = alternating ? pick(deltas.filter((d) => d !== step), r) : step;
    const decrease = grade >= 4 && diff >= 1 && r.int(0, 3) === 0;
    if (decrease) step = -step;
    const other = decrease ? -alt : alt;
    const farthest = grade >= 7 ? 16 : grade === 6 ? 12 : grade === 5 ? 10 : 9;
    const initial = decrease
      ? (farthest + 1) * Math.max(Math.abs(step), Math.abs(other)) + r.int(1, 16)
      : grade <= 2 ? r.int(1, 6)
      : r.int(1, grade <= 4 ? 55 : 90);
    return { kind, cycle: [], initial, step, alt: other, alternating };
  }

  const length =
    kind === "direction" ? (diff === 0 ? 2 : 4)
    : kind === "size" ? (diff === 0 ? 2 : 3)
    : grade <= 1 ? 2
    : grade <= 2 ? (diff === 2 ? 3 : 2)
    : grade <= 4 ? (diff === 0 ? 2 : 3)
    : diff === 2 ? 4 : 3;
  const values =
    kind === "direction" ? (length === 4 ? [0, 1, 2, 3] : [0, 2])
    : kind === "size" ? Array.from({ length }, (_, i) => i)
    : r.shuffle([0, 1, 2, 3, 4, 5]).slice(0, length);
  const cycle = values.map((v, i) => (kind === "dual" ? tile(kind, v, (i + r.int(0, 3)) % 6) : tile(kind, v)));
  return { kind, cycle, initial: 0, step: 0, alt: 0, alternating: false };
}

/** Choices: the right stones and believable others of the same kind, shuffled. */
function pool(rec: ClassicRecipe, answers: Tile[], r: Random, count: number): Tile[] {
  const all: Tile[] = [];
  for (const a of answers) if (!all.some((t) => sameTile(t, a))) all.push(a);
  let variants: Tile[];
  if (rec.kind === "number") {
    const n = answers[0].value;
    const d = Math.max(1, Math.abs(rec.step));
    variants = [...new Set([n + d, n - d, n + 2 * d, n + 1, n - 1, n + 3 * d, n + 5, n + 7].filter((v) => v >= 0))].map((v) => tile("number", v));
  } else if (rec.kind === "dual") {
    variants = Array.from({ length: 36 }, (_, i) => tile("dual", Math.floor(i / 6), i % 6));
  } else if (rec.kind === "direction") {
    variants = [0, 1, 2, 3].map((v) => tile("direction", v));
  } else if (rec.kind === "size") {
    variants = [0, 1, 2].map((v) => tile("size", v));
  } else {
    variants = [0, 1, 2, 3, 4, 5].map((v) => tile(rec.kind, v));
  }
  for (const v of r.shuffle(variants)) if (all.length < count && !all.some((t) => sameTile(t, v))) all.push(v);
  return r.shuffle(all);
}

/** The Kotlin app's task at a stop, for runs saved before the patterns followed the grade. */
export function classicTask(seed: number, grade: number, difficulty: number, index: number): Task {
  const g = Math.min(8, Math.max(1, grade));
  const r = createRandom(mixSeed(seed, 0x10001, index + 1));
  const rec = classicRecipe(seed, g, difficulty, index);
  const mechanic = mechanicOf(index);
  const world = worldOf(index);
  const prefix = rec.kind !== "number" && rec.cycle.length === 4 ? 8 : difficulty === 2 ? 7 : 6;
  const shown = Array.from({ length: prefix }, (_, i) => at(rec, i));
  const tail: Text = { key: rec.kind === "number" ? "explain.numbers" : "explain.cycle" };
  let explanation: Text[] = [{ key: "explain.rule" }, tail];

  const answer =
    mechanic === "complete" ? [at(rec, prefix)]
    : mechanic === "place" ? [at(rec, prefix - 2)]
    : mechanic === "order" || mechanic === "create" ? [0, 1, 2].map((i) => at(rec, prefix + i))
    : [];
  let visual = shown;
  let missingIndex = -1;
  let corruptIndex = -1;
  let options: Tile[] = [];
  let ruleChoices: Text[] = [];
  let correctRule = -1;
  let nth: number | null = null;

  if (mechanic === "complete") options = pool(rec, answer, r, 4);
  else if (mechanic === "place") {
    missingIndex = prefix - 2;
    options = pool(rec, answer, r, 4);
  } else if (mechanic === "order") {
    options = r.shuffle(answer);
    const same = options.every((t, i) => sameTile(t, answer[i]));
    if (same && new Set(answer.map((a) => JSON.stringify(a))).size > 1) options = [...answer.slice(1), answer[0]];
  } else if (mechanic === "rule") {
    if (rec.kind === "number" && g >= 5 && !rec.alternating) {
      // The far term: reasoning with the rule, not one more "next number".
      nth = g <= 5 ? 10 : g === 6 ? 12 : 16;
      const term = at(rec, nth - 1).value;
      const d = Math.abs(rec.step);
      const decoys = [...new Set([term + d, term - d, term + 2 * d, term + d + 1, term - 2 * d].filter((v) => v >= 0 && v !== term))].slice(0, 3);
      const values = r.shuffle([...decoys, term]);
      ruleChoices = values.map((v) => ({ key: "rule.value", vars: { n: v } }));
      correctRule = values.indexOf(term);
      explanation = [{ key: "explain.term", vars: { first: rec.initial, step: rec.step, nth, before: nth - 1, term } }];
    } else {
      const right = rule(rec);
      const seen = new Set<string>();
      const unique = [right, ...wrongRules(rec)].filter((t) => !seen.has(textId(t)) && seen.add(textId(t))).slice(0, 4);
      ruleChoices = r.shuffle(unique);
      correctRule = ruleChoices.findIndex((t) => textId(t) === textId(right));
    }
  } else if (mechanic === "spot") {
    corruptIndex = r.int(2, prefix - 1);
    const original = at(rec, corruptIndex);
    const wrong = pool(rec, [original], r, 4).find((t) => !sameTile(t, original))!;
    visual = shown.map((t, i) => (i === corruptIndex ? wrong : t));
  } else {
    options = pool(rec, answer, r, 5);
  }

  const ask: Text = nth ? { key: "ask.ruleTerm", vars: { nth } } : { key: `ask.${mechanic}` };
  return { world, mechanic, shown: visual, answer, options, missingIndex, corruptIndex, ruleChoices, correctRule, nth, ask, way: null, rule: rule(rec), explanation };
}

/** Up to `count` choices: the right stone first among believable others, shuffled. */
function choices(right: Tile, others: readonly Tile[], count: number, r: Random): Tile[] {
  const all: Tile[] = [right];
  for (const o of others) if (all.length < count && !all.some((a) => sameTile(a, o))) all.push(o);
  return r.shuffle(all);
}

/** A task from a recipe: the stop's mechanic on the world's pattern for the grade and level. */
function fromRecipe(rec: Recipe, world: World, mechanic: Mechanic, r: Random): Task {
  const S = rec.shown;
  const row = (n: number) => Array.from({ length: n }, (_, i) => rec.at(i));
  const next = [rec.at(S), rec.at(S + 1), rec.at(S + 2)];
  const t: Task = {
    world,
    mechanic,
    shown: row(S),
    answer: [],
    options: [],
    missingIndex: -1,
    corruptIndex: -1,
    ruleChoices: [],
    correctRule: -1,
    nth: null,
    ask: { key: `ask.${mechanic}` },
    way: rec.way,
    rule: rec.rule,
    explanation: [{ key: "explain.rule" }, ...rec.explain],
  };
  if (mechanic === "complete") {
    t.answer = [rec.at(S)];
    t.options = choices(t.answer[0], rec.near(S), 4, r);
  } else if (mechanic === "place") {
    t.shown = row(S + 1);
    t.missingIndex = r.int(Math.min(rec.lead, S - 1), S);
    t.answer = [rec.at(t.missingIndex)];
    t.options = choices(t.answer[0], rec.near(t.missingIndex), 4, r);
  } else if (mechanic === "order") {
    t.answer = next;
    t.options = r.shuffle(next);
    if (t.options.every((o, i) => sameTile(o, next[i]))) t.options = [next[1], next[2], next[0]];
  } else if (mechanic === "create") {
    t.answer = next;
    const all: Tile[] = [];
    for (const o of [...next, ...rec.near(S), ...rec.near(S + 1), ...rec.near(S + 2)]) if (all.length < 5 && !all.some((a) => sameTile(a, o))) all.push(o);
    t.options = r.shuffle(all);
  } else if (mechanic === "spot") {
    t.shown = row(S + 1);
    const i = r.int(Math.min(rec.lead, S), S + 1);
    const near = rec.near(i);
    const odd = near.find((x) => !sameTile(x, rec.at(i - 1)) && !sameTile(x, rec.at(i + 1))) ?? near[0];
    t.corruptIndex = i;
    if (odd) t.shown[i] = odd;
  } else if (rec.far) {
    const far: Far = rec.far;
    t.ask = far.ask;
    t.explanation = far.explain;
    if ("kind" in far.right) {
      t.answer = [far.right];
      t.options = choices(far.right, far.wrong as Tile[], 4, r);
    } else {
      const right = far.right;
      const list = [right, ...(far.wrong as Text[]).filter((w, k, all) => textId(w) !== textId(right) && all.findIndex((x) => textId(x) === textId(w)) === k).slice(0, 3)];
      t.ruleChoices = r.shuffle(list);
      t.correctRule = t.ruleChoices.findIndex((c) => textId(c) === textId(right));
    }
  } else {
    const list = [rec.rule, ...rec.wrong.slice(0, 3)];
    t.ruleChoices = r.shuffle(list);
    t.correctRule = t.ruleChoices.findIndex((c) => textId(c) === textId(rec.rule));
  }
  return t;
}

/** Whether a task can be played as it should: choices distinct with the right one among them, stones the grade reads. */
export function wellFormed(t: Task, grade: number): boolean {
  const tiles = [...t.shown, ...t.options, ...t.answer];
  if (!tiles.every((x) => fits(grade, x))) return false;
  const distinct = (xs: Tile[]) => xs.every((x, i) => xs.findIndex((y) => sameTile(x, y)) === i);
  if (t.mechanic === "complete" || t.mechanic === "place") return t.options.length >= 3 && distinct(t.options) && t.options.some((o) => sameTile(o, t.answer[0]));
  if (t.mechanic === "order") return t.answer.length === 3 && !t.answer.every((a) => sameTile(a, t.answer[0])) && !t.options.every((o, i) => sameTile(o, t.answer[i]));
  if (t.mechanic === "create") return t.options.length >= 3 && distinct(t.options) && t.answer.every((a) => t.options.some((o) => sameTile(o, a)));
  if (t.mechanic === "spot") return t.corruptIndex >= 1 && t.corruptIndex < t.shown.length;
  if (t.ruleChoices.length) return t.ruleChoices.length >= 3 && new Set(t.ruleChoices.map(textId)).size === t.ruleChoices.length && t.correctRule >= 0;
  return t.options.length >= 3 && distinct(t.options) && t.options.some((o) => sameTile(o, t.answer[0]));
}

/** The task at a stop (0-29) for a grade and level: its world's pattern (content.ts), its mechanic. */
export function task(seed: number, grade: number, difficulty: number, index: number): Task {
  const g = Math.min(8, Math.max(1, Math.round(grade)));
  const r = createRandom(mixSeed(seed, 0x5eed, index + 1, g, difficulty + 1));
  let t = fromRecipe(recipe(worldOf(index), g, difficulty, r), worldOf(index), mechanicOf(index), r);
  for (let tries = 0; tries < 60 && !wellFormed(t, g); tries++) t = fromRecipe(recipe(worldOf(index), g, difficulty, r), worldOf(index), mechanicOf(index), r);
  return t;
}

export function correct(t: Task, picked: number, selected: number[]): boolean {
  if (t.mechanic === "complete" || t.mechanic === "place") return picked >= 0 && picked < t.options.length && sameTile(t.options[picked], t.answer[0]);
  if (t.mechanic === "rule") return t.ruleChoices.length ? picked === t.correctRule : picked >= 0 && picked < t.options.length && sameTile(t.options[picked], t.answer[0]);
  if (t.mechanic === "spot") return picked === t.corruptIndex;
  return selected.length === t.answer.length && selected.every((s, i) => s >= 0 && s < t.options.length && sameTile(t.options[s], t.answer[i]));
}

export interface PatternRun {
  /** 2: the patterns follow the grade (content.ts); absent in a run saved before, which keeps the old ones. */
  v?: 2;
  seed: number;
  grade: number;
  difficulty: Difficulty;
  index: number;
  /** The chosen stone, rule or stone in the row; -1 for none. */
  picked: number;
  /** Order and build: the options chosen in turn. */
  selected: number[];
  solved: boolean;
  attempts: number;
  errors: number;
  hints: number;
  /** Tasks solved on the first try without a hint. */
  clean: number;
  streak: number;
  bestStreak: number;
  hadError: boolean;
  usedHint: boolean;
  completed: boolean;
  /**
   * The world a round plays, 0-4 (Selim, 7 December 2026: thirty tasks in one go were too many, as Zaman Kulesi's 25):
   * a round is that world's six tasks. An endless run has none, it goes through all five.
   */
  world?: number;
  /**
   * The difficulty's endless round (lib/board.ts): the thirty tasks again and again, each lap on a seed of its own;
   * `index` keeps counting (it is the right answers). Every wrong check costs a life, hints cost nothing; the third
   * wrong check ends it.
   */
  endless?: boolean;
}

/** The task at `index`: a round's within its world; in an endless run, the lap's own task on the lap's seed. */
const taskAt = (run: Pick<PatternRun, "v" | "seed" | "grade" | "difficulty" | "world" | "endless">, index: number) => {
  const make = run.v === 2 ? task : classicTask;
  return run.endless
    ? make(lapSeed(run.seed, Math.floor(index / STOPS)), run.grade, run.difficulty, index % STOPS)
    : make(run.seed, run.grade, run.difficulty, (run.world ?? 0) * TASKS_PER_WORLD + index);
};

function fresh(seed: number, grade: number, difficulty: Difficulty, world?: number): PatternRun {
  return {
    v: 2,
    seed,
    grade: Math.min(8, Math.max(1, grade)),
    difficulty,
    index: 0,
    picked: -1,
    selected: [],
    solved: false,
    attempts: 0,
    errors: 0,
    hints: 0,
    clean: 0,
    streak: 0,
    bestStreak: 0,
    hadError: false,
    usedHint: false,
    completed: false,
    ...(world === undefined ? {} : { world }),
  };
}

/** A round: the world's six tasks. */
export function begin(seed: number, grade: number, difficulty: Difficulty, world: number): PatternRun {
  return fresh(seed, grade, difficulty, Math.min(WORLDS.length - 1, Math.max(0, Math.floor(world))));
}

export function beginEndless(seed: number, grade: number, difficulty: Difficulty): PatternRun {
  return { ...fresh(seed, grade, difficulty), endless: true };
}

export const currentTask = (run: PatternRun): Task | null =>
  run.completed || (!run.endless && run.index >= TASKS_PER_WORLD) ? null : taskAt(run, run.index);

/** The task's place among the thirty: a round's within its world; an endless run goes round the thirty again. */
export const lapIndex = (run: PatternRun) => (run.endless ? run.index % STOPS : (run.world ?? 0) * TASKS_PER_WORLD + run.index);

const builds = (m: Mechanic) => m === "order" || m === "create";

/** A tap on a stone choice, a rule or (for spot) a stone in the row. */
export function choose(run: PatternRun, index: number): PatternRun {
  const t = currentTask(run);
  if (!t || run.solved) return run;
  if (builds(t.mechanic)) {
    if (index < 0 || index >= t.options.length || run.selected.length >= 3) return run;
    if (t.mechanic === "order" && run.selected.includes(index)) return run;
    return { ...run, picked: -1, selected: [...run.selected, index] };
  }
  const limit = t.mechanic === "rule" ? t.ruleChoices.length || t.options.length : t.mechanic === "spot" ? t.shown.length : t.options.length;
  if (index < 0 || index >= limit) return run;
  return { ...run, picked: index, selected: [] };
}

export function undo(run: PatternRun): PatternRun {
  if (run.solved || run.selected.length === 0) return run;
  return { ...run, selected: run.selected.slice(0, -1) };
}

export function clear(run: PatternRun): PatternRun {
  if (run.solved) return run;
  return { ...run, picked: -1, selected: [] };
}

export function ready(run: PatternRun): boolean {
  const t = currentTask(run);
  if (!t || run.solved) return false;
  return builds(t.mechanic) ? run.selected.length === 3 : run.picked >= 0;
}

/** Check the answer. A wrong one stays on screen to be changed; it counts as an error. */
export function submit(run: PatternRun): PatternRun {
  const t = currentTask(run);
  if (!t || !ready(run)) return run;
  const right = correct(t, run.picked, run.selected);
  const errors = run.errors + (right ? 0 : 1);
  return {
    ...run,
    solved: right,
    attempts: run.attempts + 1,
    errors,
    hadError: run.hadError || !right,
    completed: run.endless === true && outOfLives(errors),
  };
}

export function hint(run: PatternRun): PatternRun {
  if (run.solved || run.usedHint || run.completed) return run;
  return { ...run, hints: run.hints + 1, usedHint: true };
}

/** After a solved task: the next one. */
export function advance(run: PatternRun): PatternRun {
  if (!run.solved || run.completed) return run;
  const firstTry = !run.hadError && !run.usedHint;
  const streak = firstTry ? run.streak + 1 : 0;
  const index = run.index + 1;
  return {
    ...run,
    index,
    picked: -1,
    selected: [],
    solved: false,
    hadError: false,
    usedHint: false,
    streak,
    bestStreak: Math.max(run.bestStreak, streak),
    clean: run.clean + (firstTry ? 1 : 0),
    completed: !run.endless && index === TASKS_PER_WORLD,
  };
}

/**
 * Stars by the world's six tasks solved on the first try without a hint: one slip still gets three, as Sayı Avı's
 * six-task chapters do. (The Kotlin app gave three once, for the first adventure finished; here every world keeps its
 * best, as in the other games.)
 */
export function stars(run: PatternRun): number {
  if (!run.completed || run.endless) return 0;
  return run.clean >= 5 ? 3 : run.clean >= 4 ? 2 : 1;
}

/** As the Kotlin app's statistics: the share of clean answers, out of 100. An endless run's: its right answers. */
export function score(run: PatternRun): number {
  if (run.endless) return run.index;
  return Math.round((run.clean * 100) / TASKS_PER_WORLD);
}

export function isValid(value: unknown): value is PatternRun {
  if (!value || typeof value !== "object") return false;
  const r = value as PatternRun;
  if (
    !(r.v === undefined || r.v === 2) ||
    !(typeof r.seed === "number" && r.seed > 0) ||
    !(r.grade >= 1 && r.grade <= 8) ||
    !DIFFICULTIES.includes(r.difficulty) ||
    !Number.isInteger(r.index) ||
    !(r.endless === true
      ? r.index >= 0 && r.completed === outOfLives(r.errors) && r.errors <= ENDLESS_LIVES && r.world === undefined
      : r.endless === undefined &&
        Number.isInteger(r.world) &&
        r.world! >= 0 &&
        r.world! < WORLDS.length &&
        r.index >= 0 &&
        r.index <= TASKS_PER_WORLD &&
        r.completed === (r.index === TASKS_PER_WORLD)) ||
    !Array.isArray(r.selected) ||
    !(r.errors >= 0 && r.errors <= r.attempts) ||
    !(r.clean >= 0 && r.clean <= r.index)
  )
    return false;
  // An endless run ends on a wrong check, with that answer still on the board.
  if (r.completed) return r.endless === true ? !r.solved : !r.solved && r.picked === -1 && r.selected.length === 0;
  const t = currentTask(r)!;
  if (r.selected.length > 3 || r.selected.some((s) => s < 0 || s >= t.options.length)) return false;
  return !r.solved || correct(t, r.picked, r.selected);
}

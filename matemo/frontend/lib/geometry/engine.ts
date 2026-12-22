import { ENDLESS_LIVES, lapSeed, outOfLives } from "../endless";
import { createRandom, mixSeed } from "../random";
import { classicFigure, gridRight, recipe, textId, type GridSpec, type Prim, type Slot, type Stone, type Text } from "./content";

/**
 * Geometri Kalesi: four rooms of five tasks; a round is one room's five (the endless round goes through all twenty).
 * The courtyard asks for the one stone (or answer) a description fits, the bridge for stones laid in its slots in order,
 * the mirror tower for cells lit on a grid (symmetry, a route, a rectangle, a reflection, a view), the crown hall for a
 * measure (a count, a perimeter, an area, an angle, a volume).
 *
 * Since 9 December 2026 each grade has its own castle after the 2024 programme, a step harder by difficulty
 * (lib/geometry/content.ts); a run saved before (no `v`) still plays the Kotlin app's tasks (`classicTasks`), shown
 * through the same board.
 *
 * Texts come out as keys with values (under `geometry.`).
 */

export const SHAPES = ["circle", "triangle", "square", "rectangle", "pentagon", "hexagon", "rhombus", "parallelogram", "trapezoid", "octagon"] as const;
export type Shape = (typeof SHAPES)[number];
export const SIDES: Record<Shape, number> = {
  circle: 0,
  triangle: 3,
  square: 4,
  rectangle: 4,
  pentagon: 5,
  hexagon: 6,
  rhombus: 4,
  parallelogram: 4,
  trapezoid: 4,
  octagon: 8,
};
export const ROOMS = ["courtyard", "bridge", "mirror", "crown"] as const;
export type Room = (typeof ROOMS)[number];
export const TASKS_PER_ROOM = 5;
export const TASKS = ROOMS.length * TASKS_PER_ROOM;
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export type { Mode } from "./content";
import type { Mode } from "./content";
export type MeasureKind = "edges" | "vertices" | "perimeter" | "area" | "triangle_area" | "angle";

/** The Kotlin app's tasks, which a run saved before the grade's own castle still plays. */
export interface ClassicTask {
  mode: Mode;
  /** The shape to find, the first stone, or the shape measured. */
  target: Shape;
  /** Four stones to choose from (find and build). */
  options: Shape[];
  /** The bridge's silhouettes, in order. */
  pieces: Shape[];
  /** The window: rows × columns, the left half's lit tiles as bits (row × half + column). */
  grid: number;
  left: number;
  kind: MeasureKind | null;
  width: number;
  height: number;
  answer: number;
  max: number;
  step: number;
}

/** The shapes a grade may meet, capped by the difficulty (4, 6, all ten). */
export function available(difficulty: Difficulty, grade: number): Shape[] {
  const g = Math.min(8, Math.max(1, grade));
  const shapes = g <= 2 ? SHAPES.slice(0, 4) : g <= 4 ? SHAPES.slice(0, 6) : [...SHAPES];
  return shapes.slice(0, [4, 6, 10][difficulty]);
}

/**
 * The castle's twenty tasks. `focus` is the shape the child last got wrong (the Kotlin app's weak shape): when the
 * pool has it, it comes first, so the castle opens on it.
 */
export function classicTasks(seed: number, grade: number, difficulty: Difficulty, focus: Shape | null = null): ClassicTask[] {
  const r = createRandom(mixSeed(seed, grade, difficulty));
  const pool = available(difficulty, grade);
  const priorities = focus && pool.includes(focus) ? [focus, ...r.shuffle(pool.filter((s) => s !== focus))] : r.shuffle(pool);
  const target = (i: number) => priorities[i % priorities.length];
  const picks = (needed: Shape[]) => {
    const a = [...new Set(needed)];
    return r.shuffle([...a, ...r.shuffle(pool.filter((s) => !a.includes(s))).slice(0, Math.max(0, 4 - a.length))]);
  };
  const base = { pieces: [] as Shape[], options: [] as Shape[], grid: 4, left: 0, kind: null, width: 0, height: 0, answer: 0, max: 0, step: 1 };

  const shape = (mode: "find" | "build", index: number): ClassicTask => {
    const chosen = target(index);
    const count = difficulty === 0 ? (grade <= 2 ? 1 : 2) : difficulty === 1 ? 2 : grade <= 2 ? 2 : 3;
    const pieces = mode === "build" ? [chosen, ...r.shuffle(pool.filter((s) => s !== chosen)).slice(0, count - 1)] : [];
    return { ...base, mode, target: chosen, pieces, options: picks(pieces.length ? pieces : [chosen]) };
  };
  const mirror = (index: number): ClassicTask => {
    const grid = grade >= 5 && difficulty === 2 ? 6 : 4;
    const cells = grid * (grid / 2);
    const count = Math.min(cells - 1, difficulty === 0 ? 1 + (index % 2) : difficulty === 1 ? 2 + (index % 3) : 3 + (index % 4));
    const left = r
      .shuffle(Array.from({ length: cells }, (_, i) => i))
      .slice(0, count)
      .reduce((bits, cell) => bits | (1 << cell), 0);
    return { ...base, mode: "mirror", target: "square", grid, left };
  };
  const measure = (index: number): ClassicTask => {
    const kind: MeasureKind =
      grade <= 2 ? "edges" : grade === 3 ? "vertices" : grade === 4 ? "perimeter" : grade === 5 ? (index % 4 === 0 ? "perimeter" : "area") : (["angle", "triangle_area", "perimeter"] as const)[index % 3];
    const width = grade <= 5 ? r.int(2, 7) : r.int(3, 11);
    const height = grade <= 5 ? r.int(2, 7) : r.int(3, 10);
    const sided = pool.filter((s) => SIDES[s] > 0);
    const shapeOf: Shape = kind === "edges" || kind === "vertices" ? sided[r.int(0, sided.length)] : kind === "triangle_area" ? "triangle" : "rectangle";
    const angles = [30, 45, 60, 90, 120, 135, 150];
    const angle = angles[r.int(0, angles.length)];
    const answer =
      kind === "edges" || kind === "vertices" ? SIDES[shapeOf] : kind === "perimeter" ? 2 * (width + height) : kind === "angle" ? angle : width * height;
    return {
      ...base,
      mode: "measure",
      target: shapeOf,
      kind,
      width,
      height,
      answer,
      max: kind === "angle" ? 180 : Math.min(220, Math.max(answer + 10, 30)),
      step: kind === "angle" ? 15 : 1,
    };
  };

  // The Kotlin order: draws from the one generator in this sequence.
  return [
    shape("find", 0),
    shape("find", 1),
    measure(2),
    shape("find", 3),
    shape("find", 4),
    shape("build", 5),
    shape("build", 6),
    shape("build", 7),
    measure(8),
    shape("build", 9),
    mirror(0),
    mirror(1),
    mirror(2),
    mirror(3),
    mirror(4),
    shape("find", 15),
    measure(16),
    shape("build", 17),
    measure(18),
    mirror(5),
  ];
}

/** The right half that mirrors the left across the middle line. */
export function mirrored(left: number, grid: number): number {
  const half = grid / 2;
  let mask = 0;
  for (let row = 0; row < grid; row++)
    for (let col = 0; col < half; col++) if (left & (1 << (row * half + col))) mask |= 1 << (row * half + (half - col - 1));
  return mask;
}

/** The prompt of a task. */
export function prompt(t: ClassicTask): Text {
  if (t.mode === "find") return { key: `find.${t.target}` };
  if (t.mode === "build") return { key: "build.ask" };
  if (t.mode === "mirror") return { key: "mirror.ask" };
  return { key: `measure.${t.kind}`, vars: { w: t.width, h: t.height, base: 2 * t.width } };
}

export function explanation(t: ClassicTask): Text {
  if (t.mode === "mirror") return { key: "mirror.explain" };
  if (t.mode === "measure") {
    if (t.kind === "edges" || t.kind === "vertices") return { key: "measure.explain.sides", vars: { shape: { key: `shape.${t.target}` }, n: SIDES[t.target] } };
    if (t.kind === "angle") return { key: `measure.explain.angle.${t.answer < 90 ? "acute" : t.answer === 90 ? "right" : "obtuse"}`, vars: { n: t.answer } };
    return { key: `measure.explain.${t.kind}`, vars: { w: t.width, h: t.height, base: 2 * t.width, n: t.answer } };
  }
  return ["circle", "square", "rectangle", "rhombus", "parallelogram", "trapezoid"].includes(t.target)
    ? { key: `explain.${t.target}` }
    : { key: "explain.sides", vars: { shape: { key: `shape.${t.target}` }, n: SIDES[t.target] } };
}

export type { Text };

/** A task as the board shows it, whichever castle it comes from. */
export interface Task {
  mode: Mode;
  ask: Text;
  /** The hint. */
  way: Text;
  explain: Text;
  figure: Prim[];
  /** Stones to pick (find) or lay (build). */
  options: Stone[];
  /** The stone to pick (find). */
  right: number;
  /** The bridge's slots, in order (build). */
  slots: Slot[];
  grid: GridSpec | null;
  answer: number;
  max: number;
  step: number;
  jump: number;
  unit: Text | null;
  /** A classic task's stones lie turned on the shelf. */
  turns: number[];
}

const blank = (mode: Mode): Task => ({
  mode,
  ask: { key: "" },
  way: { key: "" },
  explain: { key: "" },
  figure: [],
  options: [],
  right: -1,
  slots: [],
  grid: null,
  answer: 0,
  max: 0,
  step: 1,
  jump: 5,
  unit: null,
  turns: [],
});

/** A classic task through the board: its shapes as stones, its window as a grid. */
export function fromClassic(c: ClassicTask, turnOf: (shape: Shape) => number = () => 0): Task {
  const base = { ...blank(c.mode), ask: prompt(c), explain: explanation(c) };
  if (c.mode === "find" || c.mode === "build") {
    const options: Stone[] = c.options.map((shape) => ({ k: "flat", shape }));
    const slots = c.pieces.map((p): Slot => ({ clue: { k: "flat", shape: p }, accept: [c.options.indexOf(p)] }));
    return { ...base, way: { key: `hint.${c.mode}` }, options, right: c.mode === "find" ? c.options.indexOf(c.target) : -1, slots, turns: c.options.map(turnOf) };
  }
  if (c.mode === "mirror") {
    const half = c.grid / 2;
    const cells = (mask: number, offset: number) => {
      const out: number[] = [];
      for (let row = 0; row < c.grid; row++) for (let col = 0; col < half; col++) if (mask & (1 << (row * half + col))) out.push(row * c.grid + offset + col);
      return out;
    };
    const locked: number[] = [];
    for (let row = 0; row < c.grid; row++) for (let col = 0; col < half; col++) locked.push(row * c.grid + col);
    return {
      ...base,
      way: { key: "hint.mirror" },
      grid: { cols: c.grid, rows: c.grid, given: cells(c.left, 0), locked, axes: { x: half }, marks: [], coords: false, rule: { k: "exact", cells: cells(mirrored(c.left, c.grid), half) } },
    };
  }
  const { figure, unit } = classicFigure(c.kind!, c.target, c.width, c.height, c.answer);
  return { ...base, way: { key: `hint.measure.${c.kind}` }, figure, unit, answer: c.answer, max: c.max, step: c.step, jump: c.step === 1 ? 5 : c.step * 2 };
}

/** Whether a task can be played and answered one way. */
export function wellFormed(t: Task): boolean {
  if (!t.ask.key || !t.way.key || !t.explain.key) return false;
  const unique = new Set(t.options.map((o) => textId(o))).size === t.options.length;
  if (t.mode === "find") return t.options.length >= 2 && unique && t.right >= 0 && t.right < t.options.length;
  if (t.mode === "build")
    return (
      t.options.length >= 2 &&
      unique &&
      t.slots.length >= 1 &&
      t.slots.every((s) => s.accept.length > 0 && s.accept.length < t.options.length && s.accept.every((i) => i >= 0 && i < t.options.length))
    );
  if (t.mode === "mirror") {
    const g = t.grid;
    if (!g) return false;
    const size = g.cols * g.rows;
    const fixed = new Set([...g.given, ...g.locked]);
    if ([...g.given, ...g.locked].some((x) => x < 0 || x >= size)) return false;
    if (g.rule.k === "exact") return g.rule.cells.length > 0 && g.rule.cells.every((x) => x >= 0 && x < size && !fixed.has(x)) && !gridRight(g, []);
    return (g.rule.area ?? 1) > 0 && (g.rule.area ?? 0) <= size;
  }
  return Number.isInteger(t.answer) && t.answer > 0 && t.answer <= t.max && t.answer % t.step === 0 && t.unit !== null;
}

/** What makes two tasks the same one, whatever their stones' turns. */
function specId(t: Task) {
  const plain = (s: Stone) => (s.k === "flat" ? { k: s.k, shape: s.shape } : s.k === "angle" ? { k: s.k, kind: Math.sign(s.deg - 90) } : s);
  return textId([
    t.ask,
    t.mode === "find" ? plain(t.options[t.right]) : null,
    t.slots.map((s) => ("k" in s.clue ? plain(s.clue as Stone) : s.clue)),
    t.grid ? [t.grid.given, t.grid.rule, t.grid.marks] : null,
    t.mode === "measure" ? [t.answer, t.figure.length] : null,
  ]);
}

export function fromSpec(spec: ReturnType<typeof recipe>): Task {
  return {
    ...blank(spec.mode),
    ask: spec.ask,
    way: spec.way,
    explain: spec.explain,
    figure: spec.figure ?? [],
    options: spec.options ?? [],
    right: spec.right ?? -1,
    slots: spec.slots ?? [],
    grid: spec.grid ?? null,
    answer: spec.answer ?? 0,
    max: spec.max ?? 0,
    step: spec.step ?? 1,
    jump: spec.jump ?? 5,
    unit: spec.unit ?? null,
  };
}

/**
 * The grade's task at a place among the twenty (rooms of five in order). A room's five come one after another, each
 * on its own seed, each a different task from those before it when it can be.
 */
export function task(seed: number, grade: number, difficulty: Difficulty, index: number): Task {
  const room = ROOMS[roomOf(index)];
  const number = index % TASKS_PER_ROOM;
  const g = Math.min(8, Math.max(1, grade));
  const seen = new Set<string>();
  let out = blank("find");
  for (let k = 0; k <= number; k++) {
    const r = createRandom(mixSeed(seed, index - number + k + 1, g, difficulty, 2));
    for (let tries = 0; ; tries++) {
      const t = fromSpec(recipe(room, g, difficulty, r, k));
      const id = specId(t);
      if ((wellFormed(t) && !seen.has(id)) || tries >= 40) {
        seen.add(id);
        out = t;
        break;
      }
    }
  }
  return out;
}

export interface GeometryRun {
  seed: number;
  grade: number;
  difficulty: Difficulty;
  index: number;
  /** The grade's castle (since 9 December 2026); a run without it plays the classic tasks. */
  v?: 2;
  /** The stone picked right (find), the stones laid in the slots (build), by their place on the shelf. */
  picks?: number[];
  /** The cells lit on the grid. */
  lit?: number[];
  /** Classic: the stone tapped right (find). */
  selected: Shape | null;
  /** Classic: the stones laid in the bridge, in order. */
  placed: Shape[];
  /** Classic: the right half of the window as the child lit it. */
  mask: number;
  measure: number;
  solved: boolean;
  attempts: number;
  errors: number;
  hints: number;
  /** Tasks right on the first try with no hint. */
  clean: number;
  hadError: boolean;
  usedHint: boolean;
  completed: boolean;
  /** Classic: the weak shape when the castle began (kept in the run, so a resumed castle has the same tasks). */
  focus?: Shape | null;
  /**
   * The room a round plays, 0-3 (Selim, 7 December 2026: a round of one room, as Zaman Kulesi's worlds; twenty tasks in
   * one go were too many). An endless run has none, it goes through all four.
   */
  room?: number;
  /**
   * The difficulty's endless round (lib/board.ts): the twenty tasks again and again, each lap on a seed of its own;
   * `index` keeps counting (it is the right answers). Every wrong stone, grid or measure costs a life, hints cost
   * nothing; the third ends it.
   */
  endless?: boolean;
}

function fresh(seed: number, grade: number, difficulty: Difficulty, focus: Shape | null, room?: number): GeometryRun {
  return {
    seed,
    grade: Math.min(8, Math.max(1, grade)),
    difficulty,
    v: 2,
    picks: [],
    lit: [],
    focus,
    index: 0,
    selected: null,
    placed: [],
    mask: 0,
    measure: 0,
    solved: false,
    attempts: 0,
    errors: 0,
    hints: 0,
    clean: 0,
    hadError: false,
    usedHint: false,
    completed: false,
    ...(room === undefined ? {} : { room }),
  };
}

/** A round: the room's five tasks. */
export function begin(seed: number, grade: number, difficulty: Difficulty, room: number, focus: Shape | null = null): GeometryRun {
  return fresh(seed, grade, difficulty, focus, Math.min(ROOMS.length - 1, Math.max(0, Math.floor(room))));
}

export function beginEndless(seed: number, grade: number, difficulty: Difficulty, focus: Shape | null = null): GeometryRun {
  return { ...fresh(seed, grade, difficulty, focus), endless: true };
}

/** The task's place among the castle's twenty: a round's within its room; an endless run goes round the twenty again. */
export const lapIndex = (run: Pick<GeometryRun, "index" | "endless" | "room">) => (run.endless ? run.index % TASKS : (run.room ?? 0) * TASKS_PER_ROOM + run.index);
/** The room of a place among the twenty (`lapIndex`). */
export const roomOf = (index: number) => Math.floor((index % TASKS) / TASKS_PER_ROOM);

function classicAt(run: GeometryRun): ClassicTask | null {
  if (run.completed || (!run.endless && run.index >= TASKS_PER_ROOM)) return null;
  const lap = run.endless ? Math.floor(run.index / TASKS) : 0;
  return classicTasks(lapSeed(run.seed, lap), run.grade, run.difficulty, run.focus ?? null)[lapIndex(run)];
}

export const currentTask = (run: GeometryRun): Task | null => {
  if (run.completed || (!run.endless && run.index >= TASKS_PER_ROOM)) return null;
  if (run.v !== 2) {
    const c = classicAt(run);
    return c && fromClassic(c, (shape) => turn(run, shape));
  }
  const lap = run.endless ? Math.floor(run.index / TASKS) : 0;
  return task(lapSeed(run.seed, lap), run.grade, run.difficulty, lapIndex(run));
};

/** The stones on the slots or the one picked, by their place on the shelf. */
export function picksOf(run: GeometryRun): number[] {
  if (run.v === 2) return run.picks ?? [];
  const c = classicAt(run);
  if (!c) return [];
  return c.mode === "find" ? (run.selected ? [c.options.indexOf(run.selected)] : []) : run.placed.map((s) => c.options.indexOf(s));
}

/** The cells lit on the grid. */
export function litOf(run: GeometryRun): number[] {
  if (run.v === 2) return run.lit ?? [];
  const c = classicAt(run);
  if (!c || c.mode !== "mirror") return [];
  const half = c.grid / 2;
  const out: number[] = [];
  for (let row = 0; row < c.grid; row++) for (let col = 0; col < half; col++) if (run.mask & (1 << (row * half + col))) out.push(row * c.grid + half + col);
  return out;
}

/**
 * The shape behind a wrong answer, to come first in the next classic castle (Kotlin: noteWeakShape): the one to pick,
 * or the one the slot wanted. None for the grid and the measure, or when it is no classic shape.
 */
export function missed(before: GeometryRun, after: GeometryRun): Shape | null {
  if (after.errors <= before.errors) return null;
  const t = currentTask(before);
  if (!t || (t.mode !== "find" && t.mode !== "build")) return null;
  const at = t.mode === "find" ? t.right : t.slots[picksOf(before).length]?.accept[0];
  const stone = at === undefined ? undefined : t.options[at];
  return stone?.k === "flat" && (SHAPES as readonly string[]).includes(stone.shape) ? (stone.shape as Shape) : null;
}

function judged(run: GeometryRun, right: boolean): GeometryRun {
  const errors = run.errors + (right ? 0 : 1);
  return {
    ...run,
    attempts: run.attempts + 1,
    errors,
    hadError: run.hadError || !right,
    completed: run.endless === true && outOfLives(errors),
  };
}

/** A stone tapped (by its place on the shelf): in the courtyard it is the answer; on the bridge it goes into the next slot, if it fits. */
export function choose(run: GeometryRun, option: number): GeometryRun {
  if (run.v !== 2) {
    const c = classicAt(run);
    const shape = c?.options[option];
    return shape ? classicPick(run, shape) : run;
  }
  const t = currentTask(run);
  if (!t || run.solved || !Number.isInteger(option) || option < 0 || option >= t.options.length) return run;
  const picks = run.picks ?? [];
  if (t.mode === "find") return option === t.right ? { ...judged(run, true), picks: [option], solved: true } : judged(run, false);
  if (t.mode !== "build") return run;
  if (!t.slots[picks.length]?.accept.includes(option)) return judged(run, false);
  const next = [...picks, option];
  return { ...judged(run, true), picks: next, solved: next.length === t.slots.length };
}

function classicPick(run: GeometryRun, shape: Shape): GeometryRun {
  const t = classicAt(run);
  if (!t || run.solved || !t.options.includes(shape)) return run;
  if (t.mode === "find") {
    const right = shape === t.target;
    return right ? { ...judged(run, true), selected: shape, solved: true } : judged(run, false);
  }
  if (t.mode !== "build") return run;
  const right = t.pieces[run.placed.length] === shape;
  if (!right) return judged(run, false);
  const placed = [...run.placed, shape];
  return { ...judged(run, true), placed, solved: placed.length === t.pieces.length };
}

/** One cell of the grid on or off (not the pattern's own, nor a mark's). */
export function light(run: GeometryRun, cell: number): GeometryRun {
  const t = currentTask(run);
  const g = t?.grid;
  if (!g || run.solved || !Number.isInteger(cell) || cell < 0 || cell >= g.cols * g.rows || g.locked.includes(cell) || g.given.includes(cell)) return run;
  if (run.v !== 2) {
    const half = g.cols / 2;
    return { ...run, mask: run.mask ^ (1 << (Math.floor(cell / g.cols) * half + (cell % g.cols) - half)) };
  }
  const lit = run.lit ?? [];
  return { ...run, lit: lit.includes(cell) ? lit.filter((x) => x !== cell) : [...lit, cell].sort((a, b) => a - b) };
}

export function setMeasure(run: GeometryRun, value: number): GeometryRun {
  const t = currentTask(run);
  if (!t || t.mode !== "measure" || run.solved) return run;
  const v = Math.min(t.max, Math.max(0, Math.round(value / t.step) * t.step));
  return v === run.measure ? run : { ...run, measure: v };
}

/** "Check" on the grid or the measure. */
export function check(run: GeometryRun): GeometryRun {
  const t = currentTask(run);
  if (!t || run.solved || (t.mode !== "mirror" && t.mode !== "measure")) return run;
  const right = t.mode === "mirror" ? gridRight(t.grid!, litOf(run)) : run.measure === t.answer;
  return right ? { ...judged(run, true), solved: true } : judged(run, false);
}

export const hint = (run: GeometryRun): GeometryRun => (run.solved || run.usedHint || run.completed ? run : { ...run, hints: run.hints + 1, usedHint: true });

export function advance(run: GeometryRun): GeometryRun {
  if (!run.solved || run.completed) return run;
  const index = run.index + 1;
  return {
    ...run,
    index,
    selected: null,
    placed: [],
    mask: 0,
    ...(run.v === 2 ? { picks: [], lit: [] } : {}),
    measure: 0,
    solved: false,
    clean: run.clean + (!run.hadError && !run.usedHint ? 1 : 0),
    hadError: false,
    usedHint: false,
    completed: !run.endless && index === TASKS_PER_ROOM,
  };
}

/** Stars by the room's five tasks right first time with no hint: 4+ → 3, 3 → 2, else 1. */
export function stars(run: GeometryRun): number {
  if (!run.completed || run.endless) return 0;
  return run.clean >= 4 ? 3 : run.clean >= 3 ? 2 : 1;
}

/** As the Kotlin app's statistics: right answers out of all, out of 100. An endless run's: its right answers. */
export const score = (run: GeometryRun) =>
  run.endless ? run.index : run.attempts === 0 ? 0 : Math.round(((run.attempts - run.errors) * 100) / run.attempts);

/** How a classic stone lies on the shelf: turned by 45° steps above the first difficulty, as in the Kotlin app. */
export function turn(run: Pick<GeometryRun, "difficulty" | "index" | "endless" | "room">, shape: Shape): number {
  if (run.difficulty === 0) return 0;
  const at = lapIndex(run);
  return ((roomOf(at) * 3 + (at % TASKS_PER_ROOM) + SHAPES.indexOf(shape)) % 4) * 45;
}

const ints = (xs: unknown) => Array.isArray(xs) && xs.every((x) => Number.isInteger(x) && x >= 0);

export function isValid(value: unknown): value is GeometryRun {
  if (!value || typeof value !== "object") return false;
  const r = value as GeometryRun;
  if (
    !(typeof r.seed === "number" && r.seed > 0) ||
    !(Number.isInteger(r.grade) && r.grade >= 1 && r.grade <= 8) ||
    !DIFFICULTIES.includes(r.difficulty) ||
    !(r.focus == null || SHAPES.includes(r.focus)) ||
    !(Number.isInteger(r.index) && r.index >= 0) ||
    !(r.attempts >= 0 && r.errors >= 0 && r.errors <= r.attempts && r.hints >= 0) ||
    !(r.clean >= 0 && r.clean <= r.index) ||
    !Array.isArray(r.placed) ||
    !Number.isInteger(r.mask) ||
    !Number.isInteger(r.measure) ||
    typeof r.solved !== "boolean" ||
    typeof r.completed !== "boolean" ||
    !(r.v === undefined ? r.picks === undefined && r.lit === undefined : r.v === 2 && ints(r.picks) && ints(r.lit) && r.selected === null && r.placed.length === 0 && r.mask === 0) ||
    !(r.endless === true
      ? r.errors <= ENDLESS_LIVES && r.completed === outOfLives(r.errors) && r.room === undefined
      : r.endless === undefined &&
        Number.isInteger(r.room) &&
        r.room! >= 0 &&
        r.room! < ROOMS.length &&
        r.index <= TASKS_PER_ROOM &&
        r.completed === (r.index === TASKS_PER_ROOM))
  )
    return false;
  // An endless run ends on a wrong move, with the task as it stood.
  if (r.endless && r.completed) return !r.solved;
  const t = currentTask(r);
  const picks = picksOf(r);
  const lit = litOf(r);
  if (!t) return !r.solved && picks.length === 0 && lit.length === 0;
  if (r.v !== 2) {
    const c = classicAt(r)!;
    if (c.mode === "build") {
      if (r.placed.length > c.pieces.length || r.placed.some((s, i) => s !== c.pieces[i])) return false;
    } else if (r.placed.length) return false;
    if (c.mode === "mirror") {
      if (r.mask < 0 || r.mask >= 1 << (c.grid * (c.grid / 2))) return false;
    } else if (r.mask !== 0) return false;
    if (c.mode !== "find" && r.selected !== null) return false;
  }
  if (t.mode === "find") {
    if (picks.length > 1 || (picks.length === 1 && picks[0] !== t.right) || picks.length !== (r.solved ? 1 : 0)) return false;
  } else if (t.mode === "build") {
    if (picks.length > t.slots.length || picks.some((p, i) => !t.slots[i].accept.includes(p))) return false;
  } else if (picks.length) return false;
  if (t.mode === "mirror") {
    const g = t.grid!;
    if (lit.some((x) => x >= g.cols * g.rows || g.locked.includes(x) || g.given.includes(x)) || new Set(lit).size !== lit.length) return false;
  } else if (lit.length) return false;
  if (t.mode === "measure") {
    if (r.measure < 0 || r.measure > t.max || r.measure % t.step !== 0) return false;
  } else if (r.measure !== 0) return false;
  if (!r.solved) return true;
  if (t.mode === "build") return picks.length === t.slots.length;
  if (t.mode === "mirror") return gridRight(t.grid!, lit);
  if (t.mode === "measure") return r.measure === t.answer;
  return true;
}

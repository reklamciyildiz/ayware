import { ENDLESS_LIVES, lapSeed, outOfLives } from "../endless";
import { createRandom, mixSeed } from "../random";

/**
 * Zaman Kulesi: 25 stops in five worlds of five; a round is one world's five (the endless round goes through all 25). Set the tower clock to a time, read a hidden analogue clock into a
 * digital one, move the train on to its arrival, pick a date on the calendar some days later, put the day's events in
 * order. The grade (from the profile) sets the clock's step and how far things go; the difficulty narrows or widens it.
 * Ported from the Kotlin app's `TimeTowerEngine`: same tasks, steps, ranges and checks. No clock pressure.
 *
 * Texts come out as keys with values (under `time.`); times as "07:45", dates as numbers the page names.
 */
export const WORLDS = ["clock", "read", "train", "calendar", "route"] as const;
export type World = (typeof WORLDS)[number];
export const STOPS = 25;
export const STOPS_PER_WORLD = 5;
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export type { Text } from "./content";
import { recipe, textId, type Event as ContentEvent, type Spec, type Text } from "./content";

export { clock12, handAngle, phrase } from "./content";
export { addDays, clock, dateCode, dateParts, daysInMonth, isDate, isLeap, nextDay, partOfDay, weekday, type DateCode } from "./dates";
import { addDays, clock, DAY, dateCode, daysInMonth, isDate, partOfDay, type DateCode } from "./dates";

export const worldAt = (index: number): World => WORLDS[Math.floor(index / STOPS_PER_WORLD)];

/** The clock's step in minutes. A harder level never opens a later grade's idea. */
export function clockStep(grade: number, difficulty: Difficulty): number {
  if (grade <= 1) return 60;
  if (grade === 2) return difficulty === 0 ? 30 : 15;
  if (grade <= 4) return difficulty === 0 ? 15 : 5;
  if (grade === 5) return difficulty === 2 ? 1 : 5;
  return difficulty === 0 ? 5 : 1;
}

export type Event = ContentEvent;
export interface Task {
  world: World;
  step: number;
  /** The time to set or read, or the train's arrival (may pass midnight). */
  answer: number;
  /** The train's departure. */
  start: number;
  elapsed: number;
  /** How far the train's slider goes past the departure. */
  range: number;
  firstDate: DateCode;
  answerDate: DateCode;
  days: number;
  /** The day's events, shuffled; their names are `time.event.{id}` unless they carry a label. */
  events: Event[];
  /**
   * The grade's own task (`v: 2` runs): what it asks, what helps, the explanation. A run saved before has none and
   * plays the tasks it was made with.
   */
  ask: Text | null;
  way: Text | null;
  explain: Text | null;
  /** The clock world's line under the ask: the time to set, or what it starts from. */
  target: Text | null;
  /** The minutes that are right: of the half day when `twelve`, of the day otherwise. */
  accept: number[];
  twelve: boolean;
  roman: boolean;
  /** The read world's analogue clock; -1 none. */
  show: number;
  part: boolean;
  /** A question answered by picking one of these. */
  choices: Text[];
  right: number;
  /** The train's journey as written; none when it is to be worked out. */
  trip: Text | null;
}

const blank = (world: World, step: number): Task => ({
  world,
  step,
  answer: -1,
  start: -1,
  elapsed: 0,
  range: 0,
  firstDate: 0,
  answerDate: 0,
  days: 0,
  events: [],
  ask: null,
  way: null,
  explain: null,
  target: null,
  accept: [],
  twelve: false,
  roman: false,
  show: -1,
  part: false,
  choices: [],
  right: -1,
  trip: null,
});

/** Whether a task is answered by picking one of its choices. */
export const isChoice = (t: Task) => t.choices.length > 0;

function fromSpec(world: World, s: Spec): Task {
  const t = { ...blank(world, s.step ?? 1), ask: s.ask, way: s.way, explain: s.explain };
  if (world === "clock" || world === "read") {
    if (s.choices) return { ...t, show: s.show ?? -1, part: s.part ?? false, choices: s.choices, right: s.right ?? -1 };
    const accept = s.accept ?? [];
    return { ...t, answer: accept[0], accept, twelve: s.twelve ?? false, roman: s.roman ?? false, target: s.target ?? null, show: s.show ?? -1, part: s.part ?? false };
  }
  if (world === "train") {
    const start = s.start ?? 0;
    const elapsed = s.elapsed ?? 0;
    return { ...t, start, elapsed, answer: start + elapsed, range: s.range ?? elapsed, trip: s.trip ?? null };
  }
  if (world === "calendar") {
    const first = s.firstDate ?? 0;
    return { ...t, firstDate: first, days: s.days ?? 0, answerDate: addDays(first, s.days ?? 0) };
  }
  return { ...t, events: s.events ?? [] };
}

/** A task the page can show and the child can answer. */
export function wellFormed(t: Task): boolean {
  if (!t.ask || !t.way || !t.explain) return false;
  if (t.world === "clock" || t.world === "read") {
    if (isChoice(t)) {
      const ids = new Set(t.choices.map(textId));
      return t.choices.length >= 3 && ids.size === t.choices.length && t.right >= 0 && t.right < t.choices.length && t.show >= 0;
    }
    const span = t.twelve ? 720 : DAY;
    return t.accept.length > 0 && t.accept.every((m) => Number.isInteger(m) && m >= 0 && m < span && m % t.step === 0);
  }
  if (t.world === "train")
    return t.elapsed > 0 && t.elapsed % t.step === 0 && t.start % t.step === 0 && t.range > t.elapsed && t.range % t.step === 0 && t.start >= 0 && t.start < DAY;
  if (t.world === "calendar") return isDate(t.firstDate) && isDate(t.answerDate) && t.days !== 0;
  const keys = new Set(t.events.map((e) => e.minute));
  return t.events.length >= 3 && keys.size === t.events.length && t.events.every((e) => e.label);
}

/**
 * What a task asks, whatever order its choices and events were shuffled into: the same clock with its choices in
 * another order is the same question (a round showed 6:45 twice before, 10 December 2026).
 */
export const specId = (t: Task) =>
  JSON.stringify([
    t.ask,
    t.target,
    t.show,
    t.accept,
    t.choices.map(textId).sort(),
    t.start,
    t.elapsed,
    t.firstDate,
    t.days,
    t.events.map((e) => JSON.stringify([e.minute, e.label])).sort(),
  ]);

/**
 * The grade's task at `index`: the world's five come one after another from the round's seed, each different from
 * the ones before it.
 */
export function task(seed: number, grade: number, difficulty: Difficulty, index: number): Task {
  const world = worldAt(index);
  const number = index % STOPS_PER_WORLD;
  const g = Math.min(8, Math.max(1, grade));
  const seen = new Set<string>();
  let out = blank(world, 1);
  for (let k = 0; k <= number; k++) {
    const r = createRandom(mixSeed(seed, index - number + k + 1, g, difficulty, 2));
    for (let tries = 0; ; tries++) {
      const t = fromSpec(world, recipe(world, g, difficulty, r, k));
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

/** The Kotlin app's tasks, which a run saved before the grade's own tasks still plays. */
export function classicTask(seed: number, grade: number, difficulty: Difficulty, index: number): Task {
  const r = createRandom(mixSeed(seed, index + 1, grade, difficulty));
  const world = worldAt(index);
  const step = clockStep(grade, difficulty);
  const number = index % STOPS_PER_WORLD;
  const base: Task = blank(world, step);
  if (world === "clock" || world === "read") {
    const hour = grade <= 2 ? r.int(7, 20) : r.int(5, 23);
    return { ...base, answer: hour * 60 + r.int(0, 60 / step) * step };
  }
  if (world === "train") {
    const unit = grade <= 2 ? (grade === 1 ? 60 : difficulty === 0 ? 30 : 15) : step;
    const maxTicks = grade <= 1 ? 2 : grade === 2 ? 5 : grade <= 4 ? 12 : unit === 1 ? 100 : 20;
    const elapsed = r.int(1, maxTicks + 1) * unit;
    const hour = grade >= 5 && number % 2 === 1 ? r.int(21, 24) : r.int(6, 18);
    const start = hour * 60 + r.int(0, 60 / unit) * unit;
    return { ...base, step: unit, answer: start + elapsed, start, elapsed, range: Math.floor((elapsed + unit * 6) / unit) * unit };
  }
  if (world === "calendar") {
    const years = [2024, 2025, 2026, 2027, 2028, 2029, 2030, 2032];
    const y = years[r.int(0, years.length)];
    const m = number === 2 && grade >= 3 ? 2 : r.int(1, 13);
    const d = grade <= 2 ? r.int(2, 21) : r.int(10, daysInMonth(y, m) + 1);
    const days = grade <= 1 ? r.int(1, 4) : grade === 2 ? r.int(1, 8) : grade === 3 ? r.int(3, 15) : grade === 4 ? r.int(5, 23) : r.int(12, 51);
    const firstDate = dateCode(y, m, d);
    return { ...base, firstDate, answerDate: addDays(firstDate, days), days };
  }
  const count = grade <= 2 ? 3 : grade <= 4 ? 4 : 5;
  const spacing = grade <= 1 ? 120 : grade === 2 ? 60 : grade === 3 ? 30 : grade === 4 ? 20 : 15;
  const start = r.int(6, 9) * 60;
  const events = Array.from({ length: count }, (_, id) => ({
    id,
    minute: start + id * spacing + (grade <= 2 ? 0 : r.int(0, 4) * (grade <= 4 ? 5 : 1)),
  }));
  return { ...base, events: r.shuffle(events) };
}

export const correctOrder = (t: Task) => [...t.events].sort((a, b) => a.minute - b.minute).map((e) => e.id);

/** Whether the clock's hands or digits stand on a right time. */
const onTime = (t: Task, minute: number) => (t.accept.length === 0 ? minute === t.answer : t.accept.includes(t.twelve ? minute % 720 : minute));

/**
 * Where the hands or the train start: the clock two steps and an hour before the answer (never on a right time), the
 * train at departure; a question with choices has no hands to move.
 */
export function initialMinute(t: Task): number {
  if (t.world === "clock" || t.world === "read") {
    if (isChoice(t)) return -1;
    for (let k = 0; k < 12; k++) {
      const m = (((t.answer - 60 - t.step * (2 + k)) % DAY) + DAY) % DAY;
      if (!onTime(t, m)) return m;
    }
    return 0;
  }
  return t.world === "train" ? t.start : -1;
}

/** What the child explains in the right box, and the hint. */
export function explanation(t: Task): Text {
  if (t.explain) return t.explain;
  if (t.world === "clock" || t.world === "read") return { key: `explain.${t.world}`, vars: { time: clock(t.answer) } };
  if (t.world === "train")
    return { key: "explain.train", vars: { n: t.elapsed, h: Math.floor(t.elapsed / 60), m: t.elapsed % 60, time: clock(t.answer) } };
  if (t.world === "calendar") return { key: "explain.calendar", vars: { n: t.days } };
  return { key: "explain.route" };
}

export interface TimeRun {
  seed: number;
  grade: number;
  difficulty: Difficulty;
  index: number;
  /** The clock's or the train's position. */
  cursor: number;
  date: DateCode;
  route: number[];
  /** The choice picked, -1 none (`v: 2` runs). */
  pick?: number;
  solved: boolean;
  attempts: number;
  errors: number;
  hints: number;
  /** Stops solved with no slip and no hint. */
  clean: number;
  streak: number;
  bestStreak: number;
  hadError: boolean;
  usedHint: boolean;
  completed: boolean;
  /**
   * The world a round plays, 0-4 (Selim, 7 December 2026: 25 tasks in one go were too many, as Sayı Avı's 24): a round
   * is that world's five tasks. An endless run has none, it goes through all five.
   */
  world?: number;
  /**
   * The difficulty's endless round (lib/board.ts): the 25 stops again and again, each lap on a seed of its own;
   * `index` keeps counting (it is the right answers). Every wrong check costs a life, hints cost nothing; the third
   * wrong check ends it.
   */
  endless?: boolean;
  /** 2: the grade's own tasks (lib/time/content.ts). A run saved before has none and plays the Kotlin app's. */
  v?: 2;
}

/** The task at `index`: a round's within its world; in an endless run, the lap's own stop on the lap's seed. */
const taskAt = (run: Pick<TimeRun, "seed" | "grade" | "difficulty" | "world" | "endless" | "v">, index: number) =>
  (run.v === 2 ? task : classicTask)(
    run.endless ? lapSeed(run.seed, Math.floor(index / STOPS)) : run.seed,
    run.grade,
    run.difficulty,
    run.endless ? index % STOPS : (run.world ?? 0) * STOPS_PER_WORLD + index,
  );

/** The stop's place among the 25: a round's within its world; an endless run goes round the 25 again. */
export const lapIndex = (run: TimeRun) => (run.endless ? run.index % STOPS : (run.world ?? 0) * STOPS_PER_WORLD + run.index);

export const currentTask = (run: TimeRun): Task | null =>
  run.completed || (!run.endless && run.index >= STOPS_PER_WORLD) ? null : taskAt(run, run.index);

function fresh(seed: number, grade: number, difficulty: Difficulty, world?: number): TimeRun {
  const g = Math.min(8, Math.max(1, grade));
  return {
    seed,
    grade: g,
    difficulty,
    index: 0,
    cursor: initialMinute(task(seed, g, difficulty, (world ?? 0) * STOPS_PER_WORLD)),
    date: 0,
    route: [],
    pick: -1,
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
    v: 2,
  };
}

/** A round: the world's five tasks. */
export function begin(seed: number, grade: number, difficulty: Difficulty, world: number): TimeRun {
  return fresh(seed, grade, difficulty, Math.min(WORLDS.length - 1, Math.max(0, Math.floor(world))));
}

export function beginEndless(seed: number, grade: number, difficulty: Difficulty): TimeRun {
  return { ...fresh(seed, grade, difficulty), endless: true };
}

/** The clock's hands moved (to any minute of the day; the step only rounds the buttons). */
export function setCursor(run: TimeRun, minute: number): TimeRun {
  const t = currentTask(run);
  if (!t || run.solved || minute === run.cursor) return run;
  if ((t.world === "clock" || t.world === "read") && isChoice(t)) return run;
  if (t.world === "clock" || t.world === "read") return { ...run, cursor: ((minute % DAY) + DAY) % DAY };
  if (t.world === "train") {
    const at = Math.min(t.start + t.range, Math.max(t.start, t.start + Math.round((minute - t.start) / t.step) * t.step));
    return at === run.cursor ? run : { ...run, cursor: at };
  }
  return run;
}

/** A choice picked (and picked again until it is checked right). */
export function setPick(run: TimeRun, index: number): TimeRun {
  const t = currentTask(run);
  if (!t || !isChoice(t) || run.solved || index === run.pick || !Number.isInteger(index) || index < 0 || index >= t.choices.length) return run;
  return { ...run, pick: index };
}

export function setDate(run: TimeRun, code: DateCode): TimeRun {
  const t = currentTask(run);
  if (!t || t.world !== "calendar" || run.solved || code === run.date || !isDate(code)) return run;
  return { ...run, date: code };
}

export function pushEvent(run: TimeRun, id: number): TimeRun {
  const t = currentTask(run);
  if (!t || t.world !== "route" || run.solved || run.route.includes(id) || !t.events.some((e) => e.id === id)) return run;
  return { ...run, route: [...run.route, id] };
}

export function undoEvent(run: TimeRun): TimeRun {
  return run.solved || run.route.length === 0 ? run : { ...run, route: run.route.slice(0, -1) };
}

/** Whether "check" can be pressed: a date picked, every event placed. */
export function ready(run: TimeRun): boolean {
  const t = currentTask(run);
  if (!t || run.solved) return false;
  if (t.world === "calendar") return run.date !== 0;
  if (t.world === "route") return run.route.length === t.events.length;
  if (isChoice(t)) return (run.pick ?? -1) >= 0;
  return true;
}

export function isRight(run: TimeRun, t: Task): boolean {
  if (t.world === "calendar") return run.date === t.answerDate;
  if (t.world === "route") return run.route.join(",") === correctOrder(t).join(",");
  if (isChoice(t)) return run.pick === t.right;
  return onTime(t, run.cursor);
}

export function check(run: TimeRun): TimeRun {
  const t = currentTask(run);
  if (!t || !ready(run)) return run;
  const right = isRight(run, t);
  const errors = run.errors + (right ? 0 : 1);
  return {
    ...run,
    attempts: run.attempts + 1,
    errors,
    hadError: run.hadError || !right,
    solved: right,
    streak: right ? run.streak : 0,
    completed: run.endless === true && outOfLives(errors),
  };
}

export const hint = (run: TimeRun): TimeRun => (run.solved || run.usedHint || run.completed ? run : { ...run, hints: run.hints + 1, usedHint: true });

export function advance(run: TimeRun): TimeRun {
  if (!run.solved || run.completed) return run;
  const index = run.index + 1;
  const clean = !run.hadError && !run.usedHint;
  const streak = clean ? run.streak + 1 : 0;
  const completed = !run.endless && index === STOPS_PER_WORLD;
  return {
    ...run,
    index,
    cursor: completed ? -1 : initialMinute(taskAt(run, index)),
    date: 0,
    route: [],
    ...(run.v === 2 ? { pick: -1 } : {}),
    solved: false,
    clean: run.clean + (clean ? 1 : 0),
    streak,
    bestStreak: Math.max(run.bestStreak, streak),
    hadError: false,
    usedHint: false,
    completed,
  };
}

/**
 * Stars by the world's five stops solved with no slip and no hint: one slip still gets three, as three of 25 did when
 * a round was the whole tower (the Kotlin app gave three, once, for the first tower).
 */
export function stars(run: TimeRun): number {
  if (!run.completed || run.endless) return 0;
  return run.clean >= 4 ? 3 : run.clean >= 3 ? 2 : 1;
}

/** As the Kotlin app's statistics: clean stops out of 100. An endless run's: its right answers. */
export const score = (run: TimeRun) => (run.endless ? run.index : Math.round((run.clean * 100) / STOPS_PER_WORLD));

export function isValid(value: unknown): value is TimeRun {
  if (!value || typeof value !== "object") return false;
  const r = value as TimeRun;
  if (
    !(typeof r.seed === "number" && r.seed > 0) ||
    !(Number.isInteger(r.grade) && r.grade >= 1 && r.grade <= 8) ||
    !DIFFICULTIES.includes(r.difficulty) ||
    !(Number.isInteger(r.index) && r.index >= 0) ||
    !(r.attempts >= 0 && r.errors >= 0 && r.errors <= r.attempts && r.hints >= 0) ||
    !(r.clean >= 0 && r.clean <= r.index && r.streak >= 0 && r.bestStreak >= r.streak && r.bestStreak <= r.index) ||
    !Array.isArray(r.route) ||
    !(r.v === undefined ? r.pick === undefined : r.v === 2 && Number.isInteger(r.pick) && r.pick! >= -1) ||
    typeof r.solved !== "boolean" ||
    typeof r.completed !== "boolean" ||
    !(r.endless === true
      ? r.errors <= ENDLESS_LIVES && r.completed === outOfLives(r.errors) && r.world === undefined
      : r.endless === undefined &&
        Number.isInteger(r.world) &&
        r.world! >= 0 &&
        r.world! < WORLDS.length &&
        r.index <= STOPS_PER_WORLD &&
        r.completed === (r.index === STOPS_PER_WORLD))
  )
    return false;
  // An endless run ends on a wrong check, with that answer still set.
  if (r.endless && r.completed) return !r.solved;
  const t = currentTask(r);
  if (!t) return !r.solved && r.route.length === 0 && r.date === 0 && (r.pick ?? -1) === -1;
  if (isChoice(t)) return r.cursor === -1 && r.date === 0 && r.route.length === 0 && r.pick! < t.choices.length && (!r.solved || isRight(r, t));
  if ((r.pick ?? -1) !== -1) return false;
  const ids = new Set(r.route);
  if (ids.size !== r.route.length || r.route.some((id) => !t.events.some((e) => e.id === id))) return false;
  const fields =
    t.world === "clock" || t.world === "read"
      ? Number.isInteger(r.cursor) && r.cursor >= 0 && r.cursor < DAY && r.date === 0 && r.route.length === 0
      : t.world === "train"
        ? r.cursor >= t.start && r.cursor <= t.start + t.range && (r.cursor - t.start) % t.step === 0 && r.date === 0 && r.route.length === 0
        : t.world === "calendar"
          ? r.cursor === -1 && r.route.length === 0 && (r.date === 0 || isDate(r.date))
          : r.cursor === -1 && r.date === 0;
  return fields && (!r.solved || isRight(r, t));
}

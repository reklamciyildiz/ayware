import { ENDLESS_LIVES } from "../board";
import { createRandom, mixSeed } from "../random";
import { gameGrade, T } from "./kit";
import { templeFor, type Temple } from "./temple-content";

/**
 * Antik Tapınak, the hunt's classic third region, four rooms. Since v2 (Selim, December 2026: every region by grade)
 * the temple is the profile's grade's (lib/hunt/temple-content.ts); runs saved before keep the Kotlin times tables,
 * below.
 *
 * The Kotlin temple: what multiplication means. A mosaic built row by row (rows × columns), two pillar arrays that hold
 * the same stones turned round (a × b = b × a), a gate whose stones are dealt into equal groups (the missing factor), a
 * mirror that undoes a product by division. Ported from the Kotlin app's `TempleEngine` and `TempleAdventureScreen`
 * (the numbers, the choices, what counts as a move, which rooms have a hint). Kotlin gave no stars here; it does now,
 * like every other level. A round is one room (the endless round goes through all four).
 */
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const RITUALS = ["mosaic", "pillars", "gate", "mirror"] as const;
export type Ritual = (typeof RITUALS)[number];

export type { Block, Gate, Mirror, Mosaic, Pillars, Temple } from "./temple-content";
export type { Text } from "./kit";
export { gameGrade };

/** Factors: 2–4 on Temel, 2–6 on Orta, 3–9 on Zor. */
const FACTORS: Record<Difficulty, [number, number]> = { 0: [2, 4], 1: [2, 6], 2: [3, 9] };

/** Numbers as answer labels, and the right one's place. */
const labelled = (values: number[], right: number) => ({ choices: values.map(String), answer: values.indexOf(right) });

/** The Kotlin temple (the times tables), the same for the same seed: runs saved before v2. */
export function generate(seed: number, difficulty: Difficulty): Temple {
  const r = createRandom(mixSeed(seed, 0x5a8e12, difficulty));
  const [lo, hi] = FACTORS[difficulty];
  const factor = () => r.int(lo, hi + 1);

  const rows = factor();
  const columns = factor();
  const tiles = rows * columns;

  // The same stones turned round: the right side is the left one's columns by its rows.
  const pillarRows = factor();
  let pillarColumns = factor();
  if (pillarRows === pillarColumns) pillarColumns = pillarColumns < hi ? pillarColumns + 1 : pillarColumns - 1;
  const weight = pillarRows * pillarColumns;

  const groups = factor();
  const each = factor();

  const left = factor();
  const right = factor();
  const divisor = r.next() < 0.5 ? left : right;
  const total = left * right;

  // The answer buttons are shuffled once a run (Kotlin: Random(seed + 401), Random(seed + 402)).
  const mosaicChoices = createRandom(mixSeed(seed, 401)).shuffle([tiles, tiles + rows, tiles - columns]);
  const pillarChoices = createRandom(mixSeed(seed, 402)).shuffle([weight, weight + pillarRows, weight - pillarColumns]);
  const quotient = total / divisor;
  return check({
    mosaic: {
      rows,
      columns,
      ask: T("temple.mosaic.ask", { r: rows, c: columns }),
      count: T("temple.mosaic.count"),
      ...labelled(mosaicChoices, tiles),
      right: T("temple.mosaic.right", { r: rows, c: columns, n: tiles }),
    },
    pillars: {
      rows: pillarRows,
      columns: pillarColumns,
      mode: "turn",
      alt: [{ rows: pillarColumns, columns: pillarRows }],
      eq: `${pillarRows} × ${pillarColumns}`,
      eqAlt: `${pillarColumns} × ${pillarRows}`,
      count: T("temple.pillars.count"),
      ...labelled(pillarChoices, weight),
      right: T("temple.pillars.right"),
    },
    gate: { groups, each, total: groups * each, ask: T("temple.gate.ask", { t: groups * each, g: groups }), eq: `${groups} × ${each} = ${groups * each}`, hint: T("temple.gate.hint") },
    mirror: {
      ask: T("temple.mirror.ask", { l: left, r: right, t: total }),
      eq: `${total} ÷ ${divisor} = ?`,
      dots: { rows: left, columns: right },
      ...labelled([...new Set([quotient, quotient + 1, Math.max(1, quotient - 1)])], quotient),
      hint: T("temple.mirror.hint"),
      right: T("temple.mirror.right"),
    },
  });
}

/** The grade's temple (lib/hunt/temple-content.ts). */
export function generateFor(seed: number, difficulty: Difficulty, grade: number): Temple {
  return check(templeFor(createRandom(mixSeed(seed, 0x7e91, difficulty, grade)), gameGrade(grade), difficulty));
}

const distinct = (items: readonly unknown[]) => new Set(items).size === items.length;
const oneOf = (choices: string[], answer: number) => choices.length >= 2 && distinct(choices) && Number.isInteger(answer) && answer >= 0 && answer < choices.length;
const block = (b: { rows: number; columns: number }) => [b.rows, b.columns].every((n) => Number.isInteger(n) && n >= 1 && n <= 12);
function check(q: Temple): Temple {
  const ok =
    block(q.mosaic) && oneOf(q.mosaic.choices, q.mosaic.answer) &&
    block(q.pillars) && q.pillars.alt.length >= 1 && q.pillars.alt.every(block) && oneOf(q.pillars.choices, q.pillars.answer) &&
    Number.isInteger(q.gate.groups) && q.gate.groups >= 2 && q.gate.groups <= 12 && q.gate.each >= 1 && q.gate.total === q.gate.groups * q.gate.each && q.gate.total <= 144 &&
    oneOf(q.mirror.choices, q.mirror.answer) && (q.mirror.dots === null || block(q.mirror.dots));
  if (!ok) throw new Error(`temple broke its own rules: ${JSON.stringify(q)}`);
  return q;
}

export interface TempleRun {
  seed: number;
  difficulty: Difficulty;
  /** 2: the grade's temple (`grade`); left out on runs saved before, the Kotlin times tables. */
  v?: 2;
  grade?: number;
  /** 0–3, the room in `RITUALS`; 4 when the run is over. */
  stage: number;
  /** Mosaic: tiles laid. */
  placed: number;
  /** Pillars: the right side turned into view. */
  rotated: boolean;
  /** Gate: stones dealt. */
  dealt: number;
  /** The answer picked in the room (mosaic, pillars, mirror), its place among the choices; null before one. */
  picked: number | null;
  /** The room's hint is open (gate and mirror have one). */
  hint: boolean;
  /** Mirror: answered right; the page moves on after a moment. */
  solved: boolean;
  /** Per room: moves, wrong ones, hints (Kotlin's `ritual_<n>_*`). */
  attempts: number[];
  errors: number[];
  hints: number[];
  completed: boolean;
  /**
   * A difficulty's endless round, open once its round has a star (lib/hunt/classic-board.ts): after the mirror the
   * temple starts again with new numbers, lap after lap. A wrong answer costs a life and the last one ends it; the
   * record is the most right moves. The per-room counts add up over the laps.
   */
  endless?: boolean;
  /** Lives left in an endless round (lib/board.ts ENDLESS_LIVES). */
  lives?: number;
  /** Endless: laps of the four rooms finished; with the seed it sets the current lap's numbers. */
  lap?: number;
  /**
   * The room a round plays, 0-3 (Selim, 7 December 2026: a round is one room, as a stage in Orman Keşfi): a round is
   * that one room, over when the room is. An endless run has none, it goes through all four.
   */
  part?: number;
}

function fresh(seed: number, difficulty: Difficulty, stage: number, profileGrade?: number | null): TempleRun {
  return {
    seed,
    difficulty,
    ...(profileGrade !== undefined ? { v: 2 as const, grade: gameGrade(profileGrade) } : {}),
    stage,
    placed: 0,
    rotated: false,
    dealt: 0,
    picked: null,
    hint: false,
    solved: false,
    attempts: [0, 0, 0, 0],
    errors: [0, 0, 0, 0],
    hints: [0, 0, 0, 0],
    completed: false,
  };
}

/** A round: one room of the temple, for the profile's grade (left out: the Kotlin times tables, as runs saved before v2). */
export function begin(seed: number, difficulty: Difficulty, part: number, profileGrade?: number | null): TempleRun {
  const stage = Math.min(RITUALS.length - 1, Math.max(0, Math.floor(part)));
  return { ...fresh(seed, difficulty, stage, profileGrade), part: stage };
}

export function beginEndless(seed: number, difficulty: Difficulty, profileGrade?: number | null): TempleRun {
  return { ...fresh(seed, difficulty, 0, profileGrade), endless: true, lives: ENDLESS_LIVES, lap: 0 };
}

export const ritualOf = (run: TempleRun): Ritual | null => (run.completed ? null : RITUALS[run.stage]);
const bump = (list: number[], at: number) => list.map((n, i) => (i === at ? n + 1 : n));
const inRange = (index: number, length: number) => Number.isInteger(index) && index >= 0 && index < length;
let last: { key: string; temple: Temple } | null = null;
/** The run's four rooms: one set per run, or in the endless round new numbers every lap (the last one is kept). */
export function templeOf(run: TempleRun): Temple {
  const seed = run.endless ? mixSeed(run.seed, 0x7e3b, run.lap ?? 0) : run.seed;
  const key = `${seed}|${run.difficulty}|${run.v === 2 ? gameGrade(run.grade) : 0}`;
  if (last?.key !== key) last = { key, temple: run.v === 2 ? generateFor(seed, run.difficulty, gameGrade(run.grade)) : generate(seed, run.difficulty) };
  return last.temple;
}
const quest = templeOf;
/** The mosaic's tiles to lay. */
export const tilesOf = (q: Temple) => q.mosaic.rows * q.mosaic.columns;
/** A wrong answer in the endless round costs a life; the last one ends it. */
const charged = (run: TempleRun): TempleRun =>
  run.endless ? { ...run, lives: (run.lives ?? ENDLESS_LIVES) - 1, completed: (run.lives ?? ENDLESS_LIVES) === 1 } : run;

/** Mosaic: the next empty tile (only that one takes a stone). */
export function placeTile(run: TempleRun, index: number): TempleRun {
  if (ritualOf(run) !== "mosaic") return run;
  const tiles = tilesOf(quest(run));
  return index === run.placed && run.placed < tiles ? { ...run, placed: run.placed + 1 } : run;
}

/** Mosaic: a whole row at once. */
export function placeRow(run: TempleRun): TempleRun {
  if (ritualOf(run) !== "mosaic") return run;
  const q = quest(run);
  const [tiles, columns] = [tilesOf(q), q.mosaic.columns];
  return run.placed < tiles ? { ...run, placed: Math.min(tiles, run.placed + columns) } : run;
}

/** Pillars: the arrangement turned, or turned back. */
export function rotate(run: TempleRun): TempleRun {
  return ritualOf(run) === "pillars" ? { ...run, rotated: !run.rotated } : run;
}

/** Gate: one stone more to every group, or the last round taken back. */
export function deal(run: TempleRun, back = false): TempleRun {
  if (ritualOf(run) !== "gate") return run;
  const { groups, total } = quest(run).gate;
  const dealt = back ? Math.max(0, run.dealt - groups) : Math.min(total, run.dealt + groups);
  return dealt === run.dealt ? run : { ...run, dealt };
}

/** The stones each of the gate's groups holds so far. */
export const groupCount = (dealt: number, groups: number, group: number) => Math.floor(dealt / groups) + (group < dealt % groups ? 1 : 0);

/**
 * An answer, the choice at `index`: the mosaic's and the pillars' count, the mirror's missing number. A wrong one counts
 * as a wrong move; the mosaic's and the pillars' right one is counted when the room is closed, the mirror's at once
 * (Kotlin).
 */
export function answer(run: TempleRun, index: number): TempleRun {
  const ritual = ritualOf(run);
  const q = quest(run);
  if (ritual === "mosaic" || ritual === "pillars") {
    const [room, ready] = ritual === "mosaic" ? [q.mosaic, run.placed === tilesOf(q)] : [q.pillars, run.rotated];
    if (!ready || run.picked === room.answer || !inRange(index, room.choices.length)) return run;
    return index === room.answer ? { ...run, picked: index } : charged({ ...run, picked: index, attempts: bump(run.attempts, run.stage), errors: bump(run.errors, run.stage) });
  }
  if (ritual === "mirror") {
    if (run.solved || !inRange(index, q.mirror.choices.length)) return run;
    const right = index === q.mirror.answer;
    const after = {
      ...run,
      picked: index,
      solved: right,
      attempts: bump(run.attempts, run.stage),
      errors: right ? run.errors : bump(run.errors, run.stage),
    };
    return right ? after : charged(after);
  }
  return run;
}

/** The room's closing button can be pressed: the mosaic laid and counted, the pillars turned and counted, the gate dealt. */
export function canClose(run: TempleRun): boolean {
  const q = quest(run);
  const ritual = ritualOf(run);
  if (ritual === "mosaic") return run.placed === tilesOf(q) && run.picked === q.mosaic.answer;
  if (ritual === "pillars") return run.rotated && run.picked === q.pillars.answer;
  if (ritual === "gate") return run.dealt === q.gate.total;
  return false;
}

/** A room done: a round is over (it was that room); an endless run goes on to the next room, after the mirror a new temple. */
const next = (run: TempleRun): TempleRun => {
  const cleared = { placed: 0, rotated: false, dealt: 0, picked: null, hint: false, solved: false };
  if (!run.endless) return { ...run, ...cleared, stage: RITUALS.length, completed: true };
  const stage = run.stage + 1;
  if (stage === RITUALS.length) return { ...run, ...cleared, lap: (run.lap ?? 0) + 1, stage: 0 };
  return { ...run, ...cleared, stage };
};

/** The first three rooms close with their button: a right move counted, on to the next room. */
export function close(run: TempleRun): TempleRun {
  return canClose(run) ? next({ ...run, attempts: bump(run.attempts, run.stage) }) : run;
}

/** The mirror solved: on, the run is over. */
export function advance(run: TempleRun): TempleRun {
  return ritualOf(run) === "mirror" && run.solved ? next(run) : run;
}

/** The gate's and the mirror's hint, once a room. */
export function showHint(run: TempleRun): TempleRun {
  if (run.stage < 2 || run.completed || run.hint || run.solved) return run;
  return { ...run, hint: true, hints: bump(run.hints, run.stage) };
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
export const cleanRituals = (run: TempleRun) => RITUALS.filter((_, i) => run.errors[i] === 0 && run.hints[i] === 0).length;

/** A round's wrong answers and hints, all in its one room. */
export const slips = (run: TempleRun) => sum(run.errors) + sum(run.hints);

/**
 * Stars by the room's slips, wrong answers and hints together: none or one 3, two 2, else 1. Every room asks for one
 * answer, so two slips already cost a star; one still gets three, as one of four rooms with a slip did when a round
 * was the whole temple.
 */
export function stars(run: TempleRun): number {
  if (!run.completed || run.endless) return 0;
  const n = slips(run);
  return n <= 1 ? 3 : n <= 2 ? 2 : 1;
}

/** Right moves in all: the endless round's count and record. */
export const rightMoves = (run: TempleRun) => sum(run.attempts) - sum(run.errors);

export function score(run: TempleRun): number {
  if (run.endless) return rightMoves(run);
  const attempts = sum(run.attempts);
  return attempts === 0 ? 0 : Math.floor(((attempts - sum(run.errors)) * 100) / attempts);
}
export const totalErrors = (run: TempleRun) => sum(run.errors);
export const totalHints = (run: TempleRun) => sum(run.hints);

const counts = (v: unknown) => Array.isArray(v) && v.length === RITUALS.length && v.every((n) => Number.isInteger(n) && n >= 0);

export function isValid(value: unknown): value is TempleRun {
  if (!value || typeof value !== "object") return false;
  const r = value as TempleRun;
  if (
    !(typeof r.seed === "number" && r.seed > 0) ||
    !DIFFICULTIES.includes(r.difficulty) ||
    !(Number.isInteger(r.stage) && r.stage >= 0 && r.stage <= RITUALS.length) ||
    !(r.v === undefined ? r.grade === undefined : r.v === 2 && Number.isInteger(r.grade) && r.grade! >= 1 && r.grade! <= 8) ||
    (r.endless === true
      ? !(Number.isInteger(r.lives) && r.lives! >= 0 && r.lives! <= ENDLESS_LIVES && r.completed === (r.lives === 0)) ||
        !(Number.isInteger(r.lap) && r.lap! >= 0) ||
        r.stage >= RITUALS.length
      : r.endless !== undefined ||
        !(Number.isInteger(r.part) && r.part! >= 0 && r.part! < RITUALS.length) ||
        // A round is in its room, or over.
        !(r.completed ? r.stage === RITUALS.length : r.stage === r.part)) ||
    (r.endless === true && r.part !== undefined) ||
    !counts(r.attempts) || !counts(r.errors) || !counts(r.hints) ||
    r.errors.some((e, i) => e > r.attempts[i]) ||
    typeof r.rotated !== "boolean" || typeof r.hint !== "boolean" || typeof r.solved !== "boolean" ||
    // Answers are kept by place since v2 (before, by value): a Kotlin run caught in a room with one picked is let go
    // (a finished one is only read for its counts).
    !(r.picked === null || (Number.isInteger(r.picked) && r.picked >= 0 && (r.v === 2 || r.completed)))
  )
    return false;
  const q = templeOf(r);
  return r.placed >= 0 && r.placed <= tilesOf(q) && r.dealt >= 0 && r.dealt <= q.gate.total;
}

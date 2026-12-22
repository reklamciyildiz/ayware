import { ENDLESS_LIVES } from "../board";
import { createRandom, mixSeed } from "../random";
import type { Operation } from "../space/engine";
import { clampGrade, hasOperation, mental, wrongBalloons, type Way } from "./mental";

/**
 * Balon Patlatma: 10 questions; four balloons carrying numbers rise, the child taps the one with the result. A wrong
 * balloon pops and stays gone; a wave that leaves the sky comes back with the same question. Ported from the Kotlin
 * app's `BalloonAdventureEngine` (realms, number ranges, paces, stars, score).
 *
 * Since 8 December 2026 the questions follow the school grade: mental arithmetic, grade × operation × difficulty, after
 * the MEB programme (lib/balloon/mental.ts). Multiplication and division open in 2nd grade. A flight saved before then has
 * no grade and keeps the Kotlin app's numbers, where the tier alone set them (`classic`).
 */
export const QUESTIONS = 10;
export const BALLOONS = 4;

export type RealmId = "sun" | "cloud" | "wind" | "star" | "rainbow";
export type Tier = 0 | 1 | 2;
export type Pace = "relaxed" | "challenge";

export interface Realm {
  id: RealmId;
  index: number;
  /** The realm's colour in the Kotlin app (BalloonPalette.island): its picture's sun, its chosen row. */
  color: string;
  /** The sky's top colour in the arena (Kotlin: BalloonSkyArena). */
  sky: string;
}

export const REALMS: readonly Realm[] = [
  { id: "sun", index: 0, color: "#ffc86b", sky: "#238dc5" },
  { id: "cloud", index: 1, color: "#92d3f9", sky: "#327fae" },
  { id: "wind", index: 2, color: "#bfa4fa", sky: "#5e6eb7" },
  { id: "star", index: 3, color: "#81e9d6", sky: "#375f99" },
  { id: "rainbow", index: 4, color: "#ff98c6", sky: "#3f8ebb" },
];

export const TIERS: readonly Tier[] = [0, 1, 2];
export const PACES: readonly Pace[] = ["relaxed", "challenge"];
/** Seconds a wave takes to cross the sky. */
export const WAVE_SECONDS: Record<Pace, number> = { relaxed: 23, challenge: 12 };

export function realmById(id: string | null | undefined): Realm | undefined {
  return REALMS.find((r) => r.id === id);
}

export interface BalloonRun {
  seed: number;
  realm: RealmId;
  tier: Tier;
  pace: Pace;
  /** Waves missed in a challenge flight. */
  escapes: number;
  /** Waves of the current question (a new wave restarts the flight). */
  wave: number;
  index: number;
  attempts: number;
  errors: number;
  hints: number;
  firstTry: number;
  streak: number;
  bestStreak: number;
  /** Balloons popped wrong on this question, one bit per balloon. */
  wrongMask: number;
  tainted: boolean;
  hintVisible: boolean;
  /** The right balloon was popped; the next question comes after a moment. */
  resolved: boolean;
  completed: boolean;
  /** A difficulty's endless flight, open once its five realms are finished (lib/balloon/board.ts): no last question,
   * the realms come in turn, a new one every `ENDLESS_LEG` questions; `realm` follows the leg. A wrong balloon costs a
   * life and the last one ends it. An escaped wave costs no life: it only comes back, as in a normal flight. */
  endless?: boolean;
  /** Lives left in an endless flight (lib/board.ts ENDLESS_LIVES); absent in a normal one. */
  lives?: number;
  /** The school grade the questions come from (1-8). Absent in a flight saved before questions followed the grade. */
  grade?: number;
}

/** In the endless flight a new realm comes every this many questions. */
export const ENDLESS_LEG = 5;

/** The operation each realm practises; the rainbow mixes the grade's own. */
const REALM_OPERATION: Partial<Record<RealmId, Operation>> = { sun: "add", cloud: "subtract", wind: "multiply", star: "divide" };

/** Whether a grade flies a realm: × and ÷ from 2nd grade. With no grade (an old flight) every realm is open. */
export function realmOpen(grade: number | null | undefined, realm: RealmId): boolean {
  const op = REALM_OPERATION[realm];
  return grade == null || !op || hasOperation(grade, op);
}

/** The realms a grade flies, in map order. */
export const openRealms = (grade: number | null | undefined) => REALMS.filter((r) => realmOpen(grade, r.id));

/** An endless flight's realm: the grade's open realms in turn, a new one every leg. */
const legRealm = (index: number, grade?: number): RealmId => {
  const realms = openRealms(grade);
  return realms[Math.floor(index / ENDLESS_LEG) % realms.length].id;
};

export interface BalloonQuestion {
  a: number;
  b: number;
  operation: Operation;
  answer: number;
  choices: number[];
  /** The mental strategy for it (its hint and its explanation); absent in an old flight's questions. */
  way?: Way;
}

export function solved(run: BalloonRun): number {
  return run.index + (run.resolved ? 1 : 0);
}

export function begin(seed: number, realm: RealmId, tier: Tier, pace: Pace, grade: number): BalloonRun {
  return {
    grade: clampGrade(grade),
    seed,
    realm,
    tier,
    pace,
    escapes: 0,
    wave: 0,
    index: 0,
    attempts: 0,
    errors: 0,
    hints: 0,
    firstTry: 0,
    streak: 0,
    bestStreak: 0,
    wrongMask: 0,
    tainted: false,
    hintVisible: false,
    resolved: false,
    completed: false,
  };
}

export function beginEndless(seed: number, tier: Tier, pace: Pace, grade: number): BalloonRun {
  return { ...begin(seed, legRealm(0, clampGrade(grade)), tier, pace, grade), endless: true, lives: ENDLESS_LIVES };
}

const MODES: readonly Operation[] = ["add", "subtract", "multiply", "divide"];

/** The operation of a realm's `index`th question: the rainbow takes the grade's operations in turn. */
function operationOf(realm: Realm, index: number, grade?: number): Operation {
  if (realm.id !== "rainbow") return MODES[realm.index];
  const ops = MODES.filter((op) => grade === undefined || hasOperation(grade, op));
  return ops[index % ops.length];
}

/** The realm of a flight's `index`th question: an endless flight's leg, or the flight's own realm. */
const realmAt = (run: BalloonRun, index: number, grade: number) => realmById(run.endless ? legRealm(index, grade) : run.realm) ?? REALMS[0];

/** A flight's questions in order, each unlike the two before it; kept per flight so a question is worked out once. */
const flights = new Map<string, BalloonQuestion[]>();
function questionsTo(run: BalloonRun, index: number, grade: number): BalloonQuestion[] {
  const key = `${run.seed}.${run.endless ? "endless" : run.realm}.${run.tier}.${grade}`;
  let list = flights.get(key);
  if (!list) {
    if (flights.size > 8) flights.clear();
    list = [];
    flights.set(key, list);
  }
  while (list.length <= index) {
    const i = list.length;
    const realm = realmAt(run, i, grade);
    const r = createRandom(mixSeed(run.seed, 0x6b1e57, realm.index + 1, run.tier + 1, i + 1, grade));
    const op = operationOf(realm, i, grade);
    const recent = list.slice(-2);
    let p = mental(grade, op, run.tier, r);
    for (let k = 0; k < 30 && recent.some((q) => q.operation === p.op && q.a === p.a && q.b === p.b); k++) p = mental(grade, op, run.tier, r);
    list.push({ a: p.a, b: p.b, operation: p.op, answer: p.answer, way: p.way, choices: r.shuffle([p.answer, ...wrongBalloons(p, grade, r)]) });
  }
  return list;
}

export function question(run: BalloonRun): BalloonQuestion {
  const index = run.endless ? Math.max(run.index, 0) : Math.min(Math.max(run.index, 0), QUESTIONS - 1);
  if (run.grade === undefined) return classic(run, realmById(run.realm) ?? REALMS[0], index);
  return questionsTo(run, index, run.grade)[index];
}

/** A flight saved before the questions followed the grade: the Kotlin app's numbers, unchanged. */
function classic(run: BalloonRun, realm: Realm, index: number): BalloonQuestion {
  const r = createRandom(mixSeed(run.seed, 0x4d29b3, realm.index + 1, run.tier + 1, index + 1));
  const operation = realm.id === "rainbow" ? MODES[index % 4] : MODES[realm.index];
  const scale = run.tier + 1;
  let a: number;
  let b: number;
  let answer: number;
  if (operation === "add") {
    a = r.int(2, 9 * scale + 4);
    b = r.int(2, 8 * scale + 4);
    answer = a + b;
  } else if (operation === "subtract") {
    b = r.int(2, 7 * scale + 4);
    a = b + r.int(2, 8 * scale + 5);
    answer = a - b;
  } else if (operation === "multiply") {
    a = r.int(2, 3 * scale + 5);
    b = r.int(2, 3 * scale + 5);
    answer = a * b;
  } else {
    b = r.int(2, 3 * scale + 5);
    answer = r.int(2, 3 * scale + 5);
    a = b * answer;
  }
  const options = new Set<number>([answer]);
  for (const delta of r.shuffle([1, 2, 3, 4, 5, 7, 9, 11, 13, 17, 20])) {
    if (options.size === BALLOONS) break;
    const candidate = answer + delta * (r.next() < 0.5 ? 1 : -1);
    if (candidate >= 0) options.add(candidate);
  }
  for (let k = 1; options.size < BALLOONS; k++) options.add(answer + k * 3);
  return { a, b, operation, answer, choices: r.shuffle([...options]) };
}

/** A tap on the balloon carrying `choice`. */
export function choose(run: BalloonRun, choice: number): BalloonRun {
  if (run.completed || run.resolved) return run;
  const q = question(run);
  const option = q.choices.indexOf(choice);
  if (option < 0) return run;
  const bit = 1 << option;
  if (run.wrongMask & bit) return run;
  if (choice !== q.answer) {
    const missed = { ...run, attempts: run.attempts + 1, errors: run.errors + 1, wrongMask: run.wrongMask | bit, tainted: true, streak: 0 };
    if (!run.endless) return missed;
    const lives = (run.lives ?? ENDLESS_LIVES) - 1;
    return { ...missed, lives, completed: lives === 0 };
  }
  const clean = !run.tainted && !run.hintVisible;
  const streak = clean ? run.streak + 1 : 0;
  return {
    ...run,
    attempts: run.attempts + 1,
    firstTry: run.firstTry + (clean ? 1 : 0),
    streak,
    bestStreak: Math.max(run.bestStreak, streak),
    hintVisible: false,
    resolved: true,
  };
}

/** A whole wave left the sky: the same question again, never skipped. In a challenge flight it costs. */
export function escape(run: BalloonRun): BalloonRun {
  if (run.completed || run.resolved) return run;
  const challenge = run.pace === "challenge";
  return {
    ...run,
    wave: run.wave + 1,
    escapes: run.escapes + (challenge ? 1 : 0),
    wrongMask: 0,
    tainted: run.tainted || challenge,
    streak: challenge ? 0 : run.streak,
  };
}

export function hint(run: BalloonRun): BalloonRun {
  if (run.completed || run.resolved || run.hintVisible) return run;
  return { ...run, hints: run.hints + 1, hintVisible: true, tainted: true, streak: 0 };
}

export function next(run: BalloonRun): BalloonRun {
  if (!run.resolved) return run;
  const index = run.index + 1;
  return {
    ...run,
    ...(run.endless ? { realm: legRealm(index, run.grade) } : {}),
    index,
    resolved: false,
    completed: !run.endless && index === QUESTIONS,
    wave: 0,
    wrongMask: 0,
    hintVisible: false,
    tainted: false,
  };
}

export function stars(run: BalloonRun): number {
  if (!run.completed || run.endless) return 0;
  if (run.firstTry >= 9 && run.hints === 0 && run.escapes === 0) return 3;
  if (run.firstTry >= 7 && run.escapes <= 2) return 2;
  return 1;
}

/** The endless flight's score is how far it went: the record is the most right balloons. */
export function score(run: BalloonRun): number {
  const s = solved(run);
  if (run.endless) return s;
  return Math.max(
    0,
    run.firstTry * 110 + (s - run.firstTry) * 65 + run.bestStreak * 15 - run.hints * 10 - run.errors * 20 - run.escapes * 30 + (run.completed ? 180 : 0),
  );
}

export function isValid(run: unknown): run is BalloonRun {
  if (!run || typeof run !== "object") return false;
  const r = run as BalloonRun;
  return (
    typeof r.seed === "number" &&
    r.seed > 0 &&
    !!realmById(r.realm) &&
    (r.grade === undefined || (Number.isInteger(r.grade) && r.grade >= 1 && r.grade <= 8 && realmOpen(r.grade, r.realm))) &&
    TIERS.includes(r.tier) &&
    PACES.includes(r.pace) &&
    r.index >= 0 &&
    (r.endless === true
      ? Number.isInteger(r.lives) && r.lives! >= 0 && r.lives! <= ENDLESS_LIVES && r.completed === (r.lives === 0) && r.realm === legRealm(r.index, r.grade)
      : r.endless === undefined && r.index <= QUESTIONS && r.completed === (r.index === QUESTIONS)) &&
    !(r.resolved && r.completed) &&
    r.wrongMask >= 0 &&
    r.wrongMask <= 15
  );
}

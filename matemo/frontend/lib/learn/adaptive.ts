import { t, type MessageKey } from "../i18n";
import type { Lesson } from "./catalog";
import { question, type Question } from "./questions";

/**
 * How a lesson adapts to the child (Kotlin's AdaptiveLearningPolicy and LearningReviewPolicy): each practice question
 * is drawn at a band (easier, as written, harder) set by how the last question went; a wrong answer is read for what
 * it most likely missed; a finished lesson comes back for review after one to seven days. The band is never shown.
 */
export type Band = "supported" | "core" | "extended";

export type Focus =
  | "counting"
  | "grouping"
  | "fractions"
  | "place"
  | "signs"
  | "order"
  | "geometry"
  | "pattern"
  | "data"
  | "rounding"
  | "step"
  | "general";

/** The band a lesson starts at, from how its last run went. */
export function initialBand(runs: number, lastWrong: number, lastHints: number, lastConceptErrors: number): Band {
  if (runs <= 0) return "core";
  if (lastWrong >= 2 || lastHints >= 2 || lastConceptErrors >= 1) return "supported";
  if (lastWrong === 0 && lastHints === 0 && lastConceptErrors === 0 && runs >= 2) return "extended";
  return "core";
}

/** The next question's band: any wrong answer, hint or support question steps down, a clean answer steps up. */
export function nextBand(current: Band, wrong: number, usedHint: boolean, usedSupport: boolean): Band {
  if (wrong > 0 || usedHint || usedSupport) return "supported";
  return current === "supported" ? "core" : "extended";
}

/** How hard a question reads: its numbers, its answer, the operations and the two-digit numbers in it. */
export function complexity(q: Question): number {
  const text = t(q.prompt.key, q.prompt.vars);
  const numbers = (text.match(/\d+/g) ?? []).map(Number);
  const magnitude = numbers.reduce((sum, n) => Math.min(sum + Math.min(n, 100_000), 1_000_000), 0);
  const ops = [...text].filter((c) => "+−-×÷*/√".includes(c)).length;
  const big = numbers.filter((n) => n >= 10).length;
  return magnitude + Math.min(Math.abs(q.answer), 100_000) + 25 * ops + 12 * big;
}

const VARIANTS = 8;

/** The question at `index`, at a band: as written, or the easiest / hardest of eight draws. */
export function adaptiveQuestion(lesson: Lesson, seed: number, index: number, band: Band): Question {
  if (band === "core") return question(lesson, seed, index);
  let best = question(lesson, seed, index);
  let bestScore = complexity(best);
  for (let variant = 1; variant < VARIANTS; variant++) {
    const q = question(lesson, seed + variant * 100_003, index);
    const score = complexity(q);
    // Ties keep the earlier draw, so the same question comes back after the app is reopened.
    if (band === "supported" ? score < bestScore : score > bestScore) {
      best = q;
      bestScore = score;
    }
  }
  return best;
}

/** After two wrong answers: a similar, easier question to solve first. */
export function supportQuestion(lesson: Lesson, seed: number, index: number, original: Question): Question {
  let best: Question | null = null;
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 16; attempt++) {
    const q = question(lesson, seed + 17_000_011 + attempt * 177_013, index);
    if (q.answer === original.answer && q.prompt.key === original.prompt.key && sameVars(q, original)) continue;
    const score = complexity(q);
    if (score < bestScore) {
      best = q;
      bestScore = score;
    }
  }
  return best ?? original;
}

function sameVars(a: Question, b: Question): boolean {
  return JSON.stringify(a.prompt.vars) === JSON.stringify(b.prompt.vars);
}

/** What a lesson mostly practises, read from its id (in Kotlin's order: the first match wins). */
export function focusOf(lessonId: string): Focus {
  const id = lessonId.toLowerCase();
  const has = (...parts: string[]) => parts.some((p) => id.includes(p));
  if (has("data", "chart")) return "data";
  if (has("round")) return "rounding";
  if (has("inverse")) return "counting";
  if (has("count", "pattern")) return "pattern";
  if (has("fraction", "quarter", "half", "denominator", "third", "percent", "rational", "decimal", "tenths")) return "fractions";
  if (has("place", "hundred")) return "place";
  if (has("signed", "absolute", "coordinate", "mirror")) return "signs";
  if (has("parenthes", "two_step", "equation", "linear")) return "order";
  if (has("geometry", "shape", "angle", "area", "perimeter", "volume", "triangle")) return "geometry";
  if (has("multiply", "share", "ratio", "proportion", "lcm", "divide")) return "grouping";
  if (has("add", "takeaway")) return "counting";
  return "general";
}

/** What a wrong choice most likely missed: the sign, the last step, or the lesson's own idea. */
export function classifyWrong(lessonId: string, q: Question, selected: number): Focus {
  if (q.answer !== 0 && selected === -q.answer) return "signs";
  if (Math.abs(selected - q.answer) === 1) return "step";
  return focusOf(lessonId);
}

export interface Coaching {
  focus: Focus;
  heading: { key: MessageKey; vars: Record<string, string> };
  firstStep: MessageKey;
  nextStep: MessageKey;
}

export const focusName = (focus: Focus) => `learn.focus.${focus}` as MessageKey;

export function coaching(lessonId: string, q: Question, selected: number): Coaching {
  const focus = classifyWrong(lessonId, q, selected);
  return {
    focus,
    heading: { key: "learn.coach", vars: { focus: t(focusName(focus)) } },
    firstStep: `learn.focus.${focus}.next` as MessageKey,
    nextStep: selected < q.answer ? "learn.smaller" : "learn.bigger",
  };
}

/** Days until a finished lesson comes back, and the clean streak after this run. */
export function reviewAfter(
  run: { wrong: number; hints: number; conceptErrors: number; focusAttempts: number },
  cleanStreak: number,
): { days: number; cleanStreak: number } {
  const clean = run.wrong === 0 && run.hints === 0 && run.conceptErrors === 0;
  const streak = clean ? Math.min(30, cleanStreak + 1) : 0;
  let days: number;
  if (run.wrong >= 3 || run.hints >= 2 || run.conceptErrors >= 2) days = 1;
  else if (!clean) days = 2;
  else if (streak >= 3) days = 7;
  else days = 3;
  if (run.focusAttempts >= 2) days = 1;
  return { days, cleanStreak: streak };
}

/** Answers right the first time, out of every answer given. */
export function accuracy(questions: number, wrong: number): number {
  return questions + wrong === 0 ? 0 : Math.round((100 * questions) / (questions + wrong));
}

import * as forest from "../forest/engine";
import { createRandom, mixSeed } from "../random";
import * as beach from "./beach";
import * as temple from "./temple";

/**
 * Pekiştirme: three short questions after a classic region, apart from its stars (Kotlin's `AdventureReviewEngine`).
 * Since v2 they are the profile's grade's, taken from the region's own puzzles with new numbers (`createGradeReview`):
 * the cove's next number and two of its seal's problems, the temple's mosaic, pillars and mirror, the forest's trail
 * and two of its roots. With no grade (a profile from before) the Kotlin review: Kumsal Koyu and Gizemli Orman count on
 * in threes and fours, Antik Tapınak multiplies and divides, and a factor the child got wrong last time comes back in
 * the next review (`weak`).
 */
export const REVIEW_KINDS = ["beach", "forest", "temple"] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];

export interface ReviewText {
  key: string;
  vars?: Record<string, string | number>;
}

export interface ReviewQuestion {
  prompt: ReviewText;
  /** A line of mathematics shown big under the question (an equation, a sequence), or none. */
  eq?: string;
  options: string[];
  /** The right option's place. */
  answer: number;
  explanation: ReviewText;
  hint: ReviewText;
  /** The factor this question practises; a wrong answer remembers it. */
  focus: number;
  /** Equal groups drawn under the question: rows of dots, or none. */
  groups: number;
  perGroup: number;
  drawn: boolean;
}

const RANGES: Record<0 | 1 | 2, [number, number]> = { 0: [2, 4], 1: [3, 6], 2: [5, 9] };

export function createReview(kind: ReviewKind, difficulty: 0 | 1 | 2, seed: number, weak: number | null = null): ReviewQuestion[] {
  const r = createRandom(mixSeed(seed, 0x7d09a1, REVIEW_KINDS.indexOf(kind)));
  const [lo, hi] = RANGES[difficulty];
  const factor = () => r.int(lo, hi + 1);
  const clamp = (n: number) => Math.min(hi, Math.max(lo, n));
  const options = (answer: number, step: number) => {
    const out = [answer];
    for (const offset of [-step, step, -1, 1, -2 * step, 2 * step, 2, -2]) {
      const n = answer + offset;
      if (n > 0 && !out.includes(n)) out.push(n);
    }
    for (let extra = answer + 3; out.length < 4; extra++) if (!out.includes(extra)) out.push(extra);
    return r.shuffle(out.slice(0, 4));
  };
  const question = (
    key: string,
    vars: ReviewText["vars"],
    answer: number,
    explain: string,
    step: number,
    focus: number,
    groups: number,
    perGroup: number,
    drawn: boolean,
    explainKey = "review.expr",
  ): ReviewQuestion => {
    const values = options(answer, step);
    return {
    prompt: { key: `review.${key}`, vars },
    options: values.map(String),
    answer: values.indexOf(answer),
    explanation: { key: explainKey, vars: { e: explain } },
    hint: { key: `review.${key}.hint`, vars },
    focus,
    groups,
    perGroup,
    drawn,
    };
  };

  if (kind === "temple") {
    const a = factor();
    const b = factor();
    const c = factor();
    const d = clamp(weak ?? factor());
    return [
      question("rows", { a, b }, a * b, `${a} × ${b} = ${a * b}`, b, b, a, b, true),
      question("missingFactor", { c, cb: c * b }, b, `${c * b} ÷ ${c} = ${b}`, 1, b, c, b, false),
      question("divide", { da: d * a, d }, a, `${d} × ${a} = ${d * a}`, 1, d, d, a, false, "review.divide.explain"),
    ];
  }
  const step = kind === "beach" ? 3 : 4;
  const a = factor();
  const b = factor();
  const groups = clamp(weak ?? factor());
  const start = a * step;
  const middle = b * step;
  return [
    question("next", { a: start, b: start + step, step }, start + 2 * step, `${start} + ${step} + ${step} = ${start + 2 * step}`, step, a, a, step, false),
    question("between", { a: middle, c: middle + 2 * step, step }, middle + step, `${middle} + ${step} = ${middle + step}`, step, b, b, step, false),
    question("groups", { g: groups, step }, groups * step, `${groups} × ${step} = ${groups * step}`, step, groups, groups, step, true),
  ];
}

const none = { focus: 0, groups: 0, perGroup: 0, drawn: false };
const T = (key: string, vars?: ReviewText["vars"]): ReviewText => (vars ? { key, vars } : { key });
/** A count's own hint, next to it: `temple.m.area.count` → `temple.m.area.count.hint`. */
const hintOf = (text: ReviewText): ReviewText => ({ ...text, key: `${text.key}.hint` });

/**
 * The grade's review: three questions from the region's puzzles for the grade, at the level, with numbers of their own
 * (`seed`), each with its hint and what makes it right.
 */
export function createGradeReview(kind: ReviewKind, grade: number, difficulty: 0 | 1 | 2, seed: number): ReviewQuestion[] {
  const at = mixSeed(seed, 0x7d0a, REVIEW_KINDS.indexOf(kind));
  if (kind === "beach") {
    const b = beach.generateFor(at, difficulty, grade);
    const { vault } = b;
    const seq = vault.sequence.join(", ");
    return [
      {
        prompt: T("review.g.next"),
        eq: `${seq}, ?`,
        options: vault.options,
        answer: vault.answer,
        hint: vault.hint,
        explanation: T("review.g.next.explain", { n: vault.options[vault.answer] }),
        ...none,
      },
      ...[b.seal[0], b.seal[2]].map((q) => ({ prompt: q.prompt, options: q.choices, answer: q.answer, hint: q.hint, explanation: q.explanation, ...none })),
    ];
  }
  if (kind === "temple") {
    const { mosaic, pillars, mirror } = temple.generateFor(at, difficulty, grade);
    return [
      {
        prompt: mosaic.count,
        options: mosaic.choices,
        answer: mosaic.answer,
        hint: hintOf(mosaic.count),
        explanation: mosaic.right,
        ...none,
        groups: mosaic.rows,
        perGroup: mosaic.columns,
        drawn: true,
      },
      {
        prompt: pillars.count,
        eq: `${pillars.eq} = ${pillars.eqAlt}`,
        options: pillars.choices,
        answer: pillars.answer,
        hint: hintOf(pillars.count),
        explanation: pillars.right,
        ...none,
      },
      {
        prompt: mirror.ask,
        eq: mirror.eq,
        options: mirror.choices,
        answer: mirror.answer,
        hint: mirror.hint,
        explanation: mirror.right,
        ...none,
        ...(mirror.dots ? { groups: mirror.dots.rows, perGroup: mirror.dots.columns, drawn: true } : {}),
      },
    ];
  }
  const f = forest.generateFor(at, difficulty, grade);
  const step = f.trail.steps[createRandom(at).int(0, f.trail.steps.length)];
  return [
    {
      prompt: T("review.g.trail", { f: step.from, op: f.trail.op }),
      eq: `${step.from} ${f.trail.op} = ?`,
      options: step.choices,
      answer: step.target,
      hint: f.trail.hint,
      explanation: T("forest.g.trail.right", { f: step.from, op: f.trail.op, t: step.to }),
      ...none,
    },
    ...f.roots.slice(0, 2).map((q) => ({ prompt: q.prompt, options: q.options, answer: q.answer, hint: q.hint, explanation: q.reason, ...none })),
  ];
}

/** What the device keeps for each kind: the factor to come back to, the reviews done. */
export interface ReviewHistory {
  weak: number | null;
  reviews: number;
}
export const NO_HISTORY: ReviewHistory = { weak: null, reviews: 0 };

/** A wrong answer: its factor is the one to come back to. */
export const noteError = (h: ReviewHistory, focus: number): ReviewHistory => (focus >= 2 && focus <= 9 ? { ...h, weak: focus } : h);

/** A review done: counted; one without a slip or a hint forgets the weak factor. */
export const recordReview = (h: ReviewHistory, errors: number, hints: number): ReviewHistory => ({
  weak: errors === 0 && hints === 0 ? null : h.weak,
  reviews: h.reviews + 1,
});

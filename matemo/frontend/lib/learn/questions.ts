import type { MessageKey } from "../i18n";
import { createRandom, mixSeed, type Random } from "../random";
import { questionCount, type Lesson } from "./catalog";

/**
 * Every lesson's practice questions: one generator per lesson, the same numbers and ranges as the Kotlin app's
 * question banks (LearningPathCatalog.question, ExpandedLessonQuestionBank, TopicStarterQuestionBank,
 * DeepLessonQuestionBank, LearningJourneyQuestionBank) and the same rules for the wrong choices. A seed and an index
 * always give the same question, so a lesson left open comes back on the question it was on.
 *
 * Kotlin drew a question's picture by reading its numbers back out of the Turkish text (PracticeVisualFactory); here
 * the generator hands the picture its numbers directly. A few lessons that had no picture got one where the numbers
 * make it plain (equal groups, place values, an angle, a polygon). None shows the answer, so the lessons whose picture
 * would be it (common multiples and divisors, a square root's grid) have none.
 */
export interface Text {
  key: MessageKey;
  vars?: Record<string, string | number>;
}

export type QuestionVisual =
  | { kind: "add"; a: number; b: number }
  | { kind: "takeAway"; total: number; removed: number }
  /** Two rows of counters to compare, labelled. */
  | { kind: "compare"; a: number; b: number; labels: [MessageKey, MessageKey] | null }
  | { kind: "bars"; values: number[] }
  | { kind: "tens"; tens: number; ones: number }
  | { kind: "hundreds"; hundreds: number; tens: number; ones: number }
  /** `total` counters to share into `parts` empty boxes (the boxes are not filled: that would be the answer). */
  | { kind: "parts"; total: number; parts: number }
  | { kind: "fractionOf"; whole: number; n: number; d: number }
  | { kind: "fractionCompare"; a: number; b: number; d: number }
  | { kind: "unitFractions"; small: number; large: number }
  | { kind: "clock"; hour: number }
  | { kind: "shape"; sides: 3 | 4; wide: boolean }
  | { kind: "polygon"; sides: number }
  | { kind: "tenFrame"; filled: number }
  | { kind: "twoStep"; groups: number; each: number; added: number }
  | { kind: "perimeter"; a: number; b: number }
  | { kind: "area"; columns: number; rows: number }
  | { kind: "data"; values: number[] }
  | { kind: "chance"; wanted: number; other: number; labels: [MessageKey, MessageKey] }
  | { kind: "signed"; start: number; rise: number }
  | { kind: "balance"; left: string; right: string }
  | { kind: "power"; base: number; exponent: number }
  | { kind: "rightTriangle"; a: number; b: number }
  | { kind: "volume"; a: number; b: number; h: number }
  | { kind: "mirror"; distance: number }
  | { kind: "coordinate"; x: number; y: number }
  | { kind: "ratio"; a: number; b: number; c: number }
  | { kind: "angle"; degrees: number }
  | { kind: "chain"; values: number[] }
  | { kind: "inverse"; sum: number; a: number }
  | { kind: "round"; value: number };

export interface Question {
  prompt: Text;
  explain: Text;
  answer: number;
  choices: number[];
  visual?: QuestionVisual;
}

const k = (key: string) => key as MessageKey;

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return h >>> 0;
}

/** The first lessons' choices: the answer, its authored wrong values, then the next numbers up to fill four. */
function legacyChoices(answer: number, wrong: number[], r: Random): number[] {
  const values = [...new Set([answer, ...wrong])];
  for (let filler = answer + 1; values.length < 4; filler++) if (!values.includes(filler)) values.push(filler);
  return r.shuffle(values.slice(0, 4));
}

/** Choices near the answer, in Kotlin's order of candidates, kept when `keep` says so. */
function nearChoices(answer: number, candidates: number[], keep: (n: number) => boolean, r: Random): number[] {
  const values = [answer];
  for (const n of candidates) {
    if (values.length === 4) break;
    if (keep(n) && !values.includes(n)) values.push(n);
  }
  if (values.length < 4) throw new Error(`Not enough choices for ${answer}`);
  return r.shuffle(values);
}

const half = (n: number) => Math.trunc(n / 2);

interface Made {
  q: string;
  vars: Record<string, string | number>;
  why?: string;
  whyVars?: Record<string, string | number>;
  answer: number;
  visual?: QuestionVisual;
  wrong?: number[];
}

function legacy(lesson: Lesson, r: Random): Made {
  const id = lesson.id;
  if (id.startsWith("count_")) {
    const step = Number(id.slice(6));
    const start = step * r.int(1, 9);
    const answer = start + 3 * step;
    return {
      q: "lesson.count.q",
      vars: { a: start, b: start + step, c: start + 2 * step },
      why: "lesson.count.qwhy",
      whyVars: { step, answer },
      answer,
      wrong: [answer - step, answer + step, answer + 2 * step],
    };
  }
  if (id === "add_10" || id === "add_20") {
    const limit = id === "add_10" ? 10 : 20;
    const a = r.int(2, limit - 1);
    const b = r.int(1, limit - a + 1);
    const answer = a + b;
    return { q: "lesson.add.q", vars: { a, b }, why: "lesson.add.qwhy", answer, wrong: [answer - 1, answer + 1, answer + 2], visual: { kind: "add", a, b } };
  }
  if (id === "multiply_intro") {
    const groups = r.int(2, 6);
    const items = r.int(2, 6);
    const answer = groups * items;
    return { q: `lesson.${id}.q`, vars: { groups, items }, answer, wrong: [answer - items, answer + items, answer + 1], visual: { kind: "twoStep", groups, each: items, added: 0 } };
  }
  if (id === "multiply") {
    const a = r.int(2, 10);
    const b = r.int(2, 10);
    const answer = a * b;
    return { q: `lesson.${id}.q`, vars: { a, b }, answer, wrong: [answer - a, answer + a, answer + b] };
  }
  // divisible_15
  const answer = 15 * r.int(2, 10);
  return { q: `lesson.${id}.q`, vars: {}, answer, wrong: [answer + 1, answer + 3, answer + 5] };
}

function extended(lesson: Lesson, r: Random): Made {
  const p = (a: number, b: number) => r.int(a, b);
  switch (lesson.id) {
    case "g1_count20": {
      const n = p(0, 11);
      return { q: "", vars: { n }, answer: 10 + n, visual: { kind: "tens", tens: 1, ones: n } };
    }
    case "g1_takeaway": {
      const n = p(6, 11);
      const removed = p(1, n);
      return { q: "", vars: { n, r: removed }, answer: n - removed, visual: { kind: "takeAway", total: n, removed } };
    }
    case "g1_shapes": {
      const n = p(0, 3);
      return { q: `lesson.g1_shapes.q.${n}`, why: `lesson.g1_shapes.qwhy.${n}`, vars: {}, answer: n === 0 ? 3 : 4, visual: { kind: "shape", sides: n === 0 ? 3 : 4, wide: n === 2 } };
    }
    case "g2_place": {
      const t = p(2, 9);
      const u = p(1, 10);
      return { q: "", vars: { t, u, tens: 10 * t }, answer: 10 * t + u, visual: { kind: "tens", tens: t, ones: u } };
    }
    case "g2_half": {
      const h = p(2, 11);
      return { q: "", vars: { n: 2 * h }, answer: h, visual: { kind: "parts", total: 2 * h, parts: 2 } };
    }
    case "g2_clock": {
      const h = p(1, 9);
      const kk = p(1, 4);
      return { q: "", vars: { h, k: kk }, answer: h + kk, visual: { kind: "clock", hour: h } };
    }
    case "g3_third": {
      const h = p(2, 10);
      return { q: "", vars: { n: 3 * h }, answer: h, visual: { kind: "parts", total: 3 * h, parts: 3 } };
    }
    case "g3_money": {
      const paid = p(5, 11) * 10;
      const price = p(1, paid / 5) * 5;
      return { q: "", vars: { paid, price }, answer: paid - price };
    }
    case "g3_chart": {
      const a = p(8, 16);
      const b = p(2, 8);
      return { q: "", vars: { a, b }, answer: a - b, visual: { kind: "compare", a, b, labels: ["learn.art.book", "learn.art.notebook"] } };
    }
    case "g4_fraction": {
      const d = p(2, 6);
      const n = p(1, d);
      const unit = p(2, 10);
      const whole = d * unit;
      return { q: "", vars: { whole, n, d, unit }, answer: n * unit, visual: { kind: "fractionOf", whole, n, d } };
    }
    case "g4_perimeter": {
      const a = p(5, 15);
      const b = p(2, a);
      return { q: "", vars: { a, b }, answer: 2 * (a + b), visual: { kind: "perimeter", a, b } };
    }
    case "g4_chart": {
      const a = p(2, 8);
      const b = p(2, 8);
      const c = p(2, 8);
      return { q: "", vars: { a, b, c }, answer: a + b + c, visual: { kind: "bars", values: [a, b, c] } };
    }
    case "g5_decimal": {
      const a = p(1, 8);
      const b = p(1, 10);
      return { q: "", vars: { a, b, tens: 10 * a }, answer: 10 * a + b };
    }
    case "g5_area": {
      const a = p(4, 12);
      const b = p(2, 9);
      return { q: "", vars: { a, b }, answer: a * b, visual: { kind: "area", columns: a, rows: b } };
    }
    case "g5_mean": {
      const a = p(5, 19);
      const d = p(1, 5);
      return { q: "", vars: { a: a - d, b: a, c: a + d, sum: 3 * a }, answer: a, visual: { kind: "data", values: [a - d, a, a + d] } };
    }
    case "g6_signed": {
      const a = p(2, 11);
      const rise = p(a + 2, a + 12);
      return { q: "", vars: { a, rise }, answer: rise - a, visual: { kind: "signed", start: -a, rise } };
    }
    case "g6_ratio": {
      const kk = p(2, 8);
      return { q: "", vars: { fruit: 2 * kk, k: kk }, answer: 3 * kk, visual: { kind: "ratio", a: 2, b: 3, c: 2 * kk } };
    }
    case "g6_equation": {
      const x = p(4, 22);
      const a = p(3, 13);
      return { q: "", vars: { a, sum: x + a }, answer: x, visual: { kind: "balance", left: `x + ${a}`, right: `${x + a}` } };
    }
    case "g7_rational": {
      const a = p(1, 5);
      const b = p(a + 1, 10);
      const kk = p(2, 6);
      return { q: "", vars: { a, b, den: b * kk, k: kk }, answer: a * kk };
    }
    case "g7_proportion": {
      const price = p(2, 9);
      const q = p(3, 7);
      const target = p(7, 12);
      return { q: "", vars: { q, cost: q * price, target, price }, answer: price * target, visual: { kind: "ratio", a: q, b: q * price, c: target } };
    }
    case "g7_equation": {
      const x = p(2, 14);
      const kk = p(2, 6);
      const a = p(1, 10);
      return { q: "", vars: { k: kk, a, sum: kk * x + a }, answer: x, visual: { kind: "balance", left: `${kk}x + ${a}`, right: `${kk * x + a}` } };
    }
    case "g8_gcd": {
      const common = p(2, 14);
      const [pp, qq] = ([[2, 3], [3, 4], [4, 5], [5, 6]] as const)[p(0, 4)];
      const a = common * pp;
      const b = common * qq;
      return { q: "", vars: { a, b, p: pp, q: qq }, answer: common };
    }
    case "g8_power": {
      const a = p(2, 5);
      const e = p(2, 5);
      return { q: "", vars: { a, e }, answer: a ** e, visual: { kind: "power", base: a, exponent: e } };
    }
    case "g8_equation": {
      const x = p(2, 14);
      const a = p(1, 9);
      const kk = p(2, 6);
      return { q: "", vars: { k: kk, a, total: kk * (x + a) }, answer: x, visual: { kind: "balance", left: `${kk}(x + ${a})`, right: `${kk * (x + a)}` } };
    }
  }
  throw new Error(`Unknown grade unit: ${lesson.id}`);
}

function starter(lesson: Lesson, r: Random): Made {
  const n = (a: number, b: number) => r.int(a, b);
  switch (lesson.id) {
    case "g1_compare": {
      const a = n(3, 9);
      const b = n(1, a);
      const first = r.next() < 0.5 ? a : b;
      const second = first === a ? b : a;
      return { q: "", vars: { first, second, a, b }, answer: a, visual: { kind: "compare", a: first, b: second, labels: null } };
    }
    case "g1_sort_data": {
      const a = n(4, 10);
      const b = n(1, a);
      const c = n(1, b + 1);
      return { q: "", vars: { a, b, c }, answer: Math.min(a, b, c), visual: { kind: "bars", values: [a, b, c] } };
    }
    case "g2_corners": {
      const triangle = r.next() < 0.5;
      const shape = triangle ? "triangle" : "square";
      return { q: `lesson.g2_corners.q.${shape}`, why: `lesson.g2_corners.qwhy.${shape}`, vars: {}, answer: triangle ? 3 : 4, visual: { kind: "shape", sides: triangle ? 3 : 4, wide: false } };
    }
    case "g2_simple_table": {
      const a = n(2, 8);
      const b = n(8, 14);
      const c = n(2, 8);
      return { q: "", vars: { a, b, c }, answer: b, visual: { kind: "bars", values: [a, b, c] } };
    }
    case "g3_three_digit": {
      const h = n(1, 10);
      const t = n(1, 10);
      const u = n(0, 10);
      return { q: "", vars: { value: 100 * h + 10 * t + u, t }, answer: 10 * t, visual: { kind: "hundreds", hundreds: h, tens: t, ones: u } };
    }
    case "g3_rectangle": {
      const a = n(3, 10);
      const b = n(2, a);
      return { q: "", vars: { a, b }, answer: 2 * (a + b), visual: { kind: "perimeter", a, b } };
    }
    case "g4_large_place": {
      const th = n(1, 10);
      const h = n(1, 10);
      return { q: "", vars: { value: th * 1000 + h * 100, th }, answer: th * 1000 };
    }
    case "g4_time_units": {
      const h = n(1, 6);
      return { q: "", vars: { h }, answer: 60 * h };
    }
    case "g5_large_numbers": {
      const th = n(2, 10);
      const h = n(1, 10);
      return { q: "", vars: { th, h }, answer: th * 1000 + h * 100 };
    }
    case "g5_operation_order": {
      const a = n(2, 10);
      const b = n(2, 9);
      const c = n(2, 9);
      return { q: "", vars: { a, b, c }, answer: a + b * c };
    }
    case "g5_angles": {
      const angle = n(15, 90);
      return { q: "", vars: { angle }, answer: 90 - angle, visual: { kind: "angle", degrees: angle } };
    }
    case "g5_simple_chance": {
      const red = n(2, 7);
      const blue = n(1, 6);
      return { q: "", vars: { red, blue }, answer: red + blue, visual: { kind: "chance", wanted: red, other: blue, labels: ["learn.art.red", "learn.art.blue"] } };
    }
    case "g6_polygon": {
      const edges = n(3, 9);
      return { q: "", vars: { edges }, answer: edges, visual: { kind: "polygon", sides: edges } };
    }
    case "g6_area_units": {
      const a = n(3, 10);
      const b = n(2, 9);
      return { q: "", vars: { a, b }, answer: a * b, visual: { kind: "area", columns: a, rows: b } };
    }
    case "g6_data_range": {
      const low = n(2, 9);
      const high = n(low + 3, low + 13);
      return { q: "", vars: { low, high }, answer: high - low, visual: { kind: "data", values: [low, high] } };
    }
    case "g7_mirror": {
      const d = n(2, 13);
      return { q: "", vars: { d }, answer: d, visual: { kind: "mirror", distance: d } };
    }
    case "g7_area_compare": {
      const a = n(4, 12);
      const b = n(2, 10);
      return { q: "", vars: { a, b }, answer: a * b, visual: { kind: "area", columns: a, rows: b } };
    }
    case "g7_median": {
      const a = n(2, 9);
      const b = n(a + 2, a + 10);
      const c = n(b + 2, b + 10);
      return { q: "", vars: { a, b, c }, answer: b, visual: { kind: "data", values: [a, b, c] } };
    }
    case "g7_probability": {
      const fav = n(1, 6);
      const total = fav + n(2, 8);
      return { q: "", vars: { fav, total }, answer: fav, visual: { kind: "chance", wanted: fav, other: total - fav, labels: ["learn.art.wanted", "learn.art.other"] } };
    }
    case "g8_right_triangle": {
      const [a, b, c] = ([[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17]] as const)[n(0, 4)];
      return { q: "", vars: { a, b }, answer: c, visual: { kind: "rightTriangle", a, b } };
    }
    case "g8_prism_volume": {
      const a = n(2, 7);
      const b = n(2, 6);
      const h = n(2, 5);
      return { q: "", vars: { a, b, h }, answer: a * b * h, visual: { kind: "volume", a, b, h } };
    }
    case "g8_data_probability": {
      const fav = n(1, 9);
      return { q: "", vars: { fav }, answer: fav * 10, visual: { kind: "chance", wanted: fav, other: 10 - fav, labels: ["learn.art.wanted", "learn.art.other"] } };
    }
  }
  throw new Error(`Unknown starter lesson: ${lesson.id}`);
}

function deep(lesson: Lesson, r: Random): Made {
  const n = (a: number, b: number) => r.int(a, b);
  switch (lesson.id) {
    case "g1_make_ten": {
      const a = n(2, 10);
      return { q: "", vars: { a }, answer: 10 - a, visual: { kind: "tenFrame", filled: a } };
    }
    case "g1_compare_data": {
      const a = n(5, 11);
      const b = n(2, a);
      return { q: "", vars: { a, b }, answer: a - b, visual: { kind: "compare", a, b, labels: null } };
    }
    case "g2_quarter": {
      const each = n(2, 13);
      return { q: "", vars: { n: 4 * each }, answer: each, visual: { kind: "fractionOf", whole: 4 * each, n: 1, d: 4 } };
    }
    case "g2_hundred_place": {
      const t = n(1, 11);
      const u = t === 10 ? 0 : n(0, 10);
      return { q: "", vars: { t, u, tens: 10 * t }, answer: 10 * t + u, visual: { kind: "tens", tens: t, ones: u } };
    }
    case "g3_share_equal": {
      const groups = n(2, 7);
      const each = n(2, 12);
      return { q: "", vars: { total: groups * each, groups }, answer: each, visual: { kind: "parts", total: groups * each, parts: groups } };
    }
    case "g3_quarter_of_set": {
      const each = n(2, 12);
      return { q: "", vars: { n: 4 * each }, answer: each, visual: { kind: "fractionOf", whole: 4 * each, n: 1, d: 4 } };
    }
    case "g4_same_denominator": {
      const d = n(5, 11);
      const a = n(1, d - 1);
      const b = n(a + 1, d);
      return { q: "", vars: { a, b, d }, answer: b, visual: { kind: "fractionCompare", a, b, d } };
    }
    case "g4_two_step": {
      const groups = n(2, 7);
      const each = n(2, 9);
      const added = n(1, 12);
      return { q: "", vars: { groups, each, added, product: groups * each }, answer: groups * each + added, visual: { kind: "twoStep", groups, each, added } };
    }
    case "g5_parentheses": {
      const f = n(2, 7);
      const a = n(2, 10);
      const b = n(2, 10);
      return { q: "", vars: { f, a, b, sum: a + b }, answer: f * (a + b) };
    }
    case "g5_tenths_add": {
      const w = n(1, 6);
      const t = n(1, 5);
      const e = n(1, 5);
      return { q: "", vars: { w, t, e, tenths: 10 * w + t }, answer: w * 10 + t + e };
    }
    case "g6_absolute_value": {
      const m = n(2, 20);
      return { q: "", vars: { m }, answer: m };
    }
    case "g6_pattern_rule": {
      const a = n(2, 11);
      const step = n(2, 8);
      return { q: "", vars: { a, b: a + step, c: a + 2 * step, d: a + 3 * step, step }, answer: a + 4 * step };
    }
    case "g7_fraction_sum": {
      const d = n(6, 13);
      const a = n(1, d - 2);
      const b = n(1, d - a);
      return { q: "", vars: { a, b, d }, answer: a + b };
    }
    case "g7_percent_quarter": {
      const quarter = n(3, 26);
      return { q: "", vars: { n: 4 * quarter }, answer: quarter };
    }
    case "g8_lcm": {
      const kk = n(3, 13);
      return { q: "", vars: { a: 2 * kk, b: 3 * kk }, answer: 6 * kk };
    }
    case "g8_square_root": {
      const kk = n(3, 16);
      return { q: "", vars: { sq: kk * kk, k: kk }, answer: kk };
    }
    case "g8_linear_value": {
      const m = n(2, 7);
      const b = n(1, 11);
      const x = n(2, 10);
      return { q: "", vars: { m, b, x }, answer: m * x + b };
    }
    case "g8_coordinate_mirror": {
      const x = n(2, 13);
      const y = n(1, 10);
      return { q: "", vars: { x, y }, answer: -x, visual: { kind: "coordinate", x, y } };
    }
  }
  throw new Error(`Unknown second lesson: ${lesson.id}`);
}

function journey(lesson: Lesson, r: Random): Made {
  const n = (a: number, b: number) => r.int(a, b);
  switch (lesson.id) {
    case "g2_backward_count": {
      const step = [2, 3, 4, 5][n(0, 4)];
      const max = step === 2 ? 20 : step === 3 ? 30 : step === 4 ? 40 : 100;
      const start = step * n(4, Math.floor(max / step) + 1);
      const answer = start - 3 * step;
      const values = [start, start - step, start - 2 * step];
      return {
        q: "",
        vars: { a: values[0], b: values[1], c: values[2], step },
        answer,
        wrong: [start - 2 * step, answer - step, start - step, answer + 3 * step],
        visual: { kind: "chain", values },
      };
    }
    case "g2_inverse_ops": {
      const a = n(6, 48);
      const b = n(3, 99 - a);
      return { q: "", vars: { sum: a + b, a, b }, answer: b, wrong: [a, a + b, b + 1, b - 1], visual: { kind: "inverse", sum: a + b, a } };
    }
    case "g3_story_two_step": {
      const groups = n(2, 7);
      const each = n(2, 10);
      const extra = n(1, 12);
      const product = groups * each;
      return {
        q: "",
        vars: { groups, each, extra, product },
        answer: product + extra,
        wrong: [product, product + extra * 2, groups + each + extra, groups * (each + extra)],
        visual: { kind: "twoStep", groups, each, added: extra },
      };
    }
    case "g3_data_difference": {
      const a = n(7, 20);
      const b = n(2, a);
      const answer = a - b;
      return { q: "", vars: { a, b }, answer, wrong: [a + b, a, b, answer + 1, answer - 1], visual: { kind: "compare", a, b, labels: ["learn.art.apple", "learn.art.pear"] } };
    }
    case "g4_round_tens": {
      const tens = n(101, 970);
      const u = n(1, 10);
      const value = tens * 10 + u;
      const answer = Math.floor((value + 5) / 10) * 10;
      return {
        q: "",
        vars: { value, low: tens * 10, high: (tens + 1) * 10, u },
        answer,
        wrong: [answer - 10, answer + 10, answer - 20, answer + 20, answer - 30, answer + 30],
        visual: { kind: "round", value },
      };
    }
    case "g4_unit_fraction_compare": {
      const small = n(2, 11);
      const large = n(small + 1, 21);
      return { q: "", vars: { small, large }, answer: small, wrong: [large, small + 1, large - 1, small - 1, 2, 3, 4, 5], visual: { kind: "unitFractions", small, large } };
    }
  }
  throw new Error(`Unknown journey lesson: ${lesson.id}`);
}

/** The question at `index` of a lesson run with this seed. */
export function question(lesson: Lesson, seed: number, index: number): Question {
  if (index < 0 || index >= questionCount(lesson)) throw new Error(`No question ${index} in ${lesson.id}`);
  const r = createRandom(mixSeed(seed, index, hash(lesson.id)));
  const made =
    lesson.bank === "legacy"
      ? legacy(lesson, r)
      : lesson.bank === "extended"
        ? extended(lesson, r)
        : lesson.bank === "starter"
          ? starter(lesson, r)
          : lesson.bank === "deep"
            ? deep(lesson, r)
            : journey(lesson, r);
  const { answer } = made;
  const vars = { ...made.vars, answer };
  let choices: number[];
  switch (lesson.bank) {
    case "legacy":
      choices = legacyChoices(answer, made.wrong ?? [], r);
      break;
    case "extended":
      choices = nearChoices(answer, [answer - 2, answer + 2, answer - 1, answer + 1, answer + 3, answer + 5, answer * 2, half(answer), answer + 10], (v) => v > 0, r);
      break;
    case "starter":
      choices = nearChoices(
        answer,
        [answer - 2, answer + 2, answer - 1, answer + 1, answer + 3, answer + 5, answer + 10, answer * 2, half(answer), answer + 100, answer + 1000],
        (v) => v >= 0,
        r,
      );
      break;
    case "deep":
      choices = nearChoices(
        answer,
        [answer - 1, answer + 1, answer - 2, answer + 2, -answer, answer + 3, answer + 5, answer * 2, answer - 5, answer + 10, answer - 10, answer - 20, answer + 20],
        // A grade-2 place-value choice stays within 0-100.
        (v) => lesson.id !== "g2_hundred_place" || (v >= 0 && v <= 100),
        r,
      );
      break;
    case "journey": {
      const fallback = [answer - 1, answer + 1, answer - 2, answer + 2, answer - 10, answer + 10, answer - 20, answer + 20];
      for (let v = 2; v <= 20; v++) fallback.push(v);
      // Every rounding choice is another four-digit ten, every unit-fraction choice a real denominator: no option
      // gives itself away.
      choices = nearChoices(
        answer,
        [...(made.wrong ?? []), ...fallback],
        (v) =>
          v >= 0 &&
          (lesson.id !== "g4_round_tens" || (v % 10 === 0 && v >= 1000 && v <= 9999)) &&
          (lesson.id !== "g4_unit_fraction_compare" || (v >= 2 && v <= 20)),
        r,
      );
      break;
    }
  }
  return {
    prompt: { key: k(made.q || `lesson.${lesson.id}.q`), vars },
    explain: { key: k(made.why ?? (made.q ? `${made.q.replace(/\.q(\.|$)/, ".qwhy$1")}` : `lesson.${lesson.id}.qwhy`)), vars: { ...made.vars, ...made.whyVars, answer } },
    answer,
    choices,
    visual: made.visual,
  };
}

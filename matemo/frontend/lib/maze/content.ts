import { formatNumber as f } from "../operations/curriculum";
import type { Random } from "../random";
import { around, frac } from "../space/content";

/**
 * The maze's gates after the 2024 programme (Türkiye Yüzyılı Maarif Modeli): every gate is a word problem, the
 * programme's "günlük yaşam problemleri" of each grade, which no other game asks. The eight regions are eight kinds of
 * problem, the same in every grade, each grade with its own numbers and ideas, a step further by difficulty:
 *
 * 0 meadow, put together and take apart: the result, the change, the start unknown (MAT.1.2.1, 2.2.1, 3.2.6,
 *   4.2.7, 5.1.2); decimals and fractions (6.1.7); integers in temperatures and depths (7.1.4); powers (8.1.1).
 * 1 stream, comparing: how many more, more and fewer, the "consistent language" trap, times as many; decimals (6),
 *   differences across zero (7), powers of ten and square roots (8.1.1-2).
 * 2 garden, equal groups: skip counting (1.1.5), multiplication and division (2.2.4 …), the remainder's meaning
 *   (4.2.7, 5.1.2), common multiples and divisors (6.1.4), proportion (7.1.7), square arrangements (8.1.2).
 * 3 bridge, measuring: hand spans and clips (1.1.8), cm, m, kg (2.1.10-11), mm, g and perimeter (3; the programme
 *   converts within units "ton ve kilometre hariç"), km, ton and litres (4), rectangles (5.4.4), units with decimals, triangles and circles (6.1.8, 6.4), prisms (7.4),
 *   Pythagoras and the cylinder (8.3.6, 8.4).
 * 4 cave, several steps: in grade 1 the programme asks one-step problems only, so the cave is the equals sign there
 *   (both sides the same, MAT.1.3); two steps (2), the four operations (3-5), fractions of what is left (6), equations
 *   from a story (7.2.2), several ideas at once (8).
 * 5 market, money: notes and coins (1.1.9, 2.1.8), lira and kuruş (3.1.16), budgets (4-5), percent (6.1.7, 7),
 *   tariffs as linear functions (8.2.4).
 * 6 castle, part and whole: places in a queue (1.1.3), halves and quarters (2.1.7), unit fractions of a set
 *   (3.1.10), a fraction of an amount and the whole from a part (4.1.10-12, 5), fraction as division (6.1.6),
 *   rational parts (7), probability (8.7).
 * 7 summit: one of each, the final.
 *
 * Texts come out as keys with values (under `maze.`), never finished sentences.
 */

export interface Text {
  key: string;
  vars?: Record<string, string | number | Text>;
}
/** One problem: its story's key (`p.<id>`, with `.hint` and `.explain`), the values, the answer and the likely slips. */
export interface Problem {
  id: string;
  vars: Record<string, string | number | Text>;
  answer: string;
  wrong: string[];
}
export type Maker = (r: Random, d: 0 | 1 | 2) => Problem;
export const FAMILIES = 7;

const T = (key: string, vars?: Text["vars"]): Text => ({ key: `maze.${key}`, vars });
const ri = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);
const pick = <X>(r: Random, xs: readonly X[]): X => xs[r.int(0, xs.length)];
const chance = (r: Random, p = 0.5) => r.next() < p;
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a: number, b: number) => (a * b) / gcd(a, b);
const sup = (n: number) =>
  String(n)
    .split("")
    .map((d) => (d === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]))
    .join("");
const round1 = (x: number) => Math.round(x * 100) / 100;

const NAMES = ["Ada", "Ali", "Can", "Ece", "Elif", "Emir", "Kerem", "Zeynep", "Defne", "Mert", "Deniz", "Yusuf"] as const;
const ITEMS = ["marble", "pencil", "sticker", "apple", "cookie", "book", "shell", "card"] as const;
function people(r: Random): [string, string] {
  const [a, b] = r.shuffle(NAMES);
  return [a, b];
}
const item = (id: string) => T(`item.${id}`);

/** Values as the story writes them: numbers in Turkish form. */
function V(vars: Record<string, string | number | Text>): Problem["vars"] {
  return Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === "number" ? f(v) : v]));
}
function P(id: string, vars: Record<string, string | number | Text>, answer: number, errors: number[], step = 1, min = 0, r?: Random): Problem {
  const wrong = r ? around(r, answer, step, min, errors) : errors;
  return { id, vars: V({ ...vars, n: answer }), answer: f(answer), wrong: wrong.map(f) };
}
const L = (id: string, vars: Record<string, string | number | Text>, answer: string, wrong: string[]): Problem => ({
  id,
  vars: V({ ...vars, n: answer }),
  answer,
  wrong: [...new Set(wrong)].filter((w) => w !== answer),
});

/** A whole number in steps of `step` within [lo, hi]. */
const num = (r: Random, lo: number, hi: number, step = 1) => ri(r, Math.ceil(lo / step), Math.floor(hi / step)) * step;

// ———————————————————————————————————————— 0 · put together, take apart

type Range = { lo: number; hi: number; step: number };
/** The largest number of a grade's stories, by difficulty. */
const RANGE: Record<number, [Range, Range, Range]> = {
  1: [
    { lo: 3, hi: 10, step: 1 },
    { lo: 8, hi: 20, step: 1 },
    { lo: 8, hi: 20, step: 1 },
  ],
  2: [
    { lo: 20, hi: 60, step: 1 },
    { lo: 30, hi: 100, step: 1 },
    { lo: 30, hi: 100, step: 1 },
  ],
  3: [
    { lo: 200, hi: 990, step: 10 },
    { lo: 200, hi: 999, step: 1 },
    { lo: 200, hi: 999, step: 1 },
  ],
  4: [
    { lo: 2000, hi: 9900, step: 100 },
    { lo: 2000, hi: 9990, step: 10 },
    { lo: 2000, hi: 9999, step: 1 },
  ],
  5: [
    { lo: 20000, hi: 99000, step: 1000 },
    { lo: 20000, hi: 999000, step: 100 },
    { lo: 20000, hi: 999999, step: 1 },
  ],
};

/** Two parts of a whole c, each at least one step. */
function parts(r: Random, g: { lo: number; hi: number; step: number }): [number, number, number] {
  const c = num(r, g.lo, g.hi, g.step);
  const a = num(r, g.step, c - g.step, g.step);
  return [a, c - a, c];
}

function joinSeparate(r: Random, d: 0 | 1 | 2, grade: number): Problem {
  const g = RANGE[grade][d];
  const big = grade >= 4;
  const [a, b, c] = parts(r, g);
  const [name] = people(r);
  const it = item(pick(r, ITEMS));
  const s = g.step;
  const k = (id: string) => (big ? `big.${id}` : id);
  if (d === 0)
    return chance(r)
      ? P(k("join"), { name, a, b, item: it }, c, [c - 2 * b > 0 ? a - b : c + s, c + 10 * s], s, 0, r)
      : P(k("separate"), { name, a: c, b, item: it }, a, [c + b, Math.abs(a - b)], s, 0, r);
  if (d === 1)
    return chance(r)
      ? P(k("change"), { name, a, c, item: it }, b, [c + a, c], s, 0, r)
      : P(k("changeOut"), { name, a: c, c: a, item: it }, b, [c + a, a], s, 0, r);
  return chance(r)
    ? P(k("start"), { name, b, c: a, item: it }, c, [Math.abs(a - b), a], s, 0, r)
    : P(k("startIn"), { name, b, c, item: it }, a, [c + b, b], s, 0, r);
}

/** Decimals and fractions put together (6). */
function decimalsJoin(r: Random, d: 0 | 1 | 2): Problem {
  const [name, name2] = people(r);
  if (d < 2) {
    const a = ri(r, 11, 49) / 10 + (d === 1 ? ri(r, 1, 9) / 100 : 0);
    const b = ri(r, 11, 39) / 10 + (d === 1 ? ri(r, 1, 9) / 100 : 0);
    if (chance(r)) {
      const n = round1(a + b);
      return P("decJoin", { name, a, b }, n, [round1(n + 1), round1(n - 0.1), round1(a + b * 10) > 100 ? round1(n + 10) : round1(Math.floor(a) + Math.floor(b) + (((a * 10) % 10) + ((b * 10) % 10)) / 100)], d === 1 ? 0.01 : 0.1, 0, r);
    }
    const [x, y] = a > b ? [a, b] : [b, a];
    const n = round1(x - y);
    return P("decLeft", { name, a: x, b: y }, n, [round1(x + y), round1(n + 1), round1(n + 0.1)], d === 1 ? 0.01 : 0.1, 0, r);
  }
  for (;;) {
    const [p, q] = r.shuffle([2, 3, 4, 5, 6, 8]).slice(0, 2);
    const a = ri(r, 1, p - 1);
    const b = ri(r, 1, q - 1);
    if (a * q + b * p >= p * q || gcd(a, p) !== 1 || gcd(b, q) !== 1) continue;
    const n = frac(a * q + b * p, p * q);
    const wrong = [frac(a + b, p + q), frac(a + b, p * q), frac(p * q - a * q - b * p, p * q), frac(a * b, p * q)];
    return L("fracJoin", { name, name2, x: `${a}/${p}`, y: `${b}/${q}` }, n, wrong);
  }
}

/** Integers: temperatures, depths, floors (7). */
function integers(r: Random, d: 0 | 1 | 2): Problem {
  const s = (n: number) => f(n);
  if (d === 0) {
    const a = -ri(r, 2, 12);
    const b = ri(r, 3, 20);
    const n = a + b;
    return { id: "temp", vars: V({ a: s(a), b, n: s(n) }), answer: s(n), wrong: [s(-a + b), s(a - b), s(-n)].filter((w) => w !== s(n)).concat(s(n + 1)) };
  }
  if (d === 1) {
    const a = pick(r, [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8]);
    const b = ri(r, 9, 18);
    const n = a - b;
    return { id: "tempDrop", vars: V({ a: s(a), b, n: s(n) }), answer: s(n), wrong: [s(b - a), s(a + b), s(n - 1), s(-n), s(n + 1)].filter((w, i, all) => w !== s(n) && all.indexOf(w) === i) };
  }
  const a = ri(r, 20, 60);
  const b = ri(r, 5, 18);
  const c = ri(r, 3, 15);
  // A diver at −a m rises b m, then dives c m.
  const n = -a + b - c;
  return { id: "diver", vars: V({ a, b, c, n: s(n) }), answer: s(n), wrong: [s(a - b + c), s(-a + b + c), s(-a - b - c), s(n + 1)].filter((w, i, all) => w !== s(n) && all.indexOf(w) === i) };
}

/** Powers (8). */
function powers(r: Random, d: 0 | 1 | 2): Problem {
  if (d === 0) {
    const base = pick(r, [2, 2, 3]);
    const h = base === 2 ? ri(r, 4, 8) : ri(r, 3, 5);
    const a = ri(r, 1, base === 2 ? 5 : 3);
    const n = a * base ** h;
    return P(base === 2 ? "double" : "triple", { a, h, pw: `${base}${sup(h)}` }, n, [a * base * h, a * base ** (h - 1), a * base ** (h + 1), (a * base) ** h], 1, 1, r);
  }
  if (d === 1) {
    const a = ri(r, 2, 5);
    const b = ri(r, 2, 6);
    const ten = (e: number) => `10${sup(e)}`;
    return L("tens", { a: ten(a), b: ten(b) }, ten(a + b), [ten(a * b), `20${sup(a + b)}`, ten(Math.abs(a - b) || a + b + 2), ten(a + b + 1), `100${sup(a + b)}`]);
  }
  const c = ri(r, 2, 9);
  const k = ri(r, 2, 5);
  // Light: about 3 × 10⁵ km a second; c × 10^k seconds.
  const coef = 3 * c;
  const e = 5 + k;
  const label = (m: number, x: number) => (m >= 10 ? `${f(m / 10)} × 10${sup(x + 1)}` : `${f(m)} × 10${sup(x)}`);
  return L("light", { t: `${c} × 10${sup(k)}` }, label(coef, e), [label(coef, 5 * k), label(3 + c, e), label(coef, e + 1), label(coef, e - 1)]);
}

// ———————————————————————————————————————— 1 · comparing

function compare(r: Random, d: 0 | 1 | 2, grade: number): Problem {
  const g = RANGE[grade][d];
  const s = g.step;
  const [name, name2] = people(r);
  // Thousands of marbles would be no story: from grade 4 the children collect points in a game.
  const it = grade >= 4 ? item("point") : item(pick(r, ITEMS));
  const a = num(r, g.lo / 2, g.hi, s);
  const b = num(r, s, a - s, s);
  const diff = a - b;
  const big = grade >= 4;
  if (d === 0) return P(big ? "big.diff" : "diff", { name, name2, a, b, item: it }, diff, [a + b, a], s, 0, r);
  if (d === 1) {
    if (grade >= 3 && chance(r, 0.4)) {
      const k = ri(r, 2, grade === 3 ? 5 : 9);
      const base = num(r, s, Math.max(s, Math.floor(g.hi / k)), s);
      return P("times", { name, name2, b: base, k, item: it }, base * k, [base + k, base * (k + 1)], base, 0, r);
    }
    return chance(r)
      ? P("more", { name, name2, b, d: diff, item: it }, a, [b - diff > 0 ? b - diff : a + s, a + diff], s, 0, r)
      : P("fewer", { name, name2, b: a, d: diff, item: it }, b, [a + diff, a], s, 0, r);
  }
  if (grade >= 3 && chance(r, 0.3)) {
    const k = ri(r, 2, 9);
    const base = num(r, s, Math.max(s, Math.floor(g.hi / k)), s);
    return P("howManyTimes", { name, name2, a: base * k, b: base, item: it }, k, [base * k - base, k + 1], 1, 2, r);
  }
  // Consistent-language trap: "this is d more than the friend's".
  return chance(r)
    ? P("trapMore", { name, a, d: diff, item: it }, b, [a + diff, diff], s, 0, r)
    : P("trapFewer", { name, a: b, d: diff, item: it }, a, [b - diff > 0 ? b - diff : a + 2 * s, diff], s, 0, r);
}

function decimalsCompare(r: Random, d: 0 | 1 | 2): Problem {
  const [name, name2] = people(r);
  const a = ri(r, 31, 99) / 10 + (d > 0 ? ri(r, 1, 9) / 100 : 0);
  const b = ri(r, 10, Math.floor(a * 10) - 3) / 10 + (d > 0 ? ri(r, 1, 9) / 100 : 0);
  const [x, y] = a > b ? [a, b] : [b, a];
  const diff = round1(x - y);
  const step = d > 0 ? 0.01 : 0.1;
  if (d === 0) return P("runDiff", { name, name2, a: x, b: y }, diff, [round1(x + y), round1(diff + 1)], step, 0, r);
  if (d === 1) return P("runMore", { name, name2, b: y, d: diff }, x, [round1(y - diff) > 0 ? round1(y - diff) : round1(x + 1), round1(x + diff)], step, 0, r);
  return P("runTrap", { name, a: x, d: diff }, y, [round1(x + diff), diff], step, 0, r);
}

/** Across zero (7): the gap between a high and a low. */
function integerGap(r: Random, d: 0 | 1 | 2): Problem {
  if (d === 2) {
    const a = ri(r, 11, 49) / 10;
    const b = -ri(r, 11, 49) / 10;
    const n = round1(a - b);
    return P("tempGapDec", { a, b: f(b) }, n, [round1(a + b) > 0 ? round1(a + b) : round1(n + 1), round1(n + 1)], 0.1, 0, r);
  }
  const a = d === 0 ? ri(r, 3, 15) : ri(r, 200, 2500);
  const b = d === 0 ? -ri(r, 2, 12) : -ri(r, 20, 400);
  const n = a - b;
  return P(d === 0 ? "tempGap" : "heightGap", { a, b: f(b), c: -b }, n, [a + b > 0 ? a + b : n + 1, Math.abs(a + b) + 2], 1, 0, r);
}

/** Powers of ten and square roots compared (8). */
function powerCompare(r: Random, d: 0 | 1 | 2): Problem {
  if (d === 0) {
    for (;;) {
      const s = ri(r, 6, 15);
      const t = ri(r, 3, s - 1);
      const diff = s - t;
      return P("sideDiff", { p: s * s, q: t * t, s, t }, diff, [s * s - t * t, Math.sqrt(s * s - t * t) % 1 === 0 ? Math.sqrt(s * s - t * t) : s + t], 1, 1, r);
    }
  }
  if (d === 1) {
    const a = ri(r, 8, 12);
    const b = ri(r, 3, a - 2);
    const ten = (e: number) => `10${sup(e)}`;
    return L("starsTimes", { a: ten(a), b: ten(b) }, ten(a - b), [ten(a + b), `${a - b}`, ten(a), `${a}/${b}`]);
  }
  const a = ri(r, 2, 9);
  const k = ri(r, 2, 6);
  // A virus of a × 10⁻⁷ m and a bacterium of (a·k) × 10⁻⁶ m: the bacterium is 10k times as long.
  return P("micro", { a, b: a * k }, 10 * k, [k, 100 * k, 10 * k + 10], 10, 1, r);
}

// ———————————————————————————————————————— 2 · equal groups

const COUNT_BY: Record<number, string> = { 2: "count.2", 5: "count.5", 10: "count.10" };
function skipCount(r: Random, d: 0 | 1 | 2): Problem {
  const k = d === 0 ? 2 : pick(r, [2, 5, 10]);
  const n0 = ri(r, 2, Math.floor(20 / k));
  const it = item(pick(r, ITEMS));
  const seq = Array.from({ length: n0 }, (_, i) => (i + 1) * k).join(", ");
  if (d < 2) return P("skip", { a: n0, b: k, kw: T(COUNT_BY[k]), item: it, seq }, n0 * k, [n0 + k, (n0 + 1) * k, (n0 - 1) * k], 1, 1, r);
  return P("skipGroups", { p: n0 * k, b: k, kw: T(COUNT_BY[k]), item: it, seq }, n0, [n0 * k - k, n0 + 1, k], 1, 1, r);
}

/** Multiplication and division stories; with remainders to read from grade 4. */
function groups(r: Random, d: 0 | 1 | 2, grade: number): Problem {
  const it = item(pick(r, ITEMS));
  const tables = grade === 2 ? [2, 3, 4, 5, 10] : [2, 3, 4, 5, 6, 7, 8, 9];
  if (grade <= 3) {
    // Grade 3 divides and multiplies two-digit numbers by one-digit ones.
    const a = grade === 3 && d > 0 ? ri(r, 11, d === 1 ? 25 : 39) : ri(r, 2, grade === 2 ? 10 : 9);
    const b = pick(r, tables);
    const p = a * b;
    if (d === 0 && grade === 3) {
      // Rows and columns (the array model), with the tables grade 2 left out: 6, 7, 8, 9.
      const c = ri(r, 6, 9);
      return P("rows", { a, b: c }, a * c, [a + c, a * c - c, a * c + c], 1, 1, r);
    }
    if (d === 0) return P("groups", { a, b, item: it }, p, [a + b, p - b, p + b], 1, 1, r);
    if (d === 1 && grade === 3)
      return chance(r) ? P("share", { p, a: b, item: it }, a, [p - b, b, a + 1], 1, 1, r) : P("measureOut", { p, b, item: it }, a, [p - b, b, a + 1], 1, 1, r);
    if (d === 1) return chance(r) ? P("share", { p, a, item: it }, b, [p - a, a, b + 1], 1, 1, r) : P("measureOut", { p, b, item: it }, a, [p - b, b, a + 1], 1, 1, r);
    if (grade === 2) {
      const [name, name2] = people(r);
      const c = ri(r, 1, 5);
      return P("twoGroups", { name, name2, a: Math.min(a, 5), b, c, item: it }, (Math.min(a, 5) + c) * b, [Math.min(a, 5) + c + b, Math.min(a, 5) * b + c, (Math.min(a, 5) + c) * b + b], 1, 1, r);
    }
    return P("groups", { a, b, item: it }, p, [a + b, a * 10 + b, p + b], 1, 1, r);
  }
  const bMax = grade === 4 ? 9 : 25;
  const b = ri(r, 3, bMax);
  if (d === 0) {
    const a = grade === 4 ? ri(r, 12, 250) : ri(r, 25, 120);
    const bb = grade === 4 ? ri(r, 3, 9) : ri(r, 12, 45);
    return P("groups", { a, b: bb, item: it }, a * bb, [a + bb, a * bb + bb, a * bb - bb], bb, 1, r);
  }
  const q = ri(r, 4, grade === 4 ? 40 : 90);
  const rem = ri(r, 1, b - 1);
  const p = b * q + rem;
  if (d === 1 && grade === 5)
    // The remainder read two ways (5.1.2): who is left out, or how many more fill the last team.
    return chance(r) ? P("remainder", { p, b, q }, rem, [q, b - rem, rem + 1], 1, 0, r) : P("fillUp", { p, b, q, rem }, b - rem, [rem, q, b - rem + 1], 1, 1, r);
  if (d === 1) return chance(r) ? P("remainder", { p, b, q }, rem, [q, b - rem, rem + 1], 1, 0, r) : P("measureOut", { p: b * q, b, item: it }, q, [q + 1, b * q - b, q - 1], 1, 1, r);
  if (grade === 5 && chance(r)) {
    // The remainder decides, then the cost follows: two steps.
    const c = ri(r, 4, 30) * 50;
    return P("busCost", { p, b, c, q, rem, k: q + 1 }, (q + 1) * c, [q * c, (q + 2) * c, rem * c], c, c, r);
  }
  return chance(r) ? P("ceil", { p, b, q, rem }, q + 1, [q, rem, q + 2], 1, 1, r) : P("floor", { p, b, q, rem }, q, [q + 1, rem, q - 1], 1, 1, r);
}

/** Common multiples and divisors (6.1.4). */
function gcdLcm(r: Random, d: 0 | 1 | 2): Problem {
  for (;;) {
    const g = ri(r, 2, 12);
    const [x, y] = r.shuffle([2, 3, 4, 5, 7]).slice(0, 2);
    const [a, b] = [g * x, g * y].sort((p, q) => p - q);
    if (b > 120) continue;
    if (d === 0) return P("bells", { a, b }, lcm(a, b), [a * b, a + b, gcd(a, b), b], 1, 1, r);
    if (d === 1) return P("gcdGroups", { a, b, x, y }, gcd(a, b), [lcm(a, b), x + y, gcd(a, b) * 2, b - a], 1, 1, r);
    const tiles = (a / g) * (b / g);
    return P("tiles", { a, b, s: g }, tiles, [g, a * b, lcm(a, b), tiles + g], 1, 1, r);
  }
}

/** Proportion (7.1.7). */
function proportion(r: Random, d: 0 | 1 | 2): Problem {
  if (d === 0) {
    const unit = ri(r, 3, 25) * 5;
    const a = ri(r, 2, 5);
    const b = ri(r, a + 1, 12);
    return P("unitRate", { a, p: unit * a, b, u: unit }, unit * b, [unit * a + b, unit * (b - a), unit * a * b], unit, 1, r);
  }
  if (d === 1) {
    const k = ri(r, 2, 12) * 5;
    const a = ri(r, 2, 15) + pick(r, [0, 0.5]);
    return P("map", { k, a }, a * k, [a + k, k, a * k * 10], k, 1, r);
  }
  for (;;) {
    const [name, name2] = people(r);
    const a = ri(r, 1, 5);
    const b = ri(r, a + 1, 9);
    if (gcd(a, b) !== 1) continue;
    const unit = ri(r, 3, 15);
    const p = (a + b) * unit;
    return P("ratioSplit", { name, name2, p, a, b, u: unit }, a * unit, [b * unit, Math.round(p / a), p - b], unit, 1, r);
  }
}

/** Square arrangements and square roots (8.1.2). */
function squares(r: Random, d: 0 | 1 | 2): Problem {
  if (d === 0) {
    const s = ri(r, 6, 32);
    return P("squareRows", { p: s * s }, s, [Math.round((s * s) / 2), s * 4, s + 1], 1, 1, r);
  }
  if (d === 1) {
    const s = ri(r, 5, 32);
    return P("squarePerimeter", { p: s * s, s }, 4 * s, [s, s * s * 4, 2 * s], 4, 4, r);
  }
  for (;;) {
    const p = ri(r, 20, 150);
    const k = Math.floor(Math.sqrt(p));
    if (k * k === p) continue;
    const lab = (x: number) => `${x} – ${x + 1}`;
    return L("squareBetween", { p, lo: k, lo2: k * k, hi: k + 1, hi2: (k + 1) * (k + 1) }, lab(k), [lab(k + 1), lab(k - 1), lab(Math.floor(p / 4)), lab(k + 2)]);
  }
}

// ———————————————————————————————————————— 3 · measuring

function measure(r: Random, d: 0 | 1 | 2, grade: number): Problem {
  const [name] = people(r);
  switch (grade) {
    case 1: {
      if (d === 0) {
        const a = ri(r, 5, 12);
        const b = ri(r, 2, a - 1);
        return P("spans", { a, b }, a - b, [a + b, a], 1, 0, r);
      }
      if (d === 1) {
        const a = ri(r, 2, 9);
        const b = ri(r, 2, 9);
        return P("clips", { a, b }, a + b, [Math.abs(a - b) || a + b + 2, a + b + 1], 1, 0, r);
      }
      const a = ri(r, 6, 15);
      const b = ri(r, 2, a - 2);
      return P("clipsShort", { a, b }, a - b, [a + b, b, a - b + 1], 1, 1, r);
    }
    case 2: {
      if (d === 0) {
        const a = ri(r, 12, 55);
        const b = ri(r, 11, 44);
        return P("ropes", { a, b }, a + b, [Math.abs(a - b), a + b + 10], 1, 1, r);
      }
      if (d === 1) {
        const a = ri(r, 12, 88);
        return P("meterCut", { a }, 100 - a, [a, 100 + a, 10 - (a % 10)], 1, 1, r);
      }
      const a = pick(r, [2, 3, 4, 5]);
      const k = ri(r, 2, 10);
      return P("flourPacks", { a, k }, a * k, [a + k, a * k + a], a, 1, r);
    }
    case 3: {
      if (d === 0) {
        const a = ri(r, 1, 9);
        const b = ri(r, 5, 95);
        return P("mToCm", { a, b }, a * 100 + b, [a * 10 + b, a + b, a * 1000 + b], 10, 1, r);
      }
      if (d === 1) {
        if (chance(r)) {
          const a = ri(r, 2, 40) * 10;
          return P("mmToCm", { a }, a / 10, [a * 10, a / 100 >= 1 ? a / 100 : a + 10, a], 1, 1, r);
        }
        const b = ri(r, 1, 19) * 50;
        return P("sugarLeft", { b }, 1000 - b, [100 - b > 0 ? 100 - b : 1000 + b, b], 50, 1, r);
      }
      const [a, b, c] = [ri(r, 8, 40), ri(r, 8, 40), ri(r, 8, 40)];
      if (a + b <= c || a + c <= b || b + c <= a) return measure(r, d, grade);
      return P("triFence", { a, b, c }, a + b + c, [a + b, a * b, a + b + c + 10], 1, 1, r);
    }
    case 4: {
      if (d === 0) {
        if (chance(r)) {
          const a = ri(r, 1, 9);
          const b = ri(r, 5, 995);
          return P("ton", { a, b }, a * 1000 + b, [a * 100 + b, a + b, a * 10000 + b], 100, 1, r);
        }
        const a = ri(r, 2, 5);
        const b = ri(r, 1, 19) * 50;
        return P("kmLeft", { a, b }, a * 1000 - b, [a * 100 - b > 0 ? a * 100 - b : a * 1000 + b, a * 1000 + b], 50, 1, r);
      }
      if (d === 1) {
        if (chance(r)) {
          const b = pick(r, [100, 200, 250, 500]);
          const l = ri(r, 1, 3);
          return P("cups", { l, b }, (l * 1000) / b, [(l * 100) / b > 1 ? (l * 100) / b : l * 3, l * 10, (l * 1000) / b + 1], 1, 1, r);
        }
        const a = ri(r, 2, 9) * 50;
        const k = ri(r, 2, 8);
        return P("laps", { a, k }, a * k, [a + k, a * k * 10, a * (k + 1)], a, 1, r);
      }
      const a = ri(r, 6, 40);
      const g = ri(r, 1, 4);
      return P("fenceGap", { a, g }, 4 * a - g, [4 * a, 4 * a + g, a * a - g], 1, 1, r);
    }
    case 5: {
      const a = ri(r, 8, 30);
      const b = ri(r, 3, a - 2);
      if (d === 0) return P("fence", { a, b }, 2 * (a + b), [a + b, a * b, 2 * a + b], 2, 1, r);
      if (d === 1) {
        const p = ri(r, 4, 25) * 10;
        return P("carpet", { a: Math.min(a, 9), b: Math.min(b, 8), p }, Math.min(a, 9) * Math.min(b, 8) * p, [2 * (Math.min(a, 9) + Math.min(b, 8)) * p, Math.min(a, 9) * Math.min(b, 8) + p], p, 1, r);
      }
      return P("otherSide", { s: a * b, a, b }, 2 * (a + b), [b, a * b, 2 * a + b, a + b], 2, 1, r);
    }
    case 6: {
      if (d === 0) {
        const a = ri(r, 11, 95) / 10;
        return P("kmToM", { a }, a * 1000, [a * 100, a * 10, a * 10000], 100, 1, r);
      }
      if (d === 1) {
        const a = ri(r, 4, 20);
        const h = ri(r, 2, 15) * 2;
        return P("triangleField", { a, h }, (a * h) / 2, [a * h, a + h, (a * h) / 4 % 1 === 0 ? (a * h) / 4 : a * h + 2], 1, 1, r);
      }
      const rad = ri(r, 2, 25);
      return chance(r)
        ? P("poolFence", { r: rad }, 6 * rad, [3 * rad, 3 * rad * rad, 2 * rad], 1, 1, r)
        : P("poolFenceD", { c: 2 * rad }, 6 * rad, [12 * rad, 3 * rad, 4 * rad], 1, 1, r);
    }
    case 7: {
      if (d === 0) {
        for (;;) {
          const [a, b, c] = [ri(r, 2, 10) * 10, ri(r, 2, 8) * 5, ri(r, 2, 8) * 5];
          const v = a * b * c;
          if (v % 1000 !== 0) continue;
          return P("aquarium", { a, b, c, v }, v / 1000, [v / 100, v, v / 10000 >= 1 ? v / 10000 : v / 1000 + 10], 1, 1, r);
        }
      }
      if (d === 1) {
        const v = ri(r, 4, 30) * 10;
        const q = pick(r, [2, 4, 5, 10]);
        if (v % q !== 0) return measure(r, d, grade);
        return P("tankFill", { v, q }, v / q, [v * q, v - q, v / q + 10], 1, 1, r);
      }
      const [a, b, c] = [ri(r, 2, 9), ri(r, 2, 9), ri(r, 2, 9)];
      return P("paintBox", { a, b, c }, 2 * (a * b + b * c + c * a), [a * b * c, a * b + b * c + c * a, 2 * (a + b + c)], 2, 1, r);
    }
    default: {
      const [p, q, z] = pick(r, [
        [3, 4, 5],
        [6, 8, 10],
        [5, 12, 13],
        [9, 12, 15],
        [8, 15, 17],
        [12, 16, 20],
        [15, 20, 25],
        [7, 24, 25],
        [10, 24, 26],
        [20, 21, 29],
        [12, 35, 37],
        [9, 40, 41],
      ]);
      const [x, y] = chance(r) ? [p, q] : [q, p];
      if (d === 0) return P("ladder", { c: z, a: x }, y, [z - x, z + x, z * z - x * x], 1, 1, r);
      if (d === 1) return P("diagonalPath", { a: x, b: y }, z, [x + y, x * y, z + 1], 1, 1, r);
      const rad = pick(r, [10, 20, 30]);
      const h = ri(r, 1, 8) * 10;
      const v = 3 * rad * rad * h;
      return P("bucket", { r: rad, h, v }, v / 1000, [v / 100, (2 * rad * h * 3) / 1000 >= 1 ? (2 * rad * h * 3) / 1000 : v / 1000 + 6, v / 1000 + 3], 3, 1, r);
    }
  }
}

// ———————————————————————————————————————— 4 · several steps

function steps(r: Random, d: 0 | 1 | 2, grade: number): Problem {
  if (grade === 1) {
    const [name, name2] = people(r);
    if (d === 0) {
      const a = ri(r, 3, 12);
      const b = ri(r, 2, 20 - a);
      return P("birds", { a, b }, a + b, [a > b ? a - b : a + b + 2, a + b + 1], 1, 0, r);
    }
    if (d === 1) {
      // Both sides the same: how many more for the smaller.
      const a = ri(r, 6, 18);
      const b = ri(r, 2, a - 2);
      return P("equalize", { name, name2, a, b }, a - b, [a + b, a, b], 1, 1, r);
    }
    // a + b = c + ?: the equals sign as "the same as", not "the answer is".
    for (;;) {
      const a = ri(r, 2, 9);
      const b = ri(r, 2, 9);
      const c = ri(r, 2, a + b - 1);
      if (c === a || c === b) continue;
      return P("balance", { name, name2, a, b, c }, a + b - c, [a + b, a + b + c, c], 1, 1, r);
    }
  }
  if (grade === 2) {
    const a = ri(r, 2, 5);
    const b = pick(r, [2, 3, 4, 5, 10]);
    const c = ri(r, 1, a * b - 1);
    if (d === 0) {
      const x = ri(r, 30, 70);
      const y = ri(r, 5, 25);
      const z = ri(r, 5, 25);
      return P("bus", { a: x, b: y, c: z }, x - y + z, [x + y + z, x - y - z, x - y], 1, 0, r);
    }
    if (d === 1) return P("packsLost", { a, b, c }, a * b - c, [a * b + c, a + b - c > 0 ? a + b - c : a * b, a * b], 1, 0, r);
    const e = ri(r, 2, 9);
    return P("packsMore", { a, b, c: e }, a * b + e, [a * b - e, (a + e) * b, a + b + e], 1, 0, r);
  }
  if (grade <= 5) {
    if (d === 0 && grade === 5) {
      const a = ri(r, 12, 40);
      const b = ri(r, 12, 90) * 10;
      const c = ri(r, Math.floor((a * b) / 3), a * b - 1);
      return P("stadium", { a, b, c }, a * b - c, [a * b + c, a * b, c - a * b / 2 > 0 ? Math.round(c - (a * b) / 2) : a + b], 1, 0, r);
    }
    if (d === 0) {
      // Grade 3 multiplies by one digit, grade 4 two digits by two.
      const a = grade === 3 ? ri(r, 3, 9) : ri(r, 12, 30);
      const b = grade === 3 ? ri(r, 12, 35) : ri(r, 21, 35);
      const c = ri(r, 5, a * b - 5);
      return P("classes", { a, b, c }, a * b - c, [a * b + c, a + b - c > 0 ? a + b - c : a * b, a * b], 1, 0, r);
    }
    if (d === 1) {
      // Boxes of b, shared out by c classes: one-digit sharing in 3-4, two-digit in 5.
      const c = grade === 5 ? ri(r, 12, 25) : ri(r, grade === 3 ? 2 : 3, 9);
      const a = c * (grade === 3 ? ri(r, 2, 6) : grade === 4 ? ri(r, 5, 20) : ri(r, 20, 60));
      const b = grade === 3 ? ri(r, 3, 12) : ri(r, 12, grade === 4 ? 40 : 50);
      return P("boxesShare", { a, b, c, t: a * b }, (a * b) / c, [a * b, a * b - c, (a * b) / c + c], 1, 1, r);
    }
    const a = grade === 3 ? ri(r, 5, 9) : ri(r, 8, 20);
    const b = grade === 3 ? ri(r, 10, 20) : ri(r, 10, 30);
    const shows = 3;
    if (grade === 5) {
      // Seats, shows, empty seats and the ticket price: four steps, in the order of operations.
      const e = ri(r, 5, Math.floor((a * b * shows) / 4));
      const p = ri(r, 4, 15) * 10;
      const sold = a * b * shows - e;
      return P("cinemaMoney", { a, b, e, p, s: sold }, sold * p, [a * b * shows * p, (a * b - e) * p > 0 ? (a * b - e) * p : sold * p + p * 10, sold + p], p, p, r);
    }
    const sold = ri(r, Math.floor(a * b * shows * 0.5), a * b * shows - 1);
    return P("cinema", { a, b, s: sold }, a * b * shows - sold, [a * b - sold > 0 ? a * b - sold : a * b * shows, a * b * shows, a * b * shows + sold], 1, 0, r);
  }
  if (grade === 6) {
    if (d < 2) {
      const p = ri(r, 4, 20) * 5;
      const k = pick(r, [0.5, 1.5, 2, 2.5, 3]);
      const m = Math.ceil((p * k) / 50) * 50 + (d === 1 ? 50 : 0);
      const n = round1(m - p * k);
      return P("cheese", { p, k, m }, n, [round1(p * k), round1(m - p), round1(n + 10)], 5, 0, r);
    }
    for (;;) {
      const a = pick(r, [2, 3, 4, 5]);
      const b = pick(r, [2, 3, 4, 5]);
      const pages = a * b * ri(r, 2, 8);
      const first = pages / a;
      const rest = pages - first;
      const second = rest / b;
      const n = rest - second;
      if (!Number.isInteger(second)) continue;
      return P("bookFrac", { p: pages, x: `1/${a}`, y: `1/${b}`, a1: first, b1: rest, c1: second }, n, [pages - first - pages / b, rest, second], 1, 0, r);
    }
  }
  if (grade === 7) {
    if (d === 0) {
      const child = ri(r, 5, 14);
      const k = ri(r, 3, 6);
      const s = child * (k + 1);
      return P("ages", { k, s }, child, [child * k, s / k, child + 1], 1, 1, r);
    }
    if (d === 1) {
      const boys = ri(r, 8, 20);
      const more = ri(r, 2, 8);
      const total = 2 * boys + more;
      return P("girls", { d: more, s: total, e: boys }, boys + more, [boys, total - more, total / 2], 1, 1, r);
    }
    const cars = ri(r, 4, 20);
    const bikes = ri(r, 3, 15);
    return P("wheels", { v: cars + bikes, w: 4 * cars + 2 * bikes }, cars, [bikes, (4 * cars + 2 * bikes) / 4, cars + 1], 1, 1, r);
  }
  if (d === 0) {
    const s = ri(r, 5, 15);
    const k = ri(r, 2, 4);
    return P("squareFence", { p: s * s, k, s }, 4 * s * k, [s * s * k, 4 * s, s * k], 4, 1, r);
  }
  if (d === 1) {
    const a = ri(r, 2, 6);
    const h = ri(r, 3, 6);
    return P("plantGrow", { a, h, pw: `2${sup(h)}` }, a * 2 ** h, [a * 2 * h, 2 ** h, a * 2 ** (h - 1)], a, 1, r);
  }
  const b = ri(r, 3, 6) * 5;
  const a = ri(r, 3, 12);
  const x = ri(r, 4, 25);
  return P("roundTrip", { b, a, x }, 2 * (b + a * x), [b + a * x, 2 * b + a * x, b + 2 * a * x], 5, 1, r);
}

// ———————————————————————————————————————— 5 · money

function money(r: Random, d: 0 | 1 | 2, grade: number): Problem {
  const [name] = people(r);
  switch (grade) {
    case 1: {
      const notes = [1, 5, 10];
      if (d === 0) {
        const [a, b] = [pick(r, notes), pick(r, notes)];
        return P("coins", { name, a, b }, a + b, [Math.abs(a - b) || a + b + 5, a + b + 1], 1, 1, r);
      }
      if (d === 1) {
        const c = ri(r, 3, 9);
        return P("pay", { name, p: 10, c }, 10 - c, [10 + c, c, 10 - c + 1], 1, 0, r);
      }
      // How much more to save: the change unknown, up to 20.
      const p = ri(r, 12, 20);
      const a = ri(r, 3, p - 2);
      return P("need", { name, p, a }, p - a, [p + a, a, p - a + 1], 1, 1, r);
    }
    case 2: {
      const a = ri(r, 12, 45);
      const b = ri(r, 11, 40);
      if (d === 0) return P("twoItems", { a, b }, a + b, [Math.abs(a - b), a + b + 10], 1, 1, r);
      if (d === 1) {
        const c = ri(r, 21, 89);
        return P("pay", { name, p: 100, c }, 100 - c, [100 + c, c, 100 - c + 10], 1, 0, r);
      }
      const p = a + b <= 50 ? 50 : 100;
      return P("twoItemsChange", { a, b, p, name }, p - a - b, [a + b, p - a, p - a - b + 10], 1, 0, r);
    }
    case 3: {
      if (d === 0) {
        const a = ri(r, 1, 9);
        const b = ri(r, 1, 19) * 5;
        return P("kurus", { a, b }, a * 100 + b, [a * 10 + b, a + b, a * 1000 + b], 10, 1, r);
      }
      if (d === 1) {
        const a = ri(r, 2, 15);
        const k = ri(r, 2, 9);
        return P("priceTimes", { a, k }, a * k, [a + k, a * (k + 1)], a, 1, r);
      }
      const a = ri(r, 1, 3);
      const b = ri(r, 1, 19) * 5;
      const p = a + 2;
      return P("changeKurus", { p, a, b }, p * 100 - a * 100 - b, [p * 100 - a * 100 + b, (p - a) * 100, p * 100 - b], 5, 1, r);
    }
    case 4: {
      if (d === 0) {
        const bud = ri(r, 40, 95) * 100;
        const x = ri(r, 10, Math.floor(bud / 200)) * 100;
        const y = ri(r, 5, Math.floor((bud - x) / 100) - 1) * 50;
        return P("budget", { b: bud, x, y }, bud - x - y, [bud - x + y, x + y, bud - x], 50, 0, r);
      }
      if (d === 1) {
        const [a, k, c, m] = [ri(r, 15, 60), ri(r, 2, 6), ri(r, 5, 25), ri(r, 2, 9)];
        return P("bulk", { a, k, c, m }, a * k + c * m, [a + k + c + m, a * k * c * m > 99999 ? a * k + c : a * k, (a + c) * (k + m)], 1, 1, r);
      }
      const a = ri(r, 20, 90);
      const p = ri(r, 4, 20) * 100 + ri(r, 1, a - 1);
      return P("savings", { name, a, p, q: Math.floor(p / a), m: p % a }, Math.ceil(p / a), [Math.floor(p / a), p % a, Math.ceil(p / a) + 1], 1, 1, r);
    }
    case 5: {
      const k = pick(r, [3, 4, 6, 8, 10, 12]);
      if (d === 0) {
        const each = ri(r, 10, 99) * 10;
        return P("installment", { p: each * k, k }, each, [each * 10, each * k - k, each + k], 10, 1, r);
      }
      if (d === 1) {
        const [a, k2, c, m] = [ri(r, 120, 900), ri(r, 2, 9), ri(r, 35, 250), ri(r, 2, 9)];
        return P("bulk", { a, k: k2, c, m }, a * k2 + c * m, [(a + c) * (k2 + m), a * k2 + c, a * k2 - c * m > 0 ? a * k2 - c * m : a * k2], 1, 1, r);
      }
      const each = ri(r, 10, 99) * 10;
      const down = ri(r, 10, 60) * 100;
      return P("downPay", { p: down + each * k, a: down, k }, each, [Math.round((down + each * k) / k), each * k, each + down / k], 10, 1, r);
    }
    case 6: {
      const q = pick(r, [10, 20, 25, 50, 75, 5, 15, 30, 40]);
      const p = ri(r, 2, 40) * 20;
      const c = (p * q) / 100;
      if (!Number.isInteger(c)) return money(r, d, grade);
      if (d === 0) return P("pctOf", { p, q }, c, [p - c, q, c * 2], 1, 1, r);
      if (d === 1) return P("discount", { p, q }, p - c, [c, p - q, p + c], 1, 1, r);
      return P("pctWhole", { q, c }, p, [c + q, p - c, (c * q) / 100 >= 1 ? (c * q) / 100 : p + c], 10, 1, r);
    }
    case 7: {
      const q = pick(r, [10, 20, 25, 5, 15, 30, 40]);
      const p = ri(r, 2, 40) * 20;
      const c = (p * q) / 100;
      if (!Number.isInteger(c)) return money(r, d, grade);
      if (d === 0) return P("profit", { p, q }, p + c, [c, p + q, p - c], 1, 1, r);
      if (d === 1) return P("raise", { p: p * 10, q }, (p + c) * 10, [c * 10, p * 10 + q, (p - c) * 10], 10, 1, r);
      const up = p + c;
      const down = up - (up * q) / 100;
      if (!Number.isInteger(down)) return money(r, d, grade);
      return P("upDown", { p, q, u: up }, down, [p, up, p - c], 1, 1, r);
    }
    default: {
      const b = ri(r, 3, 8) * 5;
      const a = ri(r, 3, 12);
      const x = ri(r, 3, 20);
      if (d === 0) return P("tariff", { b, a, x }, b + a * x, [(b + a) * x, b * x + a, a * x], 1, 1, r);
      if (d === 1) return P("tariffBack", { b, a, y: b + a * x }, x, [(b + a * x) / a, x + 1, x - 1], 1, 1, r);
      for (;;) {
        const a1 = ri(r, 1, 5);
        const a2 = ri(r, a1 + 1, 9);
        const x2 = ri(r, 5, 30);
        const b2 = ri(r, 2, 8) * 5;
        const b1 = b2 + (a2 - a1) * x2;
        if (b1 > 400) continue;
        return P("plans", { b1, a1, b2, a2 }, x2, [b1 - b2, x2 + 5, (b1 + b2) / (a1 + a2)], 1, 1, r);
      }
    }
  }
}

// ———————————————————————————————————————— 6 · part and whole

function partWhole(r: Random, d: 0 | 1 | 2, grade: number): Problem {
  const [name, name2] = people(r);
  const it = pick(r, ITEMS);
  switch (grade) {
    case 1: {
      const a = ri(r, 2, 9);
      const b = ri(r, 2, 9);
      if (d === 0) return P("queue", { name, a, b }, a + b, [a + b - 1, a + b + 1, Math.abs(a - b)], 1, 1, r);
      if (d === 1) {
        const lo = ri(r, 1, 6);
        const hi = ri(r, lo + 2, 12);
        return P("between", { name, name2, a: lo, b: hi }, hi - lo - 1, [hi - lo, hi - lo + 1, hi + lo], 1, 0, r);
      }
      return P("queueBoth", { name, a, b }, a + b - 1, [a + b, a + b + 1, Math.abs(a - b)], 1, 1, r);
    }
    case 2: {
      if (d === 0) {
        const p = 2 * ri(r, 3, 25);
        return P("half", { p, item: item(it) }, p / 2, [p * 2, p - 2, p / 2 + 2], 1, 1, r);
      }
      if (d === 1) {
        const p = 4 * ri(r, 2, 12);
        return P("quarter", { p, item: item(it) }, p / 4, [p / 2, p - 4, p / 4 + 1], 1, 1, r);
      }
      const h = ri(r, 3, 25);
      return P("halfWhole", { h, item: item(it) }, 2 * h, [h, h + 2, 4 * h], 1, 1, r);
    }
    case 3: {
      const b = pick(r, [2, 3, 4, 5, 6, 10]);
      const p = b * ri(r, 2, 12);
      if (d === 0) return P("fracOf", { p, x: `1/${b}`, item: item(it) }, p / b, [p - b, p * b, p / b + 1], 1, 1, r);
      if (d === 1) {
        const dd = pick(r, [5, 6, 8, 10, 12]);
        const k = ri(r, 1, dd - 1);
        const n = `${dd - k}/${dd}`;
        return L("slices", { d: dd, k }, n, [`${k}/${dd}`, `${dd - k}/${k}`, `${dd}/${dd - k}`, `${dd - k + 1}/${dd}`]);
      }
      return P("fracRest", { p, x: `1/${b}` }, p - p / b, [p / b, p - b, p / b + b], 1, 1, r);
    }
    case 4:
    case 5: {
      const b = pick(r, grade === 4 ? [3, 4, 5, 6, 8, 10] : [3, 4, 5, 6, 7, 8, 9, 12]);
      if (grade === 5 && d === 2) {
      // Two fractions spent (one denominator a multiple of the other, 5.1), the rest known: the whole.
      for (;;) {
        const b2 = pick(r, [2, 3, 4, 5]);
        const k = pick(r, [2, 3]);
        const dd = b2 * k;
        const a2 = ri(r, 1, b2 - 1);
        const c = ri(r, 1, dd - 1);
        const left = dd - a2 * k - c;
        if (left <= 0 || gcd(a2, b2) !== 1 || gcd(c, dd) !== 1) continue;
        const unit = ri(r, 2, 20);
        return P("fracTwoLeft", { name, x: `${a2}/${b2}`, y: `${c}/${dd}`, c: left * unit, z: frac(left, dd) }, dd * unit, [left * unit * dd, (a2 * k + c) * unit, dd * unit + unit, dd * unit - unit], unit, 1, r);
      }
    }
    if (d === 0 && grade === 4) {
      // A fraction of a known whole: of an hour or of a kilogram (4.1.12 with 4.1.13's units).
      for (;;) {
        const hour = chance(r);
        const den = pick(r, hour ? [2, 3, 4, 5, 6, 10, 12] : [2, 4, 5, 8, 10]);
        const num = ri(r, 1, den - 1);
        if (gcd(num, den) !== 1) continue;
        const whole = hour ? 60 : 1000;
        const n = (whole * num) / den;
        return P(hour ? "fracHour" : "fracKg", { x: `${num}/${den}` }, n, [whole / den, whole - n, n + whole / den], whole / den, 1, r);
      }
    }
    const a = ri(r, 2, b - 1);
      if (gcd(a, b) !== 1) return partWhole(r, d, grade);
      const unit = ri(r, 2, grade === 4 ? 12 : 40);
      const p = b * unit;
      if (d === 0) return P("fracOf", { p, x: `${a}/${b}`, item: item(it) }, a * unit, [unit, p - a * unit, a * unit + a], 1, 1, r);
      if (d === 1) {
        if (grade === 4 && chance(r)) {
          const dd = pick(r, [5, 6, 7, 8, 9, 10, 12]);
          const x = ri(r, 1, dd - 2);
          const y = ri(r, 1, dd - 1 - x);
          return L("fracSame", { x: `${x}/${dd}`, y: `${y}/${dd}` }, `${x + y}/${dd}`, [`${x + y}/${dd + dd}`, `${x * y}/${dd}`, `${dd - x - y}/${dd}`, `${x + y + 1}/${dd}`, `${x + y - 1}/${dd}`]);
        }
        return P("fracWhole", { x: `${a}/${b}`, c: a * unit }, p, [a * unit * b, unit, p + unit], unit, 1, r);
      }
      return P("fracLeftWhole", { x: `${a}/${b}`, c: (b - a) * unit }, p, [(b - a) * unit * b, ((b - a) * unit * b) / a % 1 === 0 ? ((b - a) * unit * b) / a : p + unit, p - unit], unit, 1, r);
    }
    case 6: {
      if (d === 0) {
        const b = pick(r, [4, 5, 10, 20, 25]);
        const a = ri(r, 1, b - 1);
        const unit = ri(r, 2, 12);
        return P("fracOfStudents", { p: b * unit, x: `${a}/${b}` }, a * unit, [unit, b * unit - a * unit, a * unit + 1], 1, 1, r);
      }
      if (d === 1) {
        for (;;) {
          const a = ri(r, 2, 9);
          const b = ri(r, 2, 9);
          if (a === b || gcd(a, b) !== 1) continue;
          return L("pizzaShare", { a, b }, `${a}/${b}`, [`${b}/${a}`, `1/${b}`, `${a}/${a + b}`, `${a - 1}/${b}`].filter((w) => !w.startsWith("0/")));
        }
      }
      // Dividing by a fraction (6.1.5): how many bottles of c/b litre in c·m litres.
      for (;;) {
        const b = pick(r, [2, 3, 4, 5, 8, 10]);
        const c = ri(r, 1, b - 1);
        if (gcd(c, b) !== 1) continue;
        const m = ri(r, 2, 12);
        return P("bottles", { l: c * m, x: `${c}/${b}`, m }, m * b, [c * m * c, m, (c * m) * b + b, m * b + b], b, 1, r);
      }
    }
    case 7: {
      if (d === 0) {
        for (;;) {
          const [p, q] = r.shuffle([3, 4, 5, 6, 8]).slice(0, 2);
          const a = ri(r, 1, p - 1);
          const b = ri(r, 1, q - 1);
          const left = p * q - a * q - b * p;
          if (left <= 0 || gcd(a, p) !== 1 || gcd(b, q) !== 1) continue;
          return L("roadParts", { x: `${a}/${p}`, y: `${b}/${q}` }, frac(left, p * q), [frac(a * q + b * p, p * q), frac(p + q - a - b, p + q), frac(left + 1, p * q), frac(left + 2, p * q), `1/${p * q}`]);
        }
      }
      if (d === 1) {
        for (;;) {
          const a = ri(r, 1, 5);
          const b = ri(r, a + 1, 9);
          if (gcd(a, b) !== 1) continue;
          const unit = ri(r, 2, 6);
          return P("girlsRatio", { a, b, p: (a + b) * unit, u: unit }, a * unit, [b * unit, (a + b) * unit - b, a * unit + 1], 1, 1, r);
        }
      }
      for (;;) {
        const b = pick(r, [3, 4, 5]);
        const dd = pick(r, [2, 3, 4]);
        const a = ri(r, 1, b - 1);
        const c = ri(r, 1, dd - 1);
        if (gcd(c, dd) !== 1 || gcd(a, b) !== 1) continue;
        const p = b * dd * ri(r, 5, 40);
        const rest = p - (p * a) / b;
        const n = rest - (rest * c) / dd;
        if (!Number.isInteger(n)) continue;
        return P("remainingOf", { p, x: `${a}/${b}`, y: `${c}/${dd}`, s1: (p * a) / b, r1: rest, s2: (rest * c) / dd }, n, [p - (p * a) / b - (p * c) / dd, rest, (p * a) / b], 1, 0, r);
      }
    }
    default: {
      for (;;) {
        const red = ri(r, 1, 8);
        const blue = ri(r, 1, 12);
        if (d === 0) {
          if (red === blue) continue;
          const n = frac(red, red + blue);
          return L("bagProb", { a: red, b: blue }, n, [frac(red, blue), frac(blue, red + blue), `1/${red + blue}`, frac(red, red + blue + 1)]);
        }
        if (d === 1) {
          if (blue <= red) continue;
          return P("addRed", { a: red, b: blue }, blue - red, [blue, blue + red, blue - red + 1], 1, 1, r);
        }
        const k = ri(r, 2, 6);
        return P("findBlue", { a: red, k }, red * (k - 1), [red * k, k - 1, red * (k - 1) + 1], 1, 1, r);
      }
    }
  }
}

// ———————————————————————————————————————— the menu

const MAKERS: ((grade: number) => Maker)[] = [
  (g) => (r, d) => (g <= 5 ? joinSeparate(r, d, g) : g === 6 ? decimalsJoin(r, d) : g === 7 ? integers(r, d) : powers(r, d)),
  (g) => (r, d) => (g <= 5 ? compare(r, d, g) : g === 6 ? decimalsCompare(r, d) : g === 7 ? integerGap(r, d) : powerCompare(r, d)),
  (g) => (r, d) => (g === 1 ? skipCount(r, d) : g <= 5 ? groups(r, d, g) : g === 6 ? gcdLcm(r, d) : g === 7 ? proportion(r, d) : squares(r, d)),
  (g) => (r, d) => measure(r, d, g),
  (g) => (r, d) => steps(r, d, g),
  (g) => (r, d) => money(r, d, g),
  (g) => (r, d) => partWhole(r, d, g),
];

/** The problem family of a gate: the region's own, or at the summit one of each in turn. */
export function familyOf(region: number, gate: number, order: number[]): number {
  return region < FAMILIES ? region : order[gate % order.length];
}

export function maker(grade: number, family: number): Maker {
  return MAKERS[family](Math.min(8, Math.max(1, Math.round(grade))));
}

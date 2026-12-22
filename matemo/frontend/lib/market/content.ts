import { formatNumber as f } from "../operations/curriculum";
import type { Random } from "../random";
import { around, frac } from "../space/content";

/**
 * The shops' own question after the till, since v2 (the 2024 programme, Türkiye Yüzyılı Maarif Modeli): each shop
 * keeps its idea and every grade meets it at its own step, a little further by difficulty.
 *
 * 0 greengrocer, weighing: a balance (1), kilograms (2.1.11), half a kilo (3.1.15), grams as a fraction of the kilo
 *   (4.1.10, 4.1.13), the scale's decimal reading (5.1.3), decimal times decimal (6.1.7), proportion (7.1.7), the price
 *   as a linear function (8.2.2).
 * 1 bakery, packs: counting by twos and fives (1.1.5), the tables (2.2), sharing out with lira and kuruş (3.1.16),
 *   packs against pieces (4), boxes for a party, the remainder read (5.1.2), litres in decimals (6.1.7), a recipe's
 *   ratio (7.1.5), a cost function (8.2.4).
 * 2 toys, pocket money: what is left (1-2), saving by weeks (2-4), a goal with savings (5), a percent saved (6), a ratio
 *   split (7.1.7), two savings lines meeting (8.2.3).
 * 3 stationery, discounts: lira off (1-2), half price (2.1.7), a unit fraction off (3.1.10), paying a fraction of the
 *   label and the label from it (4.1.10), 50 %, 25 %, 10 % (5.1.3), any percent (6.1.7), discounts in a row (7), two
 *   offers as functions (8.2).
 * 4 clothing, comparing prices: how much cheaper (1-3), per piece (4), "3 al 2 öde" (5), a discounted price against
 *   another (6), the best buy (7.1.6), two delivery plans (8.2.3).
 * 5 sports, the team's budget: what is left (1), the tables (2), two steps (3), how many fit (4), several items (5),
 *   a share of the budget (6), an equation (7.2.2), an inequality (7.2.2, 8).
 * 6 pets, unit price: twice the same (1), the tables (2), one kilo from a bag (3), a kilo from grams (4), kilo prices
 *   compared (5), a decimal bag (6), days of food in proportion (7), probability (8.7.1).
 * 7 grocery, packs and amounts: what is left on the shelf (1), crates (2), grams (3.1.15), litres and millilitres (4),
 *   kilos written as decimals (5.1.3), bottles of a decimal size (6), a mixing ratio (7), powers of ten (8.1.1).
 * 8 café, adding up: two or three treats (1-3), a group's order (4), splitting the bill (5), a tip in percent (6), a
 *   ratio split (7), probability from the menu (8.7.1).
 * 9 stall, cost and profit: one sale (1), several (2-3), with rent (4), breaking even (5.1.2), a percent profit (6),
 *   the profit's percent (7), the profit function (8.2.4).
 *
 * Texts come out as keys with values (`market.b.<id>`, `.hint`, `.explain`), never finished sentences.
 */

export interface Text {
  key: string;
  vars?: Record<string, string | number | Text>;
}
/** An answer as shown: an amount or a number as written, or a text ("A mağazası"). */
export type Label = string | Text;
export interface BonusSpec {
  id: string;
  vars: Record<string, string | number | Text>;
  choices: Label[];
  right: number;
}

/** "18 TL", "18,50 TL", "1.250 TL" (kuruş in). */
export function money(kurus: number): string {
  const value = Math.max(0, Math.round(kurus));
  const lira = f(Math.floor(value / 100));
  const rest = value % 100;
  return rest === 0 ? `${lira} TL` : `${lira},${String(rest).padStart(2, "0")} TL`;
}

const T = (key: string, vars?: Text["vars"]): Text => ({ key: `market.${key}`, vars });
const ri = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);
const pick = <X>(r: Random, xs: readonly X[]): X => xs[r.int(0, xs.length)];
const chance = (r: Random, p = 0.5) => r.next() < p;
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const TL = 100;
const sup = (n: number) =>
  String(n)
    .split("")
    .map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)])
    .join("");

type Vars = Record<string, string | number | Text>;
/** Numbers in Turkish form; amounts are already written. */
const V = (vars: Vars): Vars => Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === "number" ? f(v) : v]));

function build(r: Random, id: string, vars: Vars, answer: Label, wrong: Label[]): BonusSpec {
  const key = (x: Label) => (typeof x === "string" ? x : JSON.stringify(x));
  const others = wrong.filter((w, i) => key(w) !== key(answer) && wrong.findIndex((v) => key(v) === key(w)) === i).slice(0, 3);
  const choices = r.shuffle([answer, ...others]);
  return { id, vars: V({ ...vars, n: answer }), choices, right: choices.findIndex((c) => key(c) === key(answer)) };
}
/** An amount in kuruş; the slips are amounts too. */
const M = (r: Random, id: string, vars: Vars, answer: number, slips: number[], step = TL) =>
  build(r, id, vars, money(answer), around(r, answer, step, step, slips.map(Math.round)).map(money));
/** A number (pieces, weeks, grams). */
const N = (r: Random, id: string, vars: Vars, answer: number, slips: number[], step = 1, min = 1) =>
  build(r, id, vars, f(answer), around(r, answer, step, min, slips).map(f));
/** Written answers: fractions, percents, formulas, places. */
const W = (r: Random, id: string, vars: Vars, answer: Label, wrong: Label[]) => build(r, id, vars, answer, wrong);

/** What a shop's question may use: the shelf's names, the grade, the level. */
export interface Ctx {
  r: Random;
  d: 0 | 1 | 2;
  grade: number;
  /** The shop's products, by name key (`market.item.<id>`). */
  items: string[];
  /** Their usual prices (any scale): with them the question names goods that fit its amounts, the cheap half for
   * grades 1-2 and the dear half from grade 3, where prices run to hundreds of lira (no 590 TL pencils). */
  prices?: number[];
}
const name = (c: Ctx, i = 0) => T(`item.${c.items[i % c.items.length]}`);
const two = (c: Ctx) => [name(c, 0), name(c, 1)] as const;
/** A whole-lira price in [lo, hi] TL, in kuruş. */
const lira = (r: Random, lo: number, hi: number) => ri(r, lo, hi) * TL;
const pct = (q: number) => `%${q}`;

// ———————————————————————————————————————— 0 · greengrocer, weighing

function greengrocer(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  const item = name(c);
  switch (grade) {
    case 1: {
      const b = ri(r, [5, 9, 12][d], [10, 15, 20][d]);
      const a = ri(r, 1, b - 2);
      return N(r, "balance", { a, b, item }, b - a, [a + b, b, a]);
    }
    case 2: {
      const k = [2, ri(r, 3, 5), 10][d];
      const p = lira(r, Math.min(5, Math.floor(99 / k)), Math.min(20, Math.floor(99 / k)));
      return M(r, "kgTimes", { item, p: money(p), k }, p * k, [p + k * TL, p * (k - 1), p * (k + 1)]);
    }
    case 3: {
      const p = lira(r, 5, 25) * 2;
      if (d === 0) return M(r, "halfKg", { item, p: money(p) }, p / 2, [p * 2, p - TL, p / 2 + TL]);
      if (d === 1) return M(r, "kgAndHalf", { item, p: money(p) }, (p * 5) / 2, [p * 2 + 50, p * 3, p * 2]);
      const h = p / 2;
      return M(r, "fromHalf", { item, h: money(h) }, h * 6, [h * 3, h * 5, h * 6 + h]);
    }
    case 4: {
      const p = lira(r, 3, 15) * 4;
      // A gram amount as a fraction of the kilogram (4.1.10 with 4.1.13): 250 g is 1/4 of 1 kg.
      const [w, x, k] = (
        [
          ["250 g", "1/4", 1],
          ["750 g", "3/4", 3],
          ["1 kg 250 g", "5/4", 5],
        ] as const
      )[d];
      const n = (p * k) / 4;
      return M(r, "grams", { item, p: money(p), w, x }, n, [p / 4 === n ? p / 2 : p / 4, p - n > 0 ? p - n : p * 2, p * 250 > n * 20 ? n + p : p * 25, n + p / 4]);
    }
    case 5: {
      const p = lira(r, 4, 20) * 4;
      // The scale writes decimals (5.1.3); the child reads them as kilograms and grams and works in whole steps.
      const options: [string, string, number][][] = [
        [["1,5", "1 kg 500 g", 6]],
        [["2,5", "2 kg 500 g", 10]],
        [
          ["3,25", "3 kg 250 g", 13],
          ["1,75", "1 kg 750 g", 7],
        ],
      ];
      const [w, w2, quarters] = pick(r, options[d]);
      const n = (p * quarters) / 4;
      return M(r, "scaleRead", { item, p: money(p), w, w2 }, n, [p * Math.floor(quarters / 4), n + p, p * Math.floor(quarters / 4) + 50 * TL, n - p / 4]);
    }
    case 6: {
      for (;;) {
        const p = ri(r, 120, 480) * 20;
        const w = pick(r, [[0.5, 1.5, 2.5], [0.25, 0.75, 1.25], [1.2, 2.4, 0.6, 1.8]][d]);
        const n = p * w;
        if (!Number.isInteger(n)) continue;
        return M(r, "decKg", { item, p: money(p), w: f(w) }, n, [p * Math.floor(w) || p, p * w * 10, p + p * (w % 1)], 10);
      }
    }
    case 7: {
      const u = lira(r, 12, 45);
      const [a, b] = [[2, 3], pick(r, [[3, 5], [4, 7], [3, 8], [5, 7]]), pick(r, [[1.5, 4], [2.5, 6], [1.5, 5]])][d];
      return M(r, "kgRatio", { item, a: f(a), P: money(u * a), b: f(b) }, u * b, [u * a + (b - a) * TL, u * a * b, u * (b - a)]);
    }
    default: {
      const p = ri(r, 12, 48);
      if (d === 2) {
        const bag = ri(r, 2, 6);
        const x = ri(r, 2, 9);
        return N(r, "kgBack", { item, p, c: bag, y: p * x + bag }, x, [x + 1, (p * x + bag) / p > x ? Math.round((p * x + bag) / p) : x - 1, x - 1]);
      }
      if (d === 0) return W(r, "kgLinear", { item, p }, `y = ${p}x`, [`y = x + ${p}`, `x = ${p}y`, `y = ${p}x + ${p}`]);
      const bag = ri(r, 2, 6);
      return W(r, "kgFee", { item, p, c: bag }, `y = ${p}x + ${bag}`, [`y = ${p + bag}x`, `y = ${bag}x + ${p}`, `y = ${p}x − ${bag}`]);
    }
  }
}

// ———————————————————————————————————————— 1 · bakery, packs

const KW: Record<number, string> = { 2: "count.2", 5: "count.5", 10: "count.10" };
function bakery(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  // Packs, boxes and recipes are of the baker's own goods, not of the milk and water on the shelf.
  const baked = c.items.filter((i) => i !== "milk" && i !== "water");
  const item = name(baked.length ? { ...c, items: baked } : c);
  switch (grade) {
    case 1: {
      const b = d === 2 ? 5 : 2;
      const k = d === 0 ? ri(r, 3, 5) : d === 1 ? ri(r, 6, 10) : ri(r, 2, 4);
      const seq = Array.from({ length: k }, (_, i) => (i + 1) * b).join(", ");
      return N(r, "pairs", { item, k, kw: T(KW[b]), seq }, k * b, [k + b, (k - 1) * b, (k + 1) * b]);
    }
    case 2: {
      const p = lira(r, 2, 10);
      const k = pick(r, [[2, 3], [4, 5], [10, 5, 4]][d]);
      return M(r, "times", { item, p: money(p), k }, p * k, [p + k * TL, p * (k - 1), p * (k + 1)]);
    }
    case 3: {
      const k = ri(r, 2, 9);
      const p = d === 2 ? lira(r, 3, 19) + 50 : lira(r, d === 0 ? 2 : 11, d === 0 ? 9 : 40);
      return M(r, "each", { item, k, P: money(p * k) }, p, [p * k - k * TL, p + TL, p - TL], d === 2 ? 50 : TL);
    }
    case 4: {
      const p = lira(r, 8, 25);
      if (d < 2) {
        const k = d === 0 ? 6 : 12;
        const P = p * k - lira(r, 1, 3) * (d === 0 ? 4 : 10);
        return M(r, "packSave", { item, p: money(p), k, P: money(P) }, p * k - P, [P, p * k, p * k - P + p]);
      }
      const P = p * 3 - lira(r, 2, 6);
      return M(r, "packMix", { item, p: money(p), P: money(P) }, 2 * P + p, [7 * p, 3 * P, 2 * P + 2 * p]);
    }
    case 5: {
      const k = pick(r, [6, 10, 12]);
      const n = ri(r, k + 1, k * [3, 5, 8][d]);
      if (n % k === 0) return bakery(c);
      const P = lira(r, 40, 180);
      const boxes = Math.ceil(n / k);
      return M(r, "boxes", { item, m: n, k, P: money(P), q: Math.floor(n / k), rem: n % k, b: boxes }, boxes * P, [(boxes - 1) * P, (boxes + 1) * P, n * P / k > 0 ? Math.round((n * P) / k) : P]);
    }
    case 6: {
      const milk = T("item.milk");
      if (d === 1) {
        const ml = pick(r, [250, 200, 500]);
        const cups = ri(r, 2, 15);
        const [l, w] = [(ml * cups) / 1000, ml / 1000];
        return N(r, "cups", { item: milk, l: f(l), w: f(w), ml }, cups, [cups * 10, cups + 1, cups - 1 > 1 ? cups - 1 : cups + 2, Math.ceil(l * 4)]);
      }
      for (;;) {
        const p = ri(r, 150, 600) * 10;
        const w = d === 0 ? pick(r, [1.5, 2.5, 0.5]) : pick(r, [1.25, 2.75, 0.75, 1.75]);
        const n = p * w;
        if (!Number.isInteger(n)) continue;
        return M(r, "milkDec", { item: milk, p: money(p), w: f(w) }, n, [p * Math.ceil(w), p * w * 10, p + Math.round(p * (w % 1))], 10);
      }
    }
    case 7: {
      for (;;) {
        const a = ri(r, 2, 5);
        const b = ri(r, 1, 4);
        if (a === b) continue;
        const k = d === 0 ? ri(r, 2, 3) : d === 1 ? ri(r, 4, 6) : pick(r, [1.5, 2.5, 3.5]);
        const n = b * k;
        return N(r, "recipe", { item, a, b, c: f(a * k) }, n, [a * k - a + b, a * k * b, b + a * k - a, n + b].filter((x) => x > 0 && x !== n), Number.isInteger(n) ? 1 : 0.5, 0.5);
      }
    }
    default: {
      const a = ri(r, 2, 6);
      const b = ri(r, 10, 40) * 10;
      if (d === 0) {
        const x = ri(r, 50, 200);
        return N(r, "costLine", { a, b, x }, a * x + b, [a * x, (a + b) * x, a + b * x], 10);
      }
      if (d === 1) {
        const x = ri(r, 50, 200);
        return N(r, "costBack", { a, b, y: a * x + b }, x, [(a * x + b) / a > x ? Math.floor((a * x + b) / a) : x + 5, x + 10, x - 10], 5);
      }
      const s = a + ri(r, 2, 6);
      const x0 = b / (s - a);
      const n = Math.floor(x0) + 1;
      return N(r, "costProfit", { a, b, s }, n, [Math.ceil(x0) === n ? n - 1 : Math.ceil(x0), Math.round(b / s), n + 10]);
    }
  }
}

// ———————————————————————————————————————— 2 · toys, pocket money

function toys(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  const item = name(c);
  switch (grade) {
    case 1: {
      const a = ri(r, [6, 10, 15][d], [10, 15, 20][d]);
      const p = ri(r, 2, a - 1);
      return M(r, "pocketLeft", { item, a: a, p: p }, (a - p) * TL, [(a + p) * TL, p * TL, (a - p + 1) * TL]);
    }
    case 2: {
      if (d === 0) {
        const a = ri(r, 40, 99);
        const p = ri(r, 11, a - 5);
        return M(r, "pocketLeft", { item, a, p }, (a - p) * TL, [(a + p) * TL, (p - (a - p)) * TL, (a - p + 10) * TL]);
      }
      const a = pick(r, [2, 3, 4, 5, 10]);
      const k = d === 1 ? ri(r, 2, 5) : ri(r, 6, 10);
      return M(r, "saveWeeks", { a, k }, a * k * TL, [(a + k) * TL, a * (k - 1) * TL, a * (k + 1) * TL]);
    }
    case 3: {
      const a = ri(r, 3, 9);
      const n = ri(r, 4, 12);
      const p = d === 0 ? a * n : a * n - ri(r, 1, a - 1);
      return N(r, "weeksNeeded", { item, p: money(p * TL), a: money(a * TL) }, Math.ceil(p / a), [Math.floor(p / a), Math.ceil(p / a) + 1, p - a > 0 ? Math.min(p - a, 99) : a]);
    }
    case 4: {
      const a = lira(r, 25, 90);
      const k = ri(r, 4, [8, 12, 20][d]);
      const p = ri(r, Math.floor((a * k) / 2 / TL), (a * k) / TL - 1) * TL;
      return M(r, "spendSave", { item, a: money(a), k, p: money(p) }, a * k - p, [a * k + p, a * k, p - a > 0 ? p - a : a]);
    }
    case 5: {
      const a = lira(r, 20, 75);
      const s = lira(r, 50, 400);
      const weeks = ri(r, 3, [6, 10, 15][d]);
      const p = s + a * weeks - (d === 0 ? 0 : ri(r, 1, a / TL - 1) * TL);
      const n = Math.ceil((p - s) / a);
      return N(r, "goal", { item, s: money(s), a: money(a), p: money(p) }, n, [Math.ceil(p / a), n - 1, n + 1]);
    }
    case 6: {
      const q = pick(r, [10, 20, 25, 40]);
      const a = lira(r, 4, 30) * 20;
      const save = (a * q) / 100;
      if (d === 0) return M(r, "pctSave", { a: money(a), q: pct(q) }, save, [a - save, q * TL, save * 2]);
      if (d === 1) {
        const m = ri(r, 3, 12);
        return M(r, "pctSaveMonths", { a: money(a), q: pct(q), m }, save * m, [save * (m - 1), (a - save) * m, a * m]);
      }
      const p = save * ri(r, 3, 10) - ri(r, 1, 9) * 10 * TL;
      if (p <= save) return toys(c);
      return N(r, "pctSaveGoal", { item, a: money(a), q: pct(q), p: money(p) }, Math.ceil(p / save), [Math.floor(p / save), Math.ceil(p / a), Math.ceil(p / save) + 1]);
    }
    case 7: {
      for (;;) {
        const x = ri(r, 1, 5);
        const y = ri(r, 1, 7);
        if (x === y || gcd(x, y) !== 1) continue;
        const u = lira(r, 5, 60);
        const a = (x + y) * u;
        if (d < 2) return M(r, "ratioSave", { a: money(a), x, y }, x * u, [y * u, a / x, a - y * u + TL]);
        return M(r, "ratioWhole", { s: money(x * u), x, y }, a, [y * u, x * y * u, (x * u * y) / x + TL]);
      }
    }
    default: {
      const a = ri(r, 2, 9) * 10;
      const b = ri(r, 3, 30) * 10;
      if (d === 0) {
        const x = ri(r, 3, 20);
        return M(r, "saveLine", { a, b, x }, (a * x + b) * TL, [a * x * TL, (a + b) * x * TL, (b * x + a) * TL], 10 * TL);
      }
      if (d === 1) {
        const x = ri(r, 3, 20);
        return N(r, "saveBack", { a, b, y: a * x + b }, x, [Math.round((a * x + b) / a), x + 1, x - 1]);
      }
      const a2 = a + ri(r, 1, 4) * 10;
      const x = ri(r, 2, 12);
      const b2 = b - (a2 - a) * x;
      if (b2 < 0) return toys(c);
      return N(r, "saveMeet", { a, b, a2, b2 }, x, [x + 1, Math.round((b + b2) / (a + a2)), x * 2]);
    }
  }
}

// ———————————————————————————————————————— 3 · stationery, discounts

function stationery(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  const item = name(c);
  switch (grade) {
    case 1: {
      const p = ri(r, [5, 8, 12][d], [10, 15, 20][d]);
      const off = ri(r, 1, Math.min(5, p - 2));
      return M(r, "offLira", { item, p, c: off }, (p - off) * TL, [(p + off) * TL, off * TL, (p - off - 1) * TL]);
    }
    case 2: {
      if (d < 2) {
        const p = ri(r, 25, 99);
        const off = d === 0 ? 10 : pick(r, [5, 15, 20]);
        return M(r, "offLira", { item, p, c: off }, (p - off) * TL, [(p + off) * TL, off * TL, (p - off + 10) * TL]);
      }
      const p = ri(r, 6, 49) * 2;
      return M(r, "halfPrice", { item, p: money(p * TL) }, (p / 2) * TL, [p * 2 * TL, (p - 2) * TL, (p / 2 + 2) * TL]);
    }
    case 3: {
      const b = pick(r, [2, 4, 5, 10]);
      const p = ri(r, Math.ceil(60 / b), Math.floor(300 / b)) * b;
      if (d === 0) return M(r, "halfPrice", { item, p: money(p * TL) }, (p / 2) * TL, [p * 2 * TL, (p - 2) * TL, (p / 2 + 10) * TL]);
      if (d === 1) return M(r, "unitOff", { item, p: money(p * TL), x: `1/${b}` }, (p / b) * TL, [(p - p / b) * TL, b * TL, (p / b + 10) * TL]);
      return M(r, "unitOffPay", { item, p: money(p * TL), x: `1/${b}` }, (p - p / b) * TL, [(p / b) * TL, (p - b) * TL, (p - p / b + 10) * TL]);
    }
    case 4: {
      for (;;) {
        const b = pick(r, [3, 4, 5, 8, 10]);
        const a = ri(r, 2, b - 1);
        if (gcd(a, b) !== 1) continue;
        const u = ri(r, 3, 60);
        const x = `${a}/${b}`;
        if (d < 2) return M(r, "fracPay", { item, p: money(b * u * TL), x }, a * u * TL, [u * TL, (b - a) * u * TL, (a * u + u) * TL]);
        return M(r, "fracLabel", { item, c: money(a * u * TL), x }, b * u * TL, [a * u * b * TL, (b * u + u) * TL, (a * u + u) * TL]);
      }
    }
    case 5: {
      const q = d === 2 ? pick(r, [20, 75, 30]) : pick(r, [50, 25, 10]);
      const p = ri(r, 2, 30) * 20;
      const off = (p * q) / 100;
      if (d === 0) return M(r, "pctOff", { item, p: money(p * TL), q: pct(q) }, off * TL, [(p - off) * TL, q * TL, (off * 2) * TL]);
      return M(r, "pctAfter", { item, p: money(p * TL), q: pct(q) }, (p - off) * TL, [off * TL, (p - q) * TL, (p + off) * TL]);
    }
    case 6: {
      const q = pick(r, [15, 20, 35, 40, 12, 8]);
      const p = ri(r, 4, 24) * 25;
      const off = (p * q) / 100;
      if (!Number.isInteger(off * TL)) return stationery(c);
      if (d === 0) return M(r, "pctOff", { item, p: money(p * TL), q: pct(q) }, off * TL, [(p - off) * TL, q * TL, off * 10 * TL], 10);
      if (d === 1) return M(r, "pctAfter", { item, p: money(p * TL), q: pct(q) }, (p - off) * TL, [off * TL, (p - q) * TL, (p + off) * TL], 10);
      return M(r, "pctOriginal", { item, c: money((p - off) * TL), q: pct(q) }, p * TL, [(p - off + (p - off) * q / 100) * TL, (p - off + q) * TL, (p - off) * TL], 10);
    }
    case 7: {
      const p = ri(r, 4, 20) * 50;
      if (d === 0) {
        const q = pick(r, [10, 20, 25, 30]);
        return M(r, "raise", { item, p: money(p * TL), q: pct(q) }, p * (100 + q), [p * q, (p + q) * TL, p * (100 - q)]);
      }
      const [q1, q2] = pick(r, [[20, 10], [10, 10], [25, 20], [20, 20], [50, 10], [30, 10]]);
      const n = (p * (100 - q1) * (100 - q2)) / 100;
      if (d === 1) return M(r, "twoOff", { item, p: money(p * TL), q1: pct(q1), q2: pct(q2) }, n, [p * (100 - q1 - q2), p * (100 - q1), n + p * 5], 10);
      const total = 100 - ((100 - q1) * (100 - q2)) / 100;
      return W(r, "twoOffPct", { item, q1: pct(q1), q2: pct(q2) }, pct(total), [pct(q1 + q2), pct(Math.max(q1, q2)), pct(total + 2), pct(total - 2), pct(total + 5)]);
    }
    default: {
      const q = pick(r, d === 2 ? [10, 15, 20, 25, 30, 35, 40, 45, 50, 60] : [10, 20, 25, 40]);
      const cOff = pick(r, [20, 30, 40, 50, 60]);
      const even = (cOff * 100) / q;
      if (d === 0) {
        const p = pick(r, [even - pick(r, [20, 40, 50]), even + pick(r, [20, 50, 100])]);
        if (p <= cOff) return stationery(c);
        const better = (p * q) / 100 > cOff ? T("b.percentOffer", { q: pct(q) }) : T("b.liraOffer", { c: cOff });
        return W(r, "offers", { item, p: money(p * TL), q: pct(q), c: cOff }, better, [
          (p * q) / 100 > cOff ? T("b.liraOffer", { c: cOff }) : T("b.percentOffer", { q: pct(q) }),
          T("b.sameOffer"),
          T("b.dependsOffer"),
        ]);
      }
      if (d === 1) return M(r, "offersEqual", { q: pct(q), c: cOff }, even * TL, [cOff * q, (cOff + q) * TL, (even / 2) * TL]);
      const k = (100 - q) / 100;
      if (r.next() < 0.5) return W(r, "offerLine", { q: pct(q) }, `y = ${f(k)}x`, [`y = x − ${q}`, `y = ${f(q / 100)}x`, `y = ${f(k)} + x`, `y = ${q}x`]);
      const b = pick(r, [15, 20, 25, 30, 40, 50]);
      return W(r, "offerLineFee", { q: pct(q), b }, `y = ${f(k)}x + ${b}`, [`y = ${f(k)}(x + ${b})`, `y = ${f(q / 100)}x + ${b}`, `y = ${f(k)}x − ${b}`, `y = x − ${q} + ${b}`]);
    }
  }
}

// ———————————————————————————————————————— 4 · clothing, comparing prices

function clothing(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  const [item, item2] = two(c);
  switch (grade) {
    case 1: {
      if (d < 2) {
        const a = ri(r, 3, [10, 19][d]);
        const b = ri(r, 1, a - 1);
        return M(r, "cheaperBy", { item, item2, a, b }, (a - b) * TL, [(a + b) * TL, b * TL, (a - b + 1) * TL]);
      }
      const a = ri(r, 2, 8);
      const b = ri(r, 2 * a + 1, 19);
      return M(r, "twoVsOne", { item, item2, a, b }, (b - 2 * a) * TL, [(b - a) * TL, (2 * a + b) * TL, (b - 2 * a + 1) * TL]);
    }
    case 2: {
      if (d < 2) {
        const a = ri(r, 30, 99);
        const b = ri(r, 11, a - 3);
        return M(r, "cheaperBy", { item, item2, a, b }, (a - b) * TL, [(a + b) * TL > 99 * TL ? (a - b + 10) * TL : (a + b) * TL, Math.abs(Math.floor(a / 10) - Math.floor(b / 10)) * 10 * TL + Math.abs((a % 10) - (b % 10)) * TL, (a - b - 1) * TL]);
      }
      const a = ri(r, 8, 30);
      const b = ri(r, 2 * a + 3, 99);
      return M(r, "twoVsOne", { item, item2, a, b }, (b - 2 * a) * TL, [(b - a) * TL, (b - 2 * a + 10) * TL, (b - 2 * a - 1) * TL]);
    }
    case 3: {
      const a = ri(r, 120, 950) * TL + (d === 2 ? 50 : 0);
      const b = a - ri(r, 15, 99) * TL - (d >= 1 ? pick(r, [0, 50]) : 0);
      return M(r, "twoShops", { item, a: money(a), b: money(b) }, a - b, [a + b > 99900 ? a - b + 1000 : a + b, a - b + 1000, a - b - TL], d >= 1 ? 50 : TL);
    }
    case 4: {
      for (;;) {
        const [k1, k2] = pick(r, [[2, 3], [3, 5], [2, 5], [4, 6], [3, 4]]);
        const u1 = ri(r, 25, 120);
        const u2 = u1 + pick(r, [-1, 1]) * ri(r, 2, 15);
        if (u2 <= 5) continue;
        const A = T("b.shopA");
        const B = T("b.shopB");
        if (d < 2)
          return W(r, "perPiece", { item, k1, k2, P1: money(k1 * u1 * TL), P2: money(k2 * u2 * TL) }, u1 < u2 ? A : B, [u1 < u2 ? B : A, T("b.samePrice"), T("b.moreIsCheaper")]);
        return M(r, "perPieceBy", { item, k1, k2, P1: money(k1 * u1 * TL), P2: money(k2 * u2 * TL) }, Math.abs(u1 - u2) * TL, [Math.abs(k1 * u1 - k2 * u2) * TL, Math.abs(u1 - u2) * TL * 2, (Math.abs(u1 - u2) + 1) * TL]);
      }
    }
    case 5: {
      const p = lira(r, 25, 140);
      const k = d === 0 ? 3 : d === 1 ? 6 : 7;
      const paid = (k - Math.floor(k / 3)) * p;
      return M(r, "threeForTwo", { item, p: money(p), k }, paid, [k * p, (k - 1) * p, Math.floor(k / 3) * 2 * p]);
    }
    case 6: {
      const q = pick(r, [10, 20, 25, 30, 15]);
      const p1 = ri(r, 4, 40) * 20;
      const after = (p1 * (100 - q)) / 100;
      if (!Number.isInteger(after * 10)) return clothing(c);
      if (d === 0) return M(r, "pctPrice", { item, p: money(p1 * TL), q: pct(q) }, after * TL, [(p1 * q) / 100 * TL, (p1 - q) * TL, p1 * TL], 10);
      const p2 = Math.round(after + pick(r, [-1, 1]) * ri(r, 3, 30)) * TL;
      if (d === 1) {
        const A = T("b.shopA");
        const B = T("b.shopB");
        return W(r, "pctVs", { item, p1: money(p1 * TL), q: pct(q), p2: money(p2) }, after * TL < p2 ? A : B, [after * TL < p2 ? B : A, T("b.samePrice"), T("b.moreIsCheaper")]);
      }
      return M(r, "pctVsBy", { item, p1: money(p1 * TL), q: pct(q), p2: money(p2) }, Math.abs(after * TL - p2), [Math.abs(p1 * TL - p2), Math.abs(after * TL - p2) + TL, (p1 * q) / 100 * TL], 10);
    }
    case 7: {
      for (;;) {
        const ks = r.shuffle([2, 3, 4, 5, 6]).slice(0, 3).sort((x, y) => x - y);
        const u = ks.map(() => ri(r, 40, 150));
        const best = u.indexOf(Math.min(...u));
        if (u.filter((x) => x === u[best]).length > 1) continue;
        const P = ks.map((k, i) => k * u[i]);
        // The dearest pack is not the one with most: the child must work out each unit price.
        if (P.indexOf(Math.min(...P)) === best && d > 0) continue;
        const labels = ks.map((k) => T("b.pack", { k }));
        // Multipacks are of small goods: socks, T-shirts, beanies, gloves.
        const packed = T(`item.${pick(r, ["socks", "tshirt", "beanie", "gloves"])}`);
        return W(r, "bestBuy", { item: packed, k1: ks[0], k2: ks[1], k3: ks[2], P1: money(P[0] * TL), P2: money(P[1] * TL), P3: money(P[2] * TL) }, labels[best], [...labels.filter((_, i) => i !== best), T("b.samePrice")]);
      }
    }
    default: {
      for (;;) {
        const a1 = ri(r, 4, 9);
        const a2 = ri(r, 1, a1 - 2);
        const b1 = ri(r, 1, 4) * 10;
        const b2 = b1 + (a1 - a2) * ri(r, 2, 8) + (d === 2 ? ri(r, 1, a1 - a2 - 1) : 0);
        if (d === 2 && (b2 - b1) % (a1 - a2) === 0) continue;
        const meet = (b2 - b1) / (a1 - a2);
        if (d === 0) {
          const x = ri(r, 2, 12);
          return M(r, "planCost", { a1, b1, x }, (a1 * x + b1) * TL, [(a1 + b1) * x * TL, a1 * x * TL, (b1 * x + a1) * TL]);
        }
        if (d === 1) return N(r, "plansMeet", { a1, b1, a2, b2 }, meet, [meet + 1, Math.round((b1 + b2) / (a1 + a2)), b2 - b1]);
        const n = Math.floor(meet) + 1;
        return N(r, "plansCheaper", { a1, b1, a2, b2 }, n, [n - 1, n + 1, b2 - b1]);
      }
    }
  }
}

// ———————————————————————————————————————— 5 · sports, the team's budget

function sports(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  const [item, item2] = two(c);
  switch (grade) {
    case 1: {
      const b = ri(r, [8, 12, 15][d], [10, 15, 20][d]);
      const p = ri(r, 2, b - 1);
      return M(r, "teamLeft", { item, b, p }, (b - p) * TL, [(b + p) * TL, p * TL, (b - p - 1) * TL]);
    }
    case 2: {
      const k = pick(r, [[2, 3, 4, 5], [5, 10], [10, 4, 5]][d]);
      const p = ri(r, 2, Math.floor(99 / k));
      return M(r, "jerseys", { item, k, p: money(p * TL) }, k * p * TL, [(k + p) * TL, (k - 1) * p * TL, (k + 1) * p * TL]);
    }
    case 3: {
      const k = ri(r, 3, 9);
      const p = ri(r, 12, [40, 70, 99][d]);
      const b = Math.ceil((k * p + ri(r, 5, 80)) / 10) * 10;
      return M(r, "teamBudget", { item, k, p: money(p * TL), b: money(b * TL) }, (b - k * p) * TL, [(b - p) * TL, k * p * TL, (b - k * p + 10) * TL]);
    }
    case 4: {
      const p = ri(r, 15, 95);
      const n = ri(r, 6, 40);
      const left = ri(r, 1, p - 1);
      const b = p * n + left;
      if (d < 2) return N(r, "howMany", { item, p: money(p * TL), b: money(b * TL) }, n, [n + 1, n - 1, left]);
      return M(r, "howManyLeft", { item, p: money(p * TL), b: money(b * TL) }, left * TL, [(p - left) * TL, n * TL, (left + 10) * TL]);
    }
    case 5: {
      const [k, m] = [ri(r, 5, 15), ri(r, 2, 8)];
      const [p, q] = [ri(r, 120, 450), ri(r, 60, 250)];
      const b = Math.ceil((k * p + m * q + ri(r, 50, 900)) / 100) * 100;
      return M(r, "twoBuys", { item, item2, k, m, p: money(p * TL), q: money(q * TL), b: money(b * TL) }, (b - k * p - m * q) * TL, [(b - (k + m) * (p + q) > 0 ? b - (k + m) * (p + q) : b - k * p) * TL, (b - k * p - q) * TL, (k * p + m * q) * TL]);
    }
    case 6: {
      const q = pick(r, [20, 25, 30, 35, 40, 15]);
      const b = ri(r, 10, 90) * 100;
      const part = (b * q) / 100;
      if (d === 0) return M(r, "budgetPct", { b: money(b * TL), q: pct(q) }, part * TL, [(b - part) * TL, q * TL, part * 10 * TL]);
      if (d === 1) return M(r, "budgetPctLeft", { b: money(b * TL), q: pct(q) }, (b - part) * TL, [part * TL, (b - q) * TL, (b - part * 2) * TL]);
      return M(r, "budgetWhole", { c: money(part * TL), q: pct(q) }, b * TL, [(part + (part * q) / 100) * TL, part * q * TL, (part * 2) * TL]);
    }
    case 7: {
      const p = ri(r, 15, 90);
      const x = ri(r, 3, 15);
      const cc = ri(r, 80, 600);
      const t = p * x + cc;
      if (d === 0) {
        const a = ri(r, 3, 9);
        return N(r, "equationSimple", { item, p: money(p * TL), t: money(p * a * TL) }, a, [a + 1, p * a - p, a * 10]);
      }
      return N(r, "equation", { item, item2, p: money(p * TL), c: money(cc * TL), t: money(t * TL) }, x, [Math.round(t / p), x + 1, x - 1]);
    }
    default: {
      const p = ri(r, 15, 90);
      const cc = ri(r, 80, 600);
      const n = ri(r, 4, 20);
      const b = cc + p * n + ri(r, 1, p - 1);
      if (d === 0) return N(r, "equation", { item, item2, p: money(p * TL), c: money(cc * TL), t: money((cc + p * n) * TL) }, n, [Math.round((cc + p * n) / p), n + 1, n - 1]);
      return N(r, "inequality", { item, item2, p: money(p * TL), c: money(cc * TL), b: money(b * TL) }, n, [n + 1, Math.floor(b / p), n - 1]);
    }
  }
}

// ———————————————————————————————————————— 6 · pets, unit price

function pets(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  const item = name(c);
  const food = T("item.petFood");
  switch (grade) {
    case 1: {
      const k = d === 2 ? 3 : 2;
      const p = ri(r, 2, d === 0 ? 5 : d === 1 ? 9 : 6);
      return M(r, "sameTwice", { item, p, k }, k * p * TL, [(k - 1) * p * TL, (p + k) * TL, (k * p + 1) * TL]);
    }
    case 2: {
      const k = pick(r, [[2, 3], [4, 5], [10, 5, 4]][d]);
      const p = ri(r, 2, Math.floor(99 / k));
      return M(r, "kTimes", { item, k, p: money(p * TL) }, k * p * TL, [(k + p) * TL, (k - 1) * p * TL, (k + 1) * p * TL]);
    }
    case 3: {
      const k = ri(r, 2, 9);
      const u = ri(r, 12, [30, 60, 99][d]);
      return M(r, "bagKg", { item: food, k, P: money(k * u * TL) }, u * TL, [(k * u - k) * TL, (u + 10) * TL, (u - 1) * TL]);
    }
    case 4: {
      const [w, mult] = pick(r, [[[500, 2], [250, 4]], [[200, 5], [250, 4], [100, 10]], [[250, 4], [200, 5], [125, 8]]][d]) as [number, number];
      const P = ri(r, 8, 60) * TL;
      return M(r, "gramsToKg", { item: food, w, P: money(P) }, P * mult, [P * (1000 / w / 2), P + 1000, P * mult + P]);
    }
    case 5: {
      const w = ri(r, 2, 8);
      const u = ri(r, 30, 120);
      if (d < 2) return M(r, "kgPrice", { item: food, w, P: money(w * u * TL) }, u * TL, [(w * u - w) * TL, (u + 10) * TL, w * TL]);
      const w2 = w + ri(r, 2, 6);
      const u2 = u - ri(r, 2, 15);
      return M(r, "kgCheaper", { item: food, w, P: money(w * u * TL), w2, P2: money(w2 * u2 * TL) }, (u - u2) * TL, [Math.abs(w2 * u2 - w * u) * TL, (u - u2 + 10) * TL, (w2 - w) * TL]);
    }
    case 6: {
      for (;;) {
        const w = pick(r, [[2.5, 1.5, 0.5], [0.75, 1.25, 2.5], [0.4, 1.6, 2.4, 0.8]][d]);
        const u = ri(r, 400, 1800) * 10;
        const P = u * w;
        if (!Number.isInteger(P)) continue;
        return M(r, "decBag", { item: food, w: f(w), P: money(P) }, u, [Math.round(P * w), Math.round(P / Math.ceil(w)), u + 100], 10);
      }
    }
    case 7: {
      const g = ri(r, 3, 15) * 10;
      const a = ri(r, 2, 5);
      const days = a * ri(r, 2, 6) + (d === 2 ? 0 : 0);
      if (d < 2) return N(r, "foodDays", { item: food, a, w: a * g, days }, g * days, [a * g * days, g * days + g, (a * g) / days > 1 ? Math.round((a * g) / days) : g * a + days], 10, 10);
      const kg = ri(r, 2, 6);
      return N(r, "bagLasts", { item: food, kg, g }, Math.floor((kg * 1000) / g), [Math.floor((kg * 100) / g) || kg * 10, Math.ceil((kg * 1000) / g) + 1, kg * g]);
    }
    default: {
      for (;;) {
        const [a, b, cc] = [ri(r, 1, 9), ri(r, 1, 9), ri(r, 1, 6)];
        const t = a + b + cc;
        if (d === 0) return W(r, "petProb", { a, b, c: cc }, frac(b, t), [...(b < a + cc ? [frac(b, a + cc)] : []), frac(a, t), `1/${t}`, frac(b, t + 1), frac(cc, t), frac(a + cc, t), frac(a + b, t)]);
        if (d === 1) return W(r, "petProbOr", { a, b, c: cc }, frac(a + cc, t), [frac(a, t), frac(cc, t), frac(b, t), frac(a + cc, t + 1), frac(a + cc, t + b)]);
        if (a + cc <= b) continue;
        return N(r, "petProbAdd", { a, b, c: cc }, a + cc - b, [a + cc, b, a - b + cc + 1]);
      }
    }
  }
}

// ———————————————————————————————————————— 7 · grocery, packs and amounts

function grocery(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  const item = name(c);
  switch (grade) {
    case 1: {
      const a = ri(r, [6, 10, 14][d], [10, 15, 20][d]);
      const b = ri(r, 1, a - 1);
      return N(r, "shelfLeft", { item, a, b }, a - b, [a + b, b, a - b + 1], 1, 0);
    }
    case 2: {
      const k = pick(r, [[2, 5, 10], [3, 4, 6], [6, 8, 10, 12]][d]);
      const m = ri(r, 2, Math.floor(99 / k));
      return N(r, "crates", { item, k, m }, k * m, [k + m, k * (m - 1), k * m + k]);
    }
    case 3: {
      const w = pick(r, [[500, 250, 200, 100], [500, 250, 200, 100], [125, 200, 250, 50]][d]);
      const kg = d === 0 ? 1 : ri(r, 2, d === 1 ? 3 : 4);
      const pack = T(`item.${pick(r, ["rice", "tea", "salt", "olives", "pasta"])}`);
      return N(r, "gramPacks", { item: pack, kg, w }, (kg * 1000) / w, [(kg * 100) / w >= 1 && (kg * 100) % w === 0 ? (kg * 100) / w : kg * 10, (kg * 1000) / w + 1, w / 10]);
    }
    case 4: {
      const milk = T("item.milk");
      if (d === 0) {
        const l = ri(r, 1, 9);
        const ml = ri(r, 1, 19) * 50;
        return N(r, "litreMl", { item: milk, l, ml }, l * 1000 + ml, [l * 100 + ml, l + ml, l * 1000 - ml], 50);
      }
      const l = ri(r, 1, 5);
      const w = pick(r, d === 1 ? [200, 250, 500] : [125, 200, 250]);
      return N(r, "litreCups", { item: milk, l, w }, (l * 1000) / w, [(l * 100) / w >= 1 ? (l * 100) / w : l * 10, (l * 1000) / w + 1, l * w]);
    }
    case 5: {
      const cheese = T("item.cheese");
      const w = d === 0 ? pick(r, [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.25, 0.75, 0.05]) : d === 1 ? ri(r, 1, 3) + pick(r, [0.25, 0.5, 0.75, 0.2, 0.4, 0.6, 0.8]) : ri(r, 0, 2) + pick(r, [0.05, 0.125, 0.375, 0.35, 0.65, 0.005, 0.045]);
      return N(r, "decGrams", { item: cheese, w: f(w) }, Math.round(w * 1000), [Math.round(w * 100), Math.round(w * 10000), Math.round(w * 1000) + 100], 50);
    }
    case 6: {
      const ml = pick(r, [[250, 500], [200, 250, 500, 750], [150, 300, 400, 750, 1250]][d]);
      const n = ri(r, 2, [8, 12, 12][d]);
      const [l, w] = [(ml * n) / 1000, ml / 1000];
      return N(r, "bottlesDec", { item: T("item.ayran"), l: f(l), w: f(w) }, n, [n * 10, n + 1, n - 1 > 0 ? n - 1 : n + 2, n * 2]);
    }
    case 7: {
      for (;;) {
        const a = ri(r, 1, 4);
        const b = ri(r, 1, 5);
        if (a === b || gcd(a, b) !== 1) continue;
        const k = d === 2 ? pick(r, [0.5, 1.5, 2.5]) : ri(r, 1, d === 0 ? 3 : 6);
        const t = (a + b) * k;
        return N(r, "mixRatio", { a, b, t: f(t) }, a * k, [b * k, t / a > 0 ? Math.round((t / a) * 10) / 10 : t, a * k + 1].filter((x) => x !== a * k), Number.isInteger(a * k) ? 1 : 0.5, 0.5);
      }
    }
    default: {
      const x = ri(r, 2, 4);
      const y = ri(r, 2, 5);
      const ten = (e: number) => `10${sup(e)}`;
      if (d < 2) return W(r, "powerCrates", { A: ten(x), B: ten(y) }, ten(x + y), [ten(x * y), `20${sup(x + y)}`, ten(x + y + 1), ten(x + y - 1)]);
      const z = x + y + ri(r, 1, 3);
      return W(r, "powerShare", { A: ten(z), B: ten(x) }, ten(z - x), [ten(Math.max(1, Math.round(z / x))), `1${sup(z - x)}`, ten(z + x), ten(z - x + 1), ten(z - x - 1)]);
    }
  }
}

// ———————————————————————————————————————— 8 · café, adding up

function cafe(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  const [item, item2] = two(c);
  const item3 = name(c, 2);
  switch (grade) {
    case 1: {
      const a = ri(r, 2, [5, 9, 9][d]);
      const b = ri(r, 1, Math.min(9, [10, 15, 20][d] - a));
      return M(r, "twoTreats", { item, item2, a, b }, (a + b) * TL, [Math.abs(a - b) * TL || (a + b + 2) * TL, (a + b + 1) * TL, (a + b - 1) * TL]);
    }
    case 2: {
      const a = ri(r, 11, 35);
      const b = ri(r, 11, 30);
      const e = d === 0 ? 0 : ri(r, 5, Math.max(6, 99 - a - b));
      if (d === 0) return M(r, "twoTreats", { item, item2, a, b }, (a + b) * TL, [(a + b + 10) * TL, (a - b > 0 ? a - b : b - a) * TL, (a + b - 1) * TL]);
      return M(r, "threeTreats", { item, item2, item3, a, b, c: e }, (a + b + e) * TL, [(a + b) * TL, (a + b + e + 10) * TL, (a + b + e - 10) * TL]);
    }
    case 3: {
      const a = ri(r, 15, 99) * TL + (d > 0 ? 50 : 0);
      const b = ri(r, 15, 99) * TL + (d === 2 ? 50 : 0);
      return M(r, "menu", { item, item2, a: money(a), b: money(b) }, a + b, [a + b + TL, a + b - 50 > 0 ? a + b - 50 : a + b + 50, Math.abs(a - b)], d > 0 ? 50 : TL);
    }
    case 4: {
      const k = ri(r, 3, [6, 9, 15][d]);
      const [a, b] = [ri(r, 20, 95), ri(r, 15, 80)];
      return M(r, "groupOrder", { item, item2, k, a: money(a * TL), b: money(b * TL) }, k * (a + b) * TL, [(k * a + b) * TL, (a + b) * TL, k * (a + b + 1) * TL]);
    }
    case 5: {
      const k = ri(r, 2, 8);
      const each = d === 2 ? ri(r, 30, 250) * TL + 50 : ri(r, 30, 250) * TL;
      return M(r, "split", { k, t: money(each * k) }, each, [each * k - k * TL, each + TL, each - TL], d === 2 ? 50 : TL);
    }
    case 6: {
      const q = pick(r, [[10], [5, 10, 15], [12, 15, 8]][d]);
      const t = ri(r, 10, 99) * 10 * TL + (d === 2 ? ri(r, 1, 9) * 10 * TL / 10 : 0);
      const n = (t * (100 + q)) / 100;
      if (!Number.isInteger(n)) return cafe(c);
      return M(r, "tip", { t: money(t), q: pct(q) }, n, [(t * q) / 100, t + q * TL, t * (1 + q / 10)], 10);
    }
    case 7: {
      for (;;) {
        const a = ri(r, 1, 5);
        const b = ri(r, a + 1, 8);
        if (gcd(a, b) !== 1) continue;
        const u = ri(r, 10, 90) * (d === 2 ? 50 : TL);
        const t = (a + b) * u;
        return M(r, "ratioBill", { a, b, t: money(t) }, b * u, [a * u, t / 2, t - a], d === 2 ? 50 : TL);
      }
    }
    default: {
      for (;;) {
        const [a, b, e] = [ri(r, 1, 8), ri(r, 1, 8), ri(r, 1, 8)];
        const t = a + b + e;
        const cake = T("item.cakeSlice");
        const ice = T("item.iceCream");
        const cookie = T("item.cookie");
        if (d === 0) return W(r, "menuProb", { a, b, c: e, item: cake, item2: ice, item3: cookie }, frac(b, t), [...(b < a + e ? [frac(b, a + e)] : []), frac(a, t), `1/${t}`, frac(b, t + 1), frac(e, t), frac(a + e, t), frac(a + b, t)]);
        if (d === 1) {
          const most = Math.max(a, b, e);
          if ([a, b, e].filter((x) => x === most).length > 1) continue;
          const all = [cake, ice, cookie];
          const right = all[[a, b, e].indexOf(most)];
          return W(r, "menuMost", { a, b, c: e, item: cake, item2: ice, item3: cookie }, right, [...all.filter((x) => x !== right), T("b.sameChance")]);
        }
        if (b + e <= a) continue;
        return N(r, "menuHalf", { a, b, c: e, item: cake, item2: ice, item3: cookie }, b + e - a, [b + e, a, t - a]);
      }
    }
  }
}

// ———————————————————————————————————————— 9 · stall, cost and profit

function stall(c: Ctx): BonusSpec {
  const { r, d, grade } = c;
  const item = name(c);
  switch (grade) {
    case 1: {
      const b = ri(r, [5, 9, 12][d], [10, 15, 20][d]);
      const a = ri(r, 1, b - 1);
      return M(r, "profitOne", { item, a, b }, (b - a) * TL, [(a + b) * TL, a * TL, (b - a + 1) * TL]);
    }
    case 2: {
      if (d === 0) {
        const b = ri(r, 30, 99);
        const a = ri(r, 10, b - 5);
        return M(r, "profitOne", { item, a, b }, (b - a) * TL, [(a + b) * TL > 99 * TL ? (b - a + 10) * TL : (a + b) * TL, a * TL, (b - a - 1) * TL]);
      }
      const k = pick(r, d === 1 ? [2, 3, 4, 5] : [5, 10, 4]);
      const m = ri(r, 2, Math.floor(99 / k));
      return M(r, "profitEach", { item, k, m }, k * m * TL, [(k + m) * TL, (k - 1) * m * TL, (k + 1) * m * TL]);
    }
    case 3: {
      const k = ri(r, 3, 9);
      const cc = ri(r, 5, 60);
      const s = cc + ri(r, 2, [9, 20, 35][d]);
      return M(r, "profitMany", { item, k, c: money(cc * TL), s: money(s * TL) }, k * (s - cc) * TL, [(s - cc) * TL, k * s * TL, (k * s - cc) * TL]);
    }
    case 4: {
      const k = ri(r, 10, [30, 60, 99][d]);
      const cc = ri(r, 12, 70);
      const s = cc + ri(r, 5, 30);
      const rent = ri(r, 1, Math.floor((k * (s - cc)) / 50)) * 50;
      return M(r, "profitRent", { item, k, c: money(cc * TL), s: money(s * TL), f: money(rent * TL) }, (k * (s - cc) - rent) * TL, [k * (s - cc) * TL, (k * s - rent) * TL, (k * (s - cc) + rent) * TL]);
    }
    case 5: {
      const m = ri(r, 6, 45);
      const n = ri(r, 8, [25, 60, 120][d]);
      const fee = m * n - (d === 0 ? 0 : ri(r, 1, m - 1));
      return N(r, "breakEven", { item, f: money(fee * TL), m: money(m * TL) }, Math.ceil(fee / m), [Math.floor(fee / m), Math.ceil(fee / m) + 1, fee - m > 0 ? Math.min(fee - m, Math.ceil(fee / m) * 3) : m]);
    }
    case 6: {
      const q = pick(r, [10, 20, 25, 30, 40, 50, 15]);
      const cc = ri(r, 2, 30) * 20;
      const sale = (cc * (100 + q)) / 100;
      if (d < 2) return M(r, "pctProfit", { item, c: money(cc * TL), q: pct(q) }, sale * TL, [((cc * q) / 100) * TL, (cc + q) * TL, cc * TL * 2], 10);
      return M(r, "pctProfitCost", { item, s: money(sale * TL), q: pct(q) }, cc * TL, [(sale - (sale * q) / 100) * TL, (sale - q) * TL, sale * TL], 10);
    }
    case 7: {
      const q = pick(r, [[25, 50, 20], [10, 20, 40, 30], [15, 35, 60, 12]][d]);
      const cc = ri(r, 2, 40) * 20;
      const s = (cc * (100 + q)) / 100;
      if (!Number.isInteger(s)) return stall(c);
      return W(r, "findPct", { item, c: money(cc * TL), s: money(s * TL) }, pct(q), [pct(Math.round(((s - cc) * 100) / s)), pct(s - cc > 100 ? q + 10 : s - cc), pct(q + 5), pct(q - 5), pct(q * 2)]);
    }
    default: {
      const m = ri(r, 3, 15);
      const fee = ri(r, 10, 60) * 10;
      if (d === 0) {
        const lo = Math.max(20, Math.ceil(fee / m) + 5);
        const x = ri(r, lo, lo + 60);
        return M(r, "profitLine", { m, f: fee, x }, (m * x - fee) * TL, [m * x * TL, (m * x + fee) * TL, (m * x - fee + 10) * TL]);
      }
      const x0 = fee / m;
      const n = Math.floor(x0) + 1;
      if (d === 1) return N(r, "profitZero", { m, f: fee }, n, [Math.ceil(x0) === n ? n - 1 : Math.ceil(x0), n + 1, Math.round(fee / 10)]);
      const target = ri(r, 10, 50) * 10;
      const k = Math.ceil((fee + target) / m);
      return N(r, "profitTarget", { m, f: fee, t: target }, k, [Math.ceil(target / m), k - 1, k + 1]);
    }
  }
}

const SHOP_BONUS = [greengrocer, bakery, toys, stationery, clothing, sports, pets, grocery, cafe, stall];

/** The shop's question for a grade and level (grades outside 1-8 are taken to the nearest). */
export function bonusFor(shop: number, c: Ctx): BonusSpec {
  const grade = Math.min(8, Math.max(1, Math.round(c.grade)));
  let items = c.items;
  if (c.prices && c.prices.length === items.length && items.length >= 4) {
    const order = items.map((_, i) => i).sort((a, b) => (grade <= 2 ? 1 : -1) * (c.prices![a] - c.prices![b]) || a - b);
    items = c.r.shuffle(order.slice(0, Math.ceil(items.length / 2)).map((i) => items[i]));
  }
  return SHOP_BONUS[shop]({ ...c, grade, items });
}

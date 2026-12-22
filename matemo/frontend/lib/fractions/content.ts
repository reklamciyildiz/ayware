import { formatNumber } from "../operations/curriculum";
import type { Random } from "../random";

/**
 * Kesir Kristalleri's tasks, grade × kind × difficulty, after the MEB programme (Türkiye Yüzyılı Maarif Modeli; checked
 * against the programme text 8 December 2026). Fractions start in 2nd grade, so a 1st grader plays 2nd grade's.
 *
 * 2. Bütün, yarım, çeyrek (MAT.2.1.7), in words: the fraction sign comes in 3rd grade.
 * 3. The fraction notation, unit fractions, numerator and denominator (MAT.3.1.9-11).
 * 4. Proper, improper and mixed fractions; equivalent fractions; unit fractions and like denominators compared; a
 *    fraction of a quantity; adding and subtracting like fractions (MAT.4.1.6-12).
 * 5. Fractions shown another way, decimal and percent, and compared across the ways (MAT.5.1.3-4).
 * 6. Decimal places as tenths, hundredths, thousandths; a fraction is a division (ending and repeating decimals); the
 *    four operations (MAT.6.1.5-7).
 * 7. Rational numbers: negatives on the number line, repeating decimals, comparing, operations with signs (MAT.7.1.1-4).
 * 8. Powers and roots of fractions, negative exponents, rational or irrational (MAT.8.1.1-3).
 *
 * The four kinds stay: light a crystal's parts (fill), lay unit pieces (bridge), weigh two amounts (compare), find the
 * same amount another way (portal). Every task says the way to think it (`way`, its hint and its explanation).
 */

export interface Fraction {
  n: number;
  d: number;
}

/** An amount as the child sees it ("3/4", "yarım", "0,35", "%25", "1 2/3", "3 ÷ 4", "(2/3)²") and its exact value. */
export interface Amount {
  label: string;
  value: Fraction;
}

export type Mode = "fill" | "bridge" | "compare" | "portal";

export interface Task {
  mode: Mode;
  /** The question: a key under `fractions.ask.` and its values. */
  ask: string;
  vars: Record<string, string | number>;
  target: Amount;
  /** Fill and bridge: equal parts in one whole, how many make the target, and the wholes on screen. */
  parts: number;
  need: number;
  wholes: number;
  /** Bridge: what one tap adds ("1/4", "çeyrek", "0,1", "%20"). */
  piece: string;
  /** Compare: the right-hand side. */
  rival: Amount | null;
  /** Compare: bars under both sides (grades 2-4, who compare on models); from 5th grade only the numbers. */
  bars: boolean;
  /** Portal: a picture to read (3rd grade: which fraction is lit). */
  show: { parts: number; filled: number } | null;
  choices: string[];
  answer: string;
  /** The strategy: a key under `fractions.way.`. */
  way: string;
  /** Portal: the worked line shown once solved ("7/4 = 1 3/4"). */
  solution: string;
}

// Exact arithmetic.

const gcd = (a: number, b: number): number => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) [x, y] = [y, x % y];
  return Math.max(1, x);
};
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
/** A pair from a list ([3, 4]) as a fraction. */
const P = (pair: readonly [number, number]) => F(pair[0], pair[1]);
export const F = (n: number, d: number): Fraction => {
  const g = gcd(n, d);
  const s = d < 0 ? -1 : 1;
  return { n: (s * n) / g, d: (s * d) / g };
};
export const cmp = (a: Fraction, b: Fraction) => Math.sign(a.n * b.d - b.n * a.d);
const add = (a: Fraction, b: Fraction) => F(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Fraction, b: Fraction) => F(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: Fraction, b: Fraction) => F(a.n * b.n, a.d * b.d);
const quo = (a: Fraction, b: Fraction) => F(a.n * b.d, a.d * b.n);
const same = (a: Fraction, b: Fraction) => cmp(a, b) === 0;

// How amounts are written.

/** "3/4", "−3/4"; a whole number as itself. */
export const frac = (f: Fraction) => (f.d === 1 ? formatNumber(f.n) : `${f.n < 0 ? "−" : ""}${Math.abs(f.n)}/${f.d}`);
/** "1 3/4" (a mixed number), "2", "3/4". */
export function mixed(f: Fraction): string {
  const w = Math.trunc(f.n / f.d);
  const rest = Math.abs(f.n % f.d);
  if (rest === 0) return formatNumber(w);
  if (w === 0) return frac(f);
  return `${w < 0 ? "−" : ""}${Math.abs(w)} ${rest}/${f.d}`;
}
/** Whether the decimal ends (the denominator has only 2s and 5s). */
const ends = (f: Fraction) => {
  let d = f.d;
  while (d % 2 === 0) d /= 2;
  while (d % 5 === 0) d /= 5;
  return d === 1;
};
/** "0,35"; a repeating one as "0,333…" (its period written out until it shows). */
export function decimal(f: Fraction): string {
  if (ends(f)) return formatNumber(f.n / f.d);
  const sign = f.n < 0 ? "−" : "";
  let rest = Math.abs(f.n) % f.d;
  let digits = "";
  for (let i = 0; i < 6; i++) {
    rest *= 10;
    digits += Math.floor(rest / f.d);
    rest %= f.d;
  }
  return `${sign}${Math.floor(Math.abs(f.n) / f.d)},${digits}…`;
}
const percent = (f: Fraction) => `%${formatNumber((f.n * 100) / f.d)}`;
const amount = (label: string, value: Fraction): Amount => ({ label, value });
const sup = (n: number) => (n < 0 ? "⁻" : "") + [...String(Math.abs(n))].map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]).join("");

// 2nd grade's words.

const W = {
  whole: amount("bütün", F(1, 1)),
  half: amount("yarım", F(1, 2)),
  quarter: amount("çeyrek", F(1, 4)),
  twoQuarters: amount("2 çeyrek", F(1, 2)),
  threeQuarters: amount("3 çeyrek", F(3, 4)),
  twoHalves: amount("2 yarım", F(1, 1)),
  fourQuarters: amount("4 çeyrek", F(1, 1)),
};

// Picking.

const between = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);
const one = <T>(r: Random, items: readonly T[]): T => items[r.int(0, items.length)];
/** A proper fraction with a denominator from `dens` (numerator 1 to d − 1). */
const proper = (r: Random, dens: readonly number[]) => {
  const d = one(r, dens);
  return { n: between(r, 1, d - 1), d };
};
/** An improper fraction n/d, between 1 and `most` wholes, not a whole number. */
const improper = (r: Random, dens: readonly number[], most = 2) => {
  const d = one(r, dens);
  let n = between(r, d + 1, most * d - 1);
  if (n % d === 0) n += 1;
  return { n, d };
};

// Task builders.

const base = {
  vars: {},
  parts: 0,
  need: 0,
  wholes: 1,
  piece: "",
  rival: null,
  bars: false,
  show: null,
  choices: [] as string[],
  answer: "",
  solution: "",
};

/** The wholes on screen for `need` parts of `parts`: enough, plus one when it fills them exactly (no "light them all"). */
const wholesFor = (need: number, parts: number) => Math.min(3, Math.max(1, Math.ceil(need / parts) + (need % parts === 0 ? 1 : 0)));

function fill(target: Amount, parts: number, way: string, piece = `1/${parts}`): Task {
  const need = (target.value.n * parts) / target.value.d;
  return { ...base, mode: "fill", ask: "fill", vars: { x: target.label }, target, parts, need, wholes: wholesFor(need, parts), piece, way };
}

function bridge(target: Amount, parts: number, piece: string, way: string): Task {
  const need = (target.value.n * parts) / target.value.d;
  return { ...base, mode: "bridge", ask: "bridge", vars: { x: target.label, piece }, target, parts, need, wholes: wholesFor(need, parts), piece, way };
}

function compare(left: Amount, right: Amount, way: string, bars: boolean): Task {
  const c = cmp(left.value, right.value);
  return { ...base, mode: "compare", ask: "compare", target: left, rival: right, bars, choices: ["left", "equal", "right"], answer: c > 0 ? "left" : c < 0 ? "right" : "equal", way };
}

/** Neighbours of a written number in its own form ("5/8" → 4/8, 6/8, 5/9; "1 3/4" → 1 2/4 …; "6" → 5, 7, 8). */
function nearby(answer: string): string[] {
  const m = /^(−?)(?:(\d+) )?(\d+)\/(\d+)$/.exec(answer);
  if (m) {
    const [, sign, w, n, d] = m;
    const head = `${sign}${w ? `${w} ` : ""}`;
    const N = Number(n);
    const D = Number(d);
    return [`${head}${N + 1}/${D}`, N > 1 ? `${head}${N - 1}/${D}` : `${head}${N}/${D + 1}`, `${head}${N}/${D + 2}`, `${head}${N + 2}/${D}`];
  }
  const k = /^−?\d+$/.test(answer) ? Number(answer.replace("−", "-")) : NaN;
  return Number.isNaN(k) ? [] : [k + 1, k - 1, k + 2, k * 2].filter((x) => x > 0 || answer.startsWith("−")).map(formatNumber);
}

function portal(ask: string, vars: Task["vars"], target: Amount, answer: string, wrong: readonly string[], way: string, solution: string, r: Random, show: Task["show"] = null): Task {
  const others = [...new Set([...wrong, ...nearby(answer)].filter((w) => w !== answer))].slice(0, 3);
  return { ...base, mode: "portal", ask, vars, target, choices: r.shuffle([answer, ...others]), answer, way, solution, show };
}

/** The usual slips with a fraction: numerator and denominator swapped, one off, the other part, the denominator doubled. */
const slips = (f: Fraction) => [F(f.d, f.n), F(f.n + 1, f.d), F(f.n, f.d + 1), F(Math.max(1, f.d - f.n), f.d), F(f.n, f.d * 2), F(f.n * 2, f.d)].filter((x) => !same(x, f) && x.n > 0);

type Plan = Record<Mode, readonly [(r: Random) => Task, (r: Random) => Task, (r: Random) => Task]>;

// --- 2nd grade: bütün, yarım, çeyrek, in words. ---

const g2: Plan = {
  fill: [
    (r) => fill(one(r, [W.half, W.whole, W.twoHalves]), 2, "half", "yarım"),
    (r) => fill(one(r, [W.quarter, W.twoQuarters, W.threeQuarters, W.fourQuarters]), 4, "quarter", "çeyrek"),
    // Yarım on a crystal of four: two quarters.
    (r) => fill(one(r, [W.half, W.whole, W.twoHalves, amount("yarım ve çeyrek", F(3, 4))]), 4, "quarter", "çeyrek"),
  ],
  bridge: [
    (r) => bridge(one(r, [W.half, W.whole]), 2, "yarım", "half"),
    (r) => bridge(one(r, [W.twoQuarters, W.threeQuarters, W.fourQuarters, W.quarter]), 4, "çeyrek", "quarter"),
    (r) => bridge(one(r, [W.half, W.whole, amount("yarım ve çeyrek", F(3, 4))]), 4, "çeyrek", "quarter"),
  ],
  compare: [
    (r) => (r.next() < 0.5 ? compare(W.whole, W.half, "half", true) : compare(W.half, W.whole, "half", true)),
    (r) => one(r, [() => compare(W.half, W.quarter, "quarter", true), () => compare(W.quarter, W.half, "quarter", true), () => compare(W.quarter, W.threeQuarters, "quarter", true)])(),
    (r) => one(r, [() => compare(W.twoQuarters, W.half, "quarter", true), () => compare(W.threeQuarters, W.half, "quarter", true), () => compare(W.whole, W.fourQuarters, "quarter", true), () => compare(W.half, W.threeQuarters, "quarter", true)])(),
  ],
  portal: [
    (r) => {
      const [x, unit, k] = one(r, [["Bir bütün", "yarım", 2], ["Bir yarım", "çeyrek", 2], ["Bir bütün", "çeyrek", 4]] as const);
      return portal("howMany", { x, unit }, W.whole, `${k} ${unit}`, r.shuffle([1, 2, 3, 4, 5].filter((n) => n !== k)).map((n) => `${n} ${unit}`), unit === "yarım" ? "half" : "quarter", `${x} = ${k} ${unit}`, r);
    },
    // Wholes and halves together: how the three are tied.
    (r) => {
      const [x, unit, k] = one(r, [["İki yarım", "çeyrek", 4], ["Bir bütün ve bir yarım", "yarım", 3], ["İki bütün", "yarım", 4], ["Bir bütün ve bir yarım", "çeyrek", 6], ["İki bütün", "çeyrek", 8]] as const);
      return portal("howMany", { x, unit }, W.whole, `${k} ${unit}`, r.shuffle([2, 3, 4, 5, 6, 7, 8].filter((n) => n !== k)).map((n) => `${n} ${unit}`), unit === "yarım" ? "half" : "quarter", `${x} = ${k} ${unit}`, r);
    },
    (r) => {
      const [a, b, op, result] = one(r, [
        ["yarım", "çeyrek", "join", "3 çeyrek"],
        ["çeyrek", "çeyrek", "join", "yarım"],
        ["yarım", "yarım", "join", "bütün"],
        ["3 çeyrek", "çeyrek", "join", "bütün"],
        ["bütün", "çeyrek", "take", "3 çeyrek"],
        ["bütün", "yarım", "take", "yarım"],
      ] as const);
      return portal(op, { a, b }, W.whole, result, ["çeyrek", "yarım", "3 çeyrek", "bütün", "2 bütün"], "quarter", `${a} ${op === "join" ? "+" : "−"} ${b} = ${result}`, r);
    },
  ],
};

// --- 3rd grade: the notation, unit fractions, numerator and denominator. ---

const read = (r: Random, dens: readonly number[], unit = false): Task => {
  const f = unit ? { n: 1, d: one(r, dens) } : proper(r, dens);
  const answer = `${f.n}/${f.d}`;
  return portal("read", {}, amount(answer, F(f.n, f.d)), answer, [`${f.d}/${f.n}`, `${f.d - f.n}/${f.d}`, `${f.n}/${f.d - f.n}`, `${f.n}/${f.d + 1}`, `${f.n + 1}/${f.d}`].filter((x) => !x.endsWith("/0") && !x.startsWith("0/")), "read", `${f.d} eş parçanın ${f.n} tanesi: ${answer}`, r, { parts: f.d, filled: f.n });
};
const as = (f: { n: number; d: number }) => amount(`${f.n}/${f.d}`, F(f.n, f.d));

const g3: Plan = {
  fill: [
    (r) => { const d = between(r, 2, 6); return fill(as({ n: 1, d }), d, "unit"); },
    (r) => { const d = between(r, 3, 8); return fill(as({ n: between(r, 2, d - 1), d }), d, "unit"); },
    (r) => { const d = one(r, [9, 10, 12]); const f = r.next() < 0.2 ? { n: d, d } : { n: between(r, 2, d - 1), d }; return fill(as(f), d, "unit"); },
  ],
  bridge: [
    (r) => { const f = proper(r, [2, 3, 4]); return bridge(as(f), f.d, `1/${f.d}`, "unit"); },
    (r) => { const f = proper(r, [5, 6, 7, 8]); return bridge(as(f), f.d, `1/${f.d}`, "unit"); },
    (r) => { const d = one(r, [10, 12]); const f = r.next() < 0.25 ? { n: d, d } : { n: between(r, 2, d - 1), d }; return bridge(as(f), d, `1/${d}`, "unit"); },
  ],
  compare: [
    (r) => { const d = between(r, 3, 6); const [a, b] = r.shuffle([1, 2, 3, 4, 5].filter((n) => n < d)).slice(0, 2); return compare(as({ n: a, d }), as({ n: b, d }), "sameDen", true); },
    (r) => { const d = between(r, 7, 10); const [a, b] = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => n < d)).slice(0, 2); return compare(as({ n: a, d }), as({ n: b, d }), "sameDen", true); },
    // The whole as d/d next to a part.
    (r) => { const d = between(r, 5, 12); const n = between(r, 2, d - 1); return r.next() < 0.5 ? compare(as({ n: d, d }), as({ n, d }), "whole", true) : compare(as({ n, d }), as({ n: d, d }), "whole", true); },
  ],
  portal: [(r) => read(r, [2, 3, 4, 5]), (r) => read(r, [6, 7, 8]), (r) => read(r, [9, 10, 12], r.next() < 0.3)],
};

// --- 4th grade: proper, improper, mixed; equivalent; compare; a fraction of a quantity; like fractions. ---

const asMixed = (f: Fraction) => amount(mixed(f), f);

const g4: Plan = {
  fill: [
    (r) => { const f = proper(r, [3, 4, 5, 6, 8, 10]); return fill(as(f), f.d, "unit"); },
    (r) => { const f = improper(r, [2, 3, 4, 5, 6]); return fill(as(f), f.d, "improper"); },
    (r) => { const f = improper(r, [2, 3, 4, 5]); return fill(asMixed(F(f.n, f.d)), f.d, "mixed"); },
  ],
  bridge: [
    (r) => { const f = proper(r, [5, 6, 7, 8, 9, 10]); return bridge(as(f), f.d, `1/${f.d}`, "unit"); },
    (r) => { const f = improper(r, [3, 4, 5, 6]); return bridge(as(f), f.d, `1/${f.d}`, "improper"); },
    (r) => { const f = improper(r, [2, 3, 4, 5], 3); return bridge(asMixed(F(f.n, f.d)), f.d, `1/${f.d}`, "mixed"); },
  ],
  compare: [
    // MAT.4.1.9: like denominators, improper ones too.
    (r) => { const d = between(r, 3, 9); const a = between(r, 1, 2 * d - 1); let b = between(r, 1, 2 * d - 1); if (b === a) b = a + 1; return compare(as({ n: a, d }), as({ n: b, d }), "sameDen", true); },
    // MAT.4.1.8: unit fractions.
    (r) => { const [a, b] = r.shuffle([2, 3, 4, 5, 6, 8, 10]).slice(0, 2); return compare(as({ n: 1, d: a }), as({ n: 1, d: b }), "unitCompare", true); },
    // An improper fraction against a mixed number, the same amount at times.
    (r) => { const f = improper(r, [2, 3, 4, 5]); const g = r.next() < 0.35 ? f : improper(r, [f.d]); return r.next() < 0.5 ? compare(as(f), asMixed(F(g.n, g.d)), "mixed", true) : compare(asMixed(F(g.n, g.d)), as(f), "mixed", true); },
  ],
  portal: [
    // MAT.4.1.7: an equivalent fraction.
    (r) => {
      const f = F(between(r, 1, 4), one(r, [3, 4, 5, 6]));
      const k = between(r, 2, 4);
      const answer = `${f.n * k}/${f.d * k}`;
      return portal("same", { x: frac(f) }, amount(frac(f), f), answer, [`${f.n * k}/${f.d}`, `${f.n}/${f.d * k}`, `${f.n + k}/${f.d + k}`, `${f.d * k}/${f.n * k}`], "equivalent", `${frac(f)} = ${answer}`, r);
    },
    // MAT.4.1.6: improper ↔ mixed.
    (r) => {
      const p = improper(r, [2, 3, 4, 5, 6], 3);
      const g = F(p.n, p.d);
      const w = Math.floor(g.n / g.d);
      const rest = g.n % g.d;
      if (r.next() < 0.5) return portal("mixed", { x: frac(g) }, amount(frac(g), g), mixed(g), [`${rest} ${w}/${g.d}`, `${w} ${rest}/${g.n}`, `${w + 1} ${rest}/${g.d}`, `${g.n} 1/${g.d}`].filter((x) => !/ 0\//.test(x)), "toMixed", `${frac(g)} = ${mixed(g)}`, r);
      return portal("improper", { x: mixed(g) }, amount(mixed(g), g), frac(g), [`${w + rest}/${g.d}`, `${w * rest + g.d}/${g.d}`, `${g.n}/${g.d * w}`, `${g.n + 1}/${g.d}`], "toImproper", `${mixed(g)} = ${frac(g)}`, r);
    },
    // MAT.4.1.10-11: a fraction of a quantity; like fractions added and taken away.
    (r) => {
      if (r.next() < 0.4) {
        const d = one(r, [2, 3, 4, 5, 6, 8]);
        const n = between(r, 1, d - 1);
        const w = d * between(r, 2, 9);
        const x = (w / d) * n;
        return portal("quantity", { w, f: `${n}/${d}` }, amount(`${n}/${d}`, F(n, d)), String(x), [String(w / d), String(w - x), String(x + w / d), String(w * n), String(w)], "quantity", `${w} ÷ ${d} × ${n} = ${x}`, r);
      }
      const d = between(r, 5, 12);
      const a = between(r, 2, d - 1);
      const b = between(r, 1, a - 1);
      const plus = r.next() < 0.5 && a + b <= 2 * d;
      const result = plus ? `${a + b}/${d}` : `${a - b}/${d}`;
      const e = `${a}/${d} ${plus ? "+" : "−"} ${b}/${d}`;
      return portal("calc", { e }, amount(e, F(plus ? a + b : a - b, d)), result, plus ? [`${a + b}/${2 * d}`, `${a + b + 1}/${d}`, `${a - b}/${d}`] : [`${a - b}/${2 * d}`, `${a + b}/${d}`, `${a - b + 1}/${d}`], "likeAdd", `${e} = ${result}`, r);
    },
  ],
};

// --- 5th grade: the same amount as a mixed number, a decimal, a percent; compared across the ways. ---

/** A fraction whose decimal and percent are short: halves, quarters, fifths, tenths, twentieths, twenty-fifths. */
const tidy = (r: Random) => P(one(r, [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [3, 10], [7, 10], [9, 10], [3, 20], [7, 20], [11, 20], [9, 25], [12, 25]] as const));

const g5: Plan = {
  fill: [
    (r) => { const f = improper(r, [2, 3, 4, 5, 6]); return fill(asMixed(F(f.n, f.d)), f.d, "mixed"); },
    (r) => { const f = P(one(r, [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [3, 10], [7, 10], [9, 10]] as const)); return fill(amount(decimal(f), f), f.d, "decimal"); },
    (r) => { const f = P(one(r, [[1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [1, 2]] as const)); return fill(amount(percent(f), f), f.d, "percent"); },
  ],
  bridge: [
    (r) => { const f = improper(r, [3, 4, 5, 6]); return bridge(asMixed(F(f.n, f.d)), f.d, `1/${f.d}`, "mixed"); },
    (r) => { const n = one(r, [between(r, 3, 9), between(r, 11, 19)]); const f = F(n, 10); return bridge(amount(decimal(f), f), 10, "0,1", "decimal"); },
    (r) => { const [step, d] = one(r, [[20, 5], [25, 4], [10, 10]] as const); const k = between(r, 2, d === 10 ? 9 : d - 1 + (r.next() < 0.3 ? d : 0)); const f = F(k, d); return bridge(amount(percent(f), f), d, `%${step}`, "percent"); },
  ],
  compare: [
    // Unlike denominators.
    (r) => { const a = proper(r, [3, 4, 5, 6, 8]); let b = proper(r, [3, 4, 5, 6, 8]); if (b.d === a.d) b = { n: b.n, d: b.d === 8 ? 6 : b.d + 1 }; return compare(as(a), as({ n: Math.min(b.n, b.d - 1), d: b.d }), "unlike", false); },
    // A fraction (or mixed number) against a decimal.
    (r) => { const a = tidy(r); const b = r.next() < 0.3 ? a : tidy(r); const big = r.next() < 0.3; const x = big ? add(a, F(1, 1)) : a; const y = big ? add(b, F(1, 1)) : b; return r.next() < 0.5 ? compare(asMixed(x), amount(decimal(y), y), "acrossWays", false) : compare(amount(decimal(y), y), asMixed(x), "acrossWays", false); },
    // A percent against a fraction or a decimal.
    (r) => { const a = tidy(r); const b = r.next() < 0.3 ? a : tidy(r); const other = r.next() < 0.5 ? as(b) : amount(decimal(b), b); return r.next() < 0.5 ? compare(amount(percent(a), a), other, "acrossWays", false) : compare(other, amount(percent(a), a), "acrossWays", false); },
  ],
  portal: [
    (r) => {
      const f = improper(r, [2, 3, 4, 5, 6, 8], 3);
      const x = F(f.n, f.d);
      const w = Math.floor(x.n / x.d);
      const rest = x.n % x.d;
      return r.next() < 0.5
        ? portal("mixed", { x: frac(x) }, amount(frac(x), x), mixed(x), [`${rest} ${w}/${x.d}`, `${w} ${rest}/${x.n}`, `${w + 1} ${rest}/${x.d}`, `${w - 1 || w + 2} ${rest}/${x.d}`], "toMixed", `${frac(x)} = ${mixed(x)}`, r)
        : portal("improper", { x: mixed(x) }, amount(mixed(x), x), frac(x), [`${w + rest}/${x.d}`, `${w * rest + x.d}/${x.d}`, `${x.n + x.d}/${x.d}`, `${x.n - 1}/${x.d}`], "toImproper", `${mixed(x)} = ${frac(x)}`, r);
    },
    (r) => {
      const f = r.next() < 0.3 ? add(tidy(r), F(between(r, 1, 2), 1)) : tidy(r);
      const label = f.n > f.d ? mixed(f) : frac(f);
      const v = f.n / f.d;
      const wrong = [formatNumber(f.n / 10 + Math.floor(v)), `${Math.floor(v)},${f.n % f.d}${f.d}`, formatNumber(v * 10), formatNumber(Math.round((v + 0.1) * 100) / 100)];
      return portal("decimal", { x: label }, amount(label, f), decimal(f), wrong, "decimal", `${label} = ${decimal(f)}`, r);
    },
    (r) => {
      const f = tidy(r);
      const p = (f.n * 100) / f.d;
      if (r.next() < 0.5) {
        const from = r.next() < 0.5 ? frac(f) : decimal(f);
        return portal("percent", { x: from }, amount(from, f), `%${p}`, [`%${f.n}`, `%${f.d}`, `%${100 - p}`, `%${p / 10}`, `%${f.n}${f.d}`].filter((x) => x !== `%${p}`), "percent", `${from} = ${p}/100 = %${p}`, r);
      }
      return portal("fraction", { x: `%${p}` }, amount(`%${p}`, f), frac(f), slips(f).map(frac).concat([`${p}/10`]), "percent", `%${p} = ${p}/100 = ${frac(f)}`, r);
    },
  ],
};

// --- 6th grade: decimal places, a fraction as a division, the four operations. ---

const op6 = (r: Random, ops: readonly ("+" | "−" | "×" | "÷")[]) => {
  const o = one(r, ops);
  for (;;) {
    const a = proper(r, [2, 3, 4, 5, 6]);
    const b = proper(r, [2, 3, 4, 5, 6, 8]);
    const x = F(a.n, a.d);
    const y = F(b.n, b.d);
    const v = o === "+" ? add(x, y) : o === "−" ? sub(x, y) : o === "×" ? mul(x, y) : quo(x, y);
    if (v.n <= 0 || v.d > 24 || same(x, y) || ((o === "+" || o === "−") && x.d === y.d)) continue;
    return { e: `${frac(x)} ${o} ${frac(y)}`, x, y, o, v };
  }
};

const g6: Plan = {
  fill: [
    // 0,35 on twenty parts.
    (r) => { const f = P(one(r, [[3, 10], [7, 10], [7, 20], [9, 20], [13, 20], [3, 4], [2, 5], [3, 20]] as const)); return fill(amount(decimal(f), f), f.d, "decimalParts"); },
    // MAT.6.1.6: 3 ÷ 4 is 3/4.
    (r) => { const d = between(r, 2, 6); const n = between(r, 1, 2 * d - 1); const f = F(n, d); return fill(amount(`${n} ÷ ${d}`, f), d, "division"); },
    (r) => { const { e, v, x, y } = op6(r, ["+", "−"]); const parts = lcm(x.d, y.d); return v.n * (parts / v.d) <= 30 && parts <= 12 ? fill(amount(e, v), parts, "unlikeAdd") : fill(amount("1/2 + 1/3", F(5, 6)), 6, "unlikeAdd"); },
  ],
  bridge: [
    (r) => { const n = between(r, 11, 29); const f = F(n, 10); return bridge(amount(decimal(f), f), 10, "0,1", "decimalParts"); },
    (r) => { const d = between(r, 2, 5); const n = between(r, d + 1, 3 * d - 1); return bridge(amount(`${n} ÷ ${d}`, F(n, d)), d, `1/${d}`, "division"); },
    (r) => { const [a, b] = one(r, [[2, 3], [2, 4], [3, 4], [2, 6], [3, 6], [4, 8], [2, 5]] as const); const x = F(between(r, 1, a - 1), a); const y = F(between(r, 1, b - 1), b); const parts = lcm(a, b); const v = add(x, y); return bridge(amount(`${frac(x)} + ${frac(y)}`, v), parts, `1/${parts}`, "unlikeAdd"); },
  ],
  compare: [
    // Decimals with different places: 0,5 and 0,45.
    (r) => { const a = F(between(r, 1, 9), 10); let b = F(between(r, 11, 99), 100); if (same(a, b)) b = F(b.n + 1, 100); return r.next() < 0.5 ? compare(amount(decimal(a), a), amount(decimal(b), b), "places", false) : compare(amount(decimal(b), b), amount(decimal(a), a), "places", false); },
    (r) => { const a = P(one(r, [[3, 8], [5, 8], [1, 3], [2, 3], [5, 6], [1, 6]] as const)); const b = tidy(r); const right = one(r, [amount(decimal(b), b), amount(percent(b), b)]); return compare(as(a), right, "acrossWays", false); },
    (r) => { const p = op6(r, ["+", "−", "×"]); const q = proper(r, [2, 3, 4, 5, 6, 8]); const b = r.next() < 0.25 ? p.v : F(q.n, q.d); return compare(amount(p.e, p.v), amount(frac(b), b), "operations", false); },
  ],
  portal: [
    // MAT.6.1.5: 0,35 = 3/10 + 5/100.
    (r) => {
      const t = between(r, 1, 9);
      const h = between(r, 1, 9);
      const x = `0,${t}${h}`;
      return portal("places", { x }, amount(x, F(10 * t + h, 100)), `${t}/10 + ${h}/100`, [`${h}/10 + ${t}/100`, `${t}${h}/10`, `${t}/10 + ${h}/10`, `${t}/100 + ${h}/1000`], "decimalParts", `${x} = ${t}/10 + ${h}/100`, r);
    },
    // A division: ending or repeating.
    (r) => {
      const f = P(one(r, [[5, 8], [3, 8], [1, 3], [2, 3], [5, 6], [1, 6], [7, 4], [2, 9], [4, 9], [7, 20]] as const));
      const right = decimal(f);
      const v = f.n / f.d;
      const wrong = [`0,${f.n}${f.d}`, formatNumber(Math.round(v * 10) / 10), `${f.d},${f.n}`, ends(f) ? decimal(F(f.n + 1, f.d)) : formatNumber(Math.round(v * 100) / 100)];
      return portal("decimal", { x: frac(f) }, amount(frac(f), f), right, wrong, ends(f) ? "division" : "repeating", `${f.n} ÷ ${f.d} = ${right}`, r);
    },
    // The four operations.
    (r) => {
      const { e, x, y, o, v } = op6(r, ["+", "−", "×", "÷"]);
      const naive = o === "+" ? F(x.n + y.n, x.d + y.d) : o === "−" ? F(Math.abs(x.n - y.n) || 1, Math.abs(x.d - y.d) || x.d) : o === "×" ? F(x.n * y.d, x.d * y.n) : mul(x, y);
      const answer = mixed(v);
      return portal("calc", { e }, amount(e, v), answer, [mixed(naive), mixed(F(v.n + 1, v.d)), mixed(F(v.d, v.n)), frac(F(v.n, v.d * 2))], o === "+" || o === "−" ? "unlikeAdd" : o === "×" ? "multiply" : "divide", `${e} = ${answer}`, r);
    },
  ],
};

// --- 7th grade: rational numbers. ---

const neg = (f: Fraction) => F(-f.n, f.d);
const signedPair = (r: Random) => {
  const a = P(one(r, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [5, 6], [3, 8], [5, 8]] as const));
  let b = P(one(r, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [5, 6], [3, 8], [5, 8]] as const));
  if (same(a, b)) b = F(b.n, b.d + 1);
  return [a, b] as const;
};
const sop = (r: Random) => {
  for (;;) {
    const [a, b] = signedPair(r);
    const x = r.next() < 0.6 ? neg(a) : a;
    const y = r.next() < 0.6 ? neg(b) : b;
    if (x.n > 0 && y.n > 0) continue;
    const o = one(r, ["+", "−", "×", "÷"] as const);
    const v = o === "+" ? add(x, y) : o === "−" ? sub(x, y) : o === "×" ? mul(x, y) : quo(x, y);
    if (v.n === 0 || v.d > 30 || Math.abs(v.n) > 40) continue;
    const show = (f: Fraction, first: boolean) => (f.n < 0 && !first ? `(${frac(f)})` : frac(f));
    return { e: `${show(x, true)} ${o} ${show(y, false)}`, v, o };
  }
};
const repeating = [[1, 3], [2, 3], [1, 6], [5, 6], [1, 9], [4, 9], [7, 9], [4, 3], [5, 3], [7, 6]] as const;

const g7: Plan = {
  fill: [
    (r) => { const f = P(one(r, [[1, 3], [2, 3], [1, 6], [5, 6], [1, 9], [2, 9], [4, 9]] as const)); return fill(amount(decimal(f), f), f.d, "repeating"); },
    (r) => { const f = proper(r, [3, 4, 5, 6, 8]); return fill(amount(`|${frac(neg(F(f.n, f.d)))}|`, F(f.n, f.d)), f.d, "abs"); },
    (r) => { for (;;) { const { e, v } = sop(r); if (v.n > 0 && v.d >= 2 && v.d <= 12 && v.n <= 2 * v.d) return fill(amount(e, v), v.d, "signOps"); } },
  ],
  bridge: [
    (r) => { const f = F(between(r, 5, 11), 4); return bridge(amount(decimal(f), f), 4, "1/4", "decimal"); },
    (r) => { const d = one(r, [3, 6]); let n = between(r, d + 1, 3 * d - 1); if (n % d === 0) n += 1; const f = F(n, d); return bridge(amount(decimal(f), f), d, `1/${d}`, "repeating"); },
    (r) => { for (;;) { const { e, v } = sop(r); if (v.n > 0 && v.d >= 2 && v.d <= 8 && v.n <= 3 * v.d) return bridge(amount(e, v), v.d, `1/${v.d}`, "signOps"); } },
  ],
  compare: [
    (r) => { const [a, b] = signedPair(r); return compare(amount(frac(neg(a)), neg(a)), amount(frac(neg(b)), neg(b)), "negative", false); },
    (r) => { const [a, b] = signedPair(r); const x = neg(a); const y = r.next() < 0.3 ? neg(a) : neg(b); return compare(amount(frac(x), x), amount(decimal(y), y), "negative", false); },
    (r) => { const p = sop(r); const q = signedPair(r)[0]; const b = r.next() < 0.5 ? neg(q) : q; return compare(amount(p.e, p.v), amount(frac(b), b), "signOps", false); },
  ],
  portal: [
    (r) => {
      const f = P(one(r, [[3, 8], [5, 8], [7, 4], [9, 4], [3, 5], [7, 20], [9, 8]] as const));
      const x = r.next() < 0.6 ? neg(f) : f;
      const v = x.n / x.d;
      return portal("decimal", { x: frac(x) }, amount(frac(x), x), decimal(x), [decimal(neg(x)), formatNumber(Math.round(v * 10) / 10), `${x.n < 0 ? "−" : ""}0,${Math.abs(x.n)}${x.d}`, formatNumber(-v * 10)], "division", `${frac(x)} = ${decimal(x)}`, r);
    },
    (r) => {
      const f = P(one(r, repeating));
      return portal("fraction", { x: decimal(f) }, amount(decimal(f), f), mixed(f), [mixed(F(f.n, 10)), mixed(F(f.n + 1, f.d)), mixed(F(f.d, f.n)), `${Math.floor((f.n * 10) / f.d)}/10`], "repeatingBack", `${decimal(f)} = ${mixed(f)}`, r);
    },
    (r) => {
      const { e, v, o } = sop(r);
      return portal("calc", { e }, amount(e, v), mixed(v), [mixed(neg(v)), mixed(F(v.n + (v.n < 0 ? -1 : 1), v.d)), mixed(F(v.d, v.n)), mixed(F(v.n, v.d * 2))], o === "×" || o === "÷" ? "signOps" : "signAdd", `${e} = ${mixed(v)}`, r);
    },
  ],
};

// --- 8th grade: powers and roots of fractions, negative exponents, rational or irrational. ---

const squareish = [[1, 2], [2, 3], [3, 4], [1, 3], [2, 5], [3, 5], [1, 4]] as const;

const g8: Plan = {
  fill: [
    (r) => { const f = P(one(r, squareish)); const v = mul(f, f); return v.d <= 25 ? fill(amount(`(${frac(f)})²`, v), v.d, "power") : fill(amount("(1/2)²", F(1, 4)), 4, "power"); },
    (r) => { const [label, v] = one(r, [["2⁻²", F(1, 4)], ["2⁻³", F(1, 8)], ["3⁻¹", F(1, 3)], ["(3/2)⁻¹", F(2, 3)], ["(4/3)⁻¹", F(3, 4)], ["(5/2)⁻¹", F(2, 5)], ["(2/3)⁻¹ − 1", F(1, 2)]] as const); return fill(amount(label, v), v.d, "negPower"); },
    (r) => { const f = P(one(r, [[1, 2], [3, 4], [2, 3], [1, 3], [3, 5], [4, 5], [5, 6]] as const)); return fill(amount(`√(${f.n * f.n}/${f.d * f.d})`, f), f.d, "root"); },
  ],
  bridge: [
    (r) => { const f = P(one(r, [[3, 2], [4, 3], [5, 3]] as const)); const v = mul(f, f); return v.n <= 30 ? bridge(amount(`(${frac(f)})²`, v), v.d, `1/${v.d}`, "power") : bridge(amount("(3/2)²", F(9, 4)), 4, "1/4", "power"); },
    (r) => { const [label, v, d] = one(r, [["2⁻¹ + 2⁻²", F(3, 4), 4], ["2⁻¹ + 2⁻³", F(5, 8), 8], ["3⁻¹ + 3⁻¹", F(2, 3), 3], ["2⁻² + 2⁻²", F(1, 2), 4], ["1 + 2⁻²", F(5, 4), 4]] as const); return bridge(amount(label, v), d, `1/${d}`, "negPower"); },
    (r) => { const f = P(one(r, [[5, 2], [3, 2], [7, 4], [5, 4], [4, 3], [7, 3]] as const)); return bridge(amount(`√(${f.n * f.n}/${f.d * f.d})`, f), f.d, `1/${f.d}`, "root"); },
  ],
  compare: [
    // A fraction under 1 gets smaller when squared.
    (r) => { const f = P(one(r, squareish)); const sq = mul(f, f); return r.next() < 0.5 ? compare(amount(`(${frac(f)})²`, sq), amount(frac(f), f), "power", false) : compare(amount(frac(f), f), amount(`(${frac(f)})²`, sq), "power", false); },
    (r) => { const [a, b] = r.shuffle([["2⁻³", F(1, 8)], ["3⁻²", F(1, 9)], ["2⁻²", F(1, 4)], ["4⁻¹", F(1, 4)], ["5⁻¹", F(1, 5)], ["(1/2)²", F(1, 4)]] as const).slice(0, 2); return compare(amount(a[0], a[1]), amount(b[0], b[1]), "negPower", false); },
    (r) => { const [a, b] = one(r, [[["√(1/4)", F(1, 2)], ["1/4", F(1, 4)]], [["√0,49", F(7, 10)], ["0,5", F(1, 2)]], [["√(9/25)", F(3, 5)], ["0,6", F(3, 5)]], [["√0,81", F(9, 10)], ["0,81", F(81, 100)]], [["√(4/9)", F(2, 3)], ["0,7", F(7, 10)]]] as const); return r.next() < 0.5 ? compare(amount(a[0], a[1]), amount(b[0], b[1]), "root", false) : compare(amount(b[0], b[1]), amount(a[0], a[1]), "root", false); },
  ],
  portal: [
    // Repeating decimals back to fractions, the period two digits long.
    (r) => {
      const f = P(one(r, [[5, 11], [3, 11], [1, 11], [7, 11], [4, 33], [1, 6], [7, 30], [5, 12]] as const));
      return portal("fraction", { x: decimal(f) }, amount(decimal(f), f), frac(f), [frac(F(Math.floor((f.n * 100) / f.d), 100)), frac(F(f.n + 1, f.d)), frac(F(f.d, f.n * 10)), frac(F(f.n, f.d + 1))], "repeatingBack", `${decimal(f)} = ${frac(f)}`, r);
    },
    // MAT.8.1.3
    (r) => {
      const [right, wrong] = one(r, [
        ["√(4/9)", ["√2", "√(1/2)", "π"]],
        ["0,777…", ["√3", "√(2/9)", "π"]],
        ["√0,25", ["√5", "√(3/4)", "π/2"]],
        ["−√16", ["√8", "√(1/3)", "2π"]],
      ] as const);
      return portal("rational", {}, amount(right, F(1, 1)), right, wrong, "rational", `${right} ✓`, r);
    },
    (r) => {
      const f = P(one(r, [[2, 3], [3, 4], [1, 2], [2, 5], [3, 2]] as const));
      const k = one(r, [1, 2]);
      const v = F(f.d ** k, f.n ** k);
      const label = `(${frac(f)})${sup(-k)}`;
      return portal("value", { x: label }, amount(label, v), frac(v), [frac(F(-(f.n ** k), f.d ** k)), frac(F(f.n ** k, f.d ** k)), frac(F(f.d * k, f.n * k)), `−${frac(v)}`], "negPower", `${label} = ${frac(v)}`, r);
    },
  ],
};

const PLAN: Record<number, Plan> = { 2: g2, 3: g3, 4: g4, 5: g5, 6: g6, 7: g7, 8: g8 };

/** A task for a grade, kind and difficulty. 1st grade plays 2nd grade's (fractions start there). */
export function task(grade: number, mode: Mode, difficulty: number, r: Random): Task {
  const g = Math.min(8, Math.max(2, Math.round(grade)));
  return PLAN[g][mode][Math.min(2, Math.max(0, difficulty))](r);
}

/** Whether a task keeps its own rules: four different choices, a fill or a bridge that fits on screen. */
export function sound(t: Task): boolean {
  if (t.mode === "fill" || t.mode === "bridge") return Number.isInteger(t.need) && t.need > 0 && t.need <= t.wholes * t.parts && t.wholes * t.parts <= 30 && t.parts >= 2;
  if (t.mode === "compare") return !!t.rival && t.target.label !== t.rival.label;
  return t.choices.length === 4 && new Set(t.choices).size === 4 && t.choices.includes(t.answer);
}

/** What the child sees of a task, to keep a round's five apart. */
export const seen = (t: Task) => `${t.ask}|${t.target.label}|${t.rival?.label ?? ""}|${t.parts}|${JSON.stringify(t.vars)}`;

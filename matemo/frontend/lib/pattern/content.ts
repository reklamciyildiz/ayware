import { formatNumber } from "../operations/curriculum";
import type { Random } from "../random";

/**
 * Örüntü Ormanı's patterns by grade and level, after the MEB programme (Türkiye Yüzyılı Maarif Modeli, 2024):
 *
 * - 1st (MAT.1.1.5–6): repeating colour and shape patterns; counting on by 1, 5 and 10 to 100 and back by 1 and 2
 *   from 20; growing figures; the first three steps given, never past the sixth.
 * - 2nd (MAT.2.1.4–5): by 2 within 20, 3 within 30, 4 within 40, 5 within 100, on and back; figures that become numbers.
 * - 3rd (MAT.3.1.4–7): by 6–9 within 60–90, by 10 and 100 within 1000; odd and even; growing and shrinking figures.
 * - 4th (MAT.4.1.4–5, 4.3.5): by 100 and 1000; rising and falling together; what changes and what stays (colour and
 *   shape on cycles of their own); a turn as an amount of angle.
 * - 5th (MAT.5.2.3): a rule from the step number, one operation (2 × n) then two (2 × n + 1); a far step (the 50th);
 *   "3 × 50" is the assumption that fails for 4, 7, 10, 13.
 * - 6th (MAT.6.2.2, 6.1.4): the rule as an algebraic expression (3n + 1) used for a far term; polygons' angle sums;
 *   two cycles meeting again at their least common multiple.
 * - 7th (MAT.7.1, 7.2.1–2): integers and decimals in patterns; equal expressions (2(n + 1) + n = 3n + 2); which step
 *   gives a value (a first-degree equation).
 * - 8th (MAT.8.1.1–2, 8.2.2): powers (27, 9, 3, 1, 1/3 …), square and cube numbers, linear functions y = ax + b.
 *
 * Each world keeps its look, a grade gives it its content: colours are repeating units (far stones and counts from
 * 5th), shapes are figures that become numbers, numbers are rhythmic counting and then term rules, motion is turning
 * arrows (degrees from 4th, cycles meeting from 6th), rules are the hidden kinds of rule of the grade.
 */

export type Kind = "color" | "shape" | "number" | "direction" | "size" | "dual" | "dots" | "arrow";

export interface Tile {
  kind: Kind;
  value: number;
  /** A dual tile's shape (its value is the colour); a dots tile's columns; an arrow's size (3: none). */
  accent: number;
  /** What a number tile shows when it is not its plain value (1/3, −4, 12.500, 180°). */
  label?: string;
}

/** A text the page writes: a locale key under `pattern.` and its values; a value may be a text of its own. */
export interface Text {
  key: string;
  vars?: Record<string, string | number | Text>;
}

/** What the rule task asks instead of naming the rule: a far term, a far stone, a count, a meeting. */
export interface Far {
  ask: Text;
  right: Text | Tile;
  wrong: (Text | Tile)[];
  explain: Text[];
}

export interface Recipe {
  /** The term at a place, from 0. */
  at: (i: number) => Tile;
  /** Terms in the row (place and spot show one more). */
  shown: number;
  /** Terms before a missing or broken one, enough to see the rule. */
  lead: number;
  rule: Text;
  /** Believable wrong rules, none saying the same as `rule`. */
  wrong: Text[];
  /** Believable wrong stones for a place, the likeliest first. */
  near: (i: number) => Tile[];
  /** The hint. */
  way: Text;
  /** After a right answer, after the rule. */
  explain: Text[];
  far: Far | null;
}

// --- Small things. ---

const T = (key: string, vars?: Text["vars"]): Text => (vars ? { key, vars } : { key });
const between = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);
const one = <X>(r: Random, xs: readonly X[]): X => xs[r.int(0, xs.length)];
const fix = (x: number) => Math.round(x * 1e9) / 1e9;
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a: number, b: number) => (a * b) / gcd(a, b);
const mod = (a: number, m: number) => ((a % m) + m) % m;
/** A step as it is said: +3, −5, ×2. */
const sgn = (n: number) => (n >= 0 ? `+${formatNumber(n)}` : formatNumber(n));
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
const sup = (n: number) => [...String(n)].map((c) => SUP[c]).join("");

export const textId = (text: Text): string => `${text.key}:${JSON.stringify(text.vars ?? {})}`;
export const sameTile = (a: Tile, b: Tile) => a.kind === b.kind && a.value === b.value && a.accent === b.accent && (a.label ?? "") === (b.label ?? "");

export function num(value: number, label?: string): Tile {
  const v = fix(value);
  const text = label ?? formatNumber(v);
  return text === String(v) ? { kind: "number", value: v, accent: 0 } : { kind: "number", value: v, accent: 0, label: text };
}
const valueText = (v: number | string) => T("rule.value", { n: typeof v === "number" ? formatNumber(v) : v });
const tile = (kind: Kind, value: number, accent = 0): Tile => ({ kind, value, accent });
const dots = (value: number, cols: number): Tile => tile("dots", value, cols);
/** An arrow: its direction in eighths of a turn from up, clockwise; its size 0-2, 3 for none. */
const arrow = (dir: number, size = 3): Tile => tile("arrow", mod(dir, 8), size);

/** "3n + 1", "−2n + 10", "n − 4", "5n". */
export function formula(k: number, c: number, x = "n"): string {
  const head = k === 1 ? x : k === -1 ? `−${x}` : `${formatNumber(k)}${x}`;
  return c === 0 ? head : `${head} ${c > 0 ? "+" : "−"} ${formatNumber(Math.abs(c))}`;
}

/** A tile the grade can read: numbers in its range, no negatives or fractions before 7th, a figure that fits a stone. */
export function fits(g: number, t: Tile): boolean {
  if (t.kind === "dots") return t.value >= 1 && t.value <= 64 && t.accent >= 1 && Math.max(t.accent, Math.ceil(t.value / t.accent)) <= 8;
  if (t.kind !== "number") return true;
  const v = t.value;
  if (g <= 6 && (v < 0 || !Number.isInteger(v))) return false;
  if (g === 7 && t.label?.includes("/")) return false;
  return v <= (g <= 2 ? 100 : g === 3 ? 1000 : g === 4 ? 999_999 : 10_000_000) && v >= -1_000_000;
}

/** Distinct tiles, in order, none equal to `not`. */
function distinctTiles(tiles: readonly Tile[], not: readonly Tile[] = []): Tile[] {
  const out: Tile[] = [];
  for (const t of tiles) if (!out.some((o) => sameTile(o, t)) && !not.some((o) => sameTile(o, t))) out.push(t);
  return out;
}
function distinctTexts(texts: readonly Text[], not: Text): Text[] {
  const seen = new Set([textId(not)]);
  return texts.filter((t) => !seen.has(textId(t)) && seen.add(textId(t)));
}

/** How many terms a grade sees first (MEB: the first three steps in 1st–2nd, four in 5th). */
const base = (g: number) => (g <= 2 ? 3 : g <= 5 ? 4 : 5);

// --- Number rules. ---

/** Steps believably wrong for `s`: the other way, double, one off (ten or a hundred off for round steps). */
function stepWrongs(s: number): Text[] {
  const a = Math.abs(s);
  const d = !Number.isInteger(s) ? 0.25 : a >= 1000 && a % 1000 === 0 ? 1000 : a >= 100 && a % 100 === 0 ? 100 : a >= 10 && a % 10 === 0 ? 10 : 1;
  const list = [-s, s + Math.sign(s) * d, 2 * s, s - Math.sign(s) * d, s + Math.sign(s) * 2 * d].map(fix).filter((x) => x !== 0);
  return distinctTexts(list.map((x) => T("rule.step", { n: sgn(x) })), T("rule.step", { n: sgn(s) }));
}

/** The rule of k·n + c in the grade's words: a step number's multiple in 5th, an expression from 6th. */
function linearText(g: number, k: number, c: number, x = "n"): Text {
  if (x === "x") return T("rule.function", { f: formula(k, c, "x") });
  if (g >= 6 || k < 0) return T("rule.formula", { f: formula(k, c) });
  return c === 0 ? T("rule.kat", { k }) : c > 0 ? T("rule.katFazla", { k, c }) : T("rule.katEksik", { k, c: -c });
}

/** Rules a child takes for k·n + c: the first term right but not the step, the step taken for the start, signs. */
function linearWrongs(g: number, k: number, c: number, x = "n"): Text[] {
  const pairs: [number, number][] = [
    [k + 1, c - 1],
    [k, c + k],
    [c === 0 ? k + 1 : k, c === 0 ? 0 : -c],
    [1, k + c - 1],
    [k - 1, c + 1],
    [k + 2, c - 2],
    [k, c + 1],
  ];
  const right = linearText(g, k, c, x);
  return distinctTexts(
    pairs.filter(([a, b]) => a !== 0 && !(a === k && b === c) && (g >= 6 || x === "x" || a > 1)).map(([a, b]) => linearText(g, a, b, x)),
    right,
  );
}

/** A far term of k·n + c: the step's multiple alone (MEB: "3 × 50" for 4, 7, 10, 13), one step off, the start times n. */
function farTerm(g: number, k: number, c: number, nth: number, x = "n"): Far {
  const term = k * nth + c;
  const wrong = [k * nth, k * (nth - 1) + c, k * (nth + 1) + c, ...(k > 0 ? [(k + c) * nth] : []), term + 1, term - 1]
    .map(fix)
    .filter((v, i, all) => v !== term && all.indexOf(v) === i && fits(g, num(v)));
  const f = x === "x" ? formula(k, c, "x") : formula(k, c);
  return {
    ask: x === "x" ? T("ask.funcAt", { x: nth }) : T("ask.ruleTerm", { nth }),
    right: valueText(term),
    wrong: wrong.slice(0, 3).map(valueText),
    explain:
      g <= 5
        ? [T("explain.term", { first: formatNumber(k + c), step: formatNumber(k), nth, before: nth - 1, term: formatNumber(term) })]
        : [T(x === "x" ? "explain.funcTerm" : "explain.formulaTerm", { f, nth, term: formatNumber(term) })],
  };
}

/** Which step gives `value` in k·n + c (a first-degree equation). */
function whichStep(k: number, c: number, n: number, dotsAsk = false): Far {
  const v = k * n + c;
  const wrong = [n + 1, n - 1, Math.round(v / k), n + 2, n - 2].filter((x, i, all) => x > 0 && x !== n && all.indexOf(x) === i);
  return {
    ask: T(dotsAsk ? "ask.whichDots" : "ask.which", { v: formatNumber(v) }),
    right: valueText(n),
    wrong: wrong.slice(0, 3).map(valueText),
    explain: [T("explain.which", { f: formula(k, c), v: formatNumber(v), n })],
  };
}

/** Number stones believably wrong at a place: a step off either way, one off, ten off. */
function nearNumbers(g: number, v: number, s: number, extra: number[] = []): Tile[] {
  const d = Number.isInteger(v) ? 1 : 0.5;
  return distinctTiles(
    [v + s, v - s, v + d, v - d, v + 2 * s, v + 10, v - 10, v + 2 * d, ...extra].map((x) => num(x)).filter((t) => fits(g, t)),
    [num(v)],
  );
}

interface ArithOpts {
  /** "step": the step is named ("+3"); "linear": the rule from the step number (kat, then an expression). */
  name: "step" | "linear";
  far?: "term" | "which" | null;
  nth?: number;
  way: Text;
  shown?: number;
  /** A label for each value (degrees). */
  label?: (v: number) => string;
  /** For "which": the step whose value is asked. */
  whichAt?: number;
}

/** a, a + s, a + 2s, …: counting on and back, then term rules. */
function arith(g: number, a: number, s: number, o: ArithOpts): Recipe {
  const k = s;
  const c = fix(a - s);
  const at = (i: number) => num(fix(a + s * i), o.label?.(fix(a + s * i)));
  const far = o.far === "term" ? farTerm(g, k, c, o.nth!) : o.far === "which" ? whichStep(k, c, o.whichAt!) : null;
  return {
    at,
    shown: o.shown ?? base(g),
    lead: 2,
    rule: o.name === "linear" ? linearText(g, k, c) : T("rule.step", { n: sgn(s) }),
    wrong: o.name === "linear" ? linearWrongs(g, k, c) : stepWrongs(s),
    near: (i) => (o.label ? nearNumbers(g, fix(a + s * i), s).map((t) => num(t.value, o.label!(t.value))) : nearNumbers(g, fix(a + s * i), s)),
    way: o.way,
    explain: [T(s > 0 ? "explain.up" : "explain.down", { n: formatNumber(Math.abs(s)) })],
    far,
  };
}

/** Steps in a cycle: +5, −2, +5, −2 … (MEB 4th: rising and falling together). */
function stepCycle(g: number, a: number, steps: number[], way: Text): Recipe {
  const total = steps.reduce((x, y) => x + y, 0);
  const at = (i: number) => {
    let v = a + Math.floor(i / steps.length) * total;
    for (let j = 0; j < i % steps.length; j++) v += steps[j];
    return num(v);
  };
  const [p, q, w] = steps;
  const rule = steps.length === 2 ? T("rule.alternate", { a: sgn(p), b: sgn(q) }) : T("rule.cycle3", { a: sgn(p), b: sgn(q), c: sgn(w) });
  const wrong =
    steps.length === 2
      ? [T("rule.step", { n: sgn(p + q) }), T("rule.alternate", { a: sgn(p), b: sgn(-q) }), T("rule.alternate", { a: sgn(p + 1), b: sgn(q) }), T("rule.step", { n: sgn(p) })]
      : [T("rule.alternate", { a: sgn(p), b: sgn(w) }), T("rule.cycle3", { a: sgn(p), b: sgn(-q), c: sgn(w) }), T("rule.step", { n: sgn(total) }), T("rule.cycle3", { a: sgn(p), b: sgn(q), c: sgn(-w) })];
  return {
    at,
    shown: Math.max(base(g), steps.length * 2 + 2),
    lead: steps.length + 1,
    rule,
    wrong: distinctTexts(wrong, rule),
    near: (i) => nearNumbers(g, at(i).value, steps[mod(i - 1, steps.length)], [at(i - 1).value]).filter((t) => !sameTile(t, at(i))),
    way: way,
    explain: [T("explain.cycleSteps")],
    far: null,
  };
}

/** Every number twice, then a step: 1, 1, 2, 2, 3, 3. */
function twice(g: number, a: number, s: number): Recipe {
  const at = (i: number) => num(a + s * Math.floor(i / 2));
  const rule = T("rule.twice", { n: sgn(s) });
  return {
    at,
    shown: Math.max(base(g), 5),
    lead: 3,
    rule,
    wrong: distinctTexts([T("rule.step", { n: sgn(s) }), T("rule.twice", { n: sgn(s + 1) }), T("rule.unit", { n: 2 }), T("rule.twice", { n: sgn(-s) })], rule),
    near: (i) => nearNumbers(g, at(i).value, s),
    way: T("way.twice"),
    explain: [T("explain.twice")],
    far: null,
  };
}

/** Two patterns taking turns: the 1st, 3rd, 5th … numbers on one rule, the 2nd, 4th … on another. */
function interleave(g: number, a1: number, s1: number, a2: number, s2: number): Recipe {
  const at = (i: number) => num(i % 2 === 0 ? a1 + s1 * (i / 2) : a2 + s2 * ((i - 1) / 2));
  const rule = T("rule.interleave", { a: sgn(s1), b: sgn(s2) });
  return {
    at,
    shown: 6,
    lead: 4,
    rule,
    wrong: distinctTexts(
      [T("rule.interleave", { a: sgn(s2), b: sgn(s1) }), T("rule.step", { n: sgn(s1) }), T("rule.interleave", { a: sgn(s1), b: sgn(s1) }), T("rule.interleave", { a: sgn(s1), b: sgn(-s2) })],
      rule,
    ),
    near: (i) => nearNumbers(g, at(i).value, i % 2 === 0 ? s1 : s2, [at(i - 1).value + (i % 2 === 0 ? s2 : s1)]).filter((t) => !sameTile(t, at(i))),
    way: T("way.interleave"),
    explain: [T("explain.interleave")],
    far: null,
  };
}

/** Odd or even numbers going up or down by two. */
function oddEven(g: number, a: number, s: 2 | -2): Recipe {
  const odd = a % 2 === 1;
  const key = `rule.${odd ? "odd" : "even"}${s > 0 ? "Up" : "Down"}`;
  const rule = T(key);
  return {
    at: (i) => num(a + s * i),
    shown: base(g) + 1,
    lead: 2,
    rule,
    wrong: distinctTexts([T(`rule.${odd ? "even" : "odd"}${s > 0 ? "Up" : "Down"}`), T(`rule.${odd ? "odd" : "even"}${s > 0 ? "Down" : "Up"}`), T("rule.step", { n: sgn(s / 2) }), T(`rule.${odd ? "even" : "odd"}${s > 0 ? "Down" : "Up"}`)], rule),
    // One off breaks the odd-even: the slip this rule is about.
    near: (i) => nearNumbers(g, a + s * i, s),
    way: T("way.oddEven"),
    explain: [T(odd ? "explain.odd" : "explain.even")],
    far: null,
  };
}

/** a, a·q, a·q², … or down past 1 into fractions (8th: 27, 9, 3, 1, 1/3). */
function powers(g: number, q: number, down: boolean, top: number, nth?: number): Recipe {
  // Up: q^(i + top); down: q^(top − i).
  const e = (i: number) => (down ? top - i : top + i);
  const at = (i: number) => {
    const x = e(i);
    if (x >= 0) return num(q ** x);
    return q === 10 ? num(10 ** x) : num(1 / q ** -x, `1/${q ** -x}`);
  };
  const rule = T("rule.step", { n: `${down ? "÷" : "×"}${q}` });
  const wrong = distinctTexts(
    [T("rule.step", { n: `${down ? "×" : "÷"}${q}` }), T("rule.step", { n: sgn(down ? -q : q) }), T("rule.step", { n: `${down ? "÷" : "×"}${q + 1}` }), T("rule.step", { n: sgn(down ? -(q * q - q) : q * q - q) })],
    rule,
  );
  let far: Far | null = null;
  if (nth && !down) {
    const term = q ** e(nth - 1);
    const wrongs = [q * (nth - 1 + top), q ** e(nth), q ** e(nth - 2), term + q].filter((v, i, all) => v !== term && all.indexOf(v) === i);
    far = {
      ask: T("ask.ruleTerm", { nth }),
      right: valueText(term),
      wrong: wrongs.slice(0, 3).map(valueText),
      explain: [T("explain.powerTerm", { nth, e: `${q}${sup(e(nth - 1))}`, term: formatNumber(term) })],
    };
  }
  return {
    at,
    shown: base(g),
    lead: 2,
    rule,
    wrong,
    near: (i) => {
      const v = at(i);
      const cands: Tile[] = [at(i + 1), at(i - 1), at(i + 2)];
      // Below 1 the slips are a sign and zero, not a sum: −1/3, 0.
      if (v.value >= 1) cands.push(num(v.value + q), num(v.value * 2));
      else cands.push(num(-v.value, `−${v.label ?? formatNumber(v.value)}`), num(0));
      return distinctTiles(cands.filter((t) => fits(g, t)), [v]);
    },
    way: T(down ? "way.powerDown" : "way.power"),
    explain: [T(down ? "explain.powerDown" : "explain.powerUp", { q })],
    far,
  };
}

/** n², n³, (n + 1)², n² + c, as numbers. */
function polynomial(g: number, f: (n: number) => number, text: string, wrongs: string[], nth: number | null, way: string): Recipe {
  const at = (i: number) => num(f(i + 1));
  const rule = T("rule.formula", { f: text });
  return {
    at,
    shown: base(g),
    lead: 3,
    rule,
    wrong: distinctTexts(wrongs.map((w) => T("rule.formula", { f: w })), rule),
    near: (i) => nearNumbers(g, f(i + 1), f(i + 2) - f(i + 1), [f(i + 2), f(i)]),
    way: T(way),
    explain: [T("explain.formulaGrow", { f: text })],
    far: nth
      ? {
          ask: T("ask.ruleTerm", { nth }),
          right: valueText(f(nth)),
          wrong: [f(nth - 1), f(nth + 1), f(nth) + nth, 2 * nth]
            .filter((v, i, all) => v !== f(nth) && v > 0 && all.indexOf(v) === i)
            .slice(0, 3)
            .map(valueText),
          explain: [T("explain.formulaTerm", { f: text, nth, term: formatNumber(f(nth)) })],
        }
      : null,
  };
}

// --- Figures that become numbers. ---

/** a, a + s, … dots, each step one row of `cols` more (or less). */
function figure(g: number, a: number, s: number, cols: number, o: { name: "step" | "linear"; far?: "term" | "which" | null; nth?: number; whichAt?: number; way: Text }): Recipe {
  const k = s;
  const c = a - s;
  const at = (i: number) => dots(a + s * i, cols);
  return {
    at,
    shown: 4,
    lead: 2,
    rule: o.name === "linear" ? linearText(g, k, c) : T("rule.step", { n: sgn(s) }),
    wrong: o.name === "linear" ? linearWrongs(g, k, c) : stepWrongs(s),
    near: (i) => {
      const v = a + s * i;
      return distinctTiles([v + s, v - s, v + 1, v - 1, v + 2, v + 2 * s].map((x) => dots(x, cols)).filter((t) => fits(g, t)), [at(i)]);
    },
    way: o.way,
    explain: [T(s > 0 ? "explain.dotsUp" : "explain.dotsDown", { n: Math.abs(s) })],
    far:
      o.far === "term"
        ? { ...farTerm(g, k, c, o.nth!), ask: T("ask.farDots", { nth: o.nth! }) }
        : o.far === "which"
          ? whichStep(k, c, o.whichAt!, true)
          : null,
  };
}

/** Figures by a formula of the step: squares n², (n + 1)², rectangles n(n + 1), n² + 1. */
function figures(g: number, f: (n: number) => number, cols: (n: number) => number, text: string, wrongs: string[], far: "term" | "which" | null, nth: number): Recipe {
  const at = (i: number) => dots(f(i + 1), cols(i + 1));
  const rule = T("rule.formula", { f: text });
  return {
    at,
    shown: 4,
    lead: 3,
    rule,
    wrong: distinctTexts(wrongs.map((w) => T("rule.formula", { f: w })), rule),
    near: (i) => {
      const n = i + 1;
      return distinctTiles(
        [dots(f(n + 1), cols(n + 1)), dots(f(n - 1), cols(n - 1)), dots(f(n) + 1, cols(n)), dots(f(n) - 1, cols(n)), dots(f(n) + cols(n), cols(n)), dots(f(n) - cols(n), cols(n))].filter((t) => fits(g, t)),
        [at(i)],
      );
    },
    way: T("way.square"),
    explain: [T("explain.formulaGrow", { f: text })],
    far:
      far === "term"
        ? {
            ask: T("ask.farDots", { nth }),
            right: valueText(f(nth)),
            wrong: [f(nth - 1), f(nth + 1), 2 * nth + f(1), f(nth) + nth].filter((v, i, all) => v !== f(nth) && v > 0 && all.indexOf(v) === i).slice(0, 3).map(valueText),
            explain: [T("explain.formulaTerm", { f: text, nth, term: formatNumber(f(nth)) })],
          }
        : far === "which"
          ? {
              ask: T("ask.whichDots", { v: formatNumber(f(nth)) }),
              right: valueText(nth),
              wrong: [nth - 1, nth + 1, nth + 2].map(valueText),
              explain: [T("explain.whichFormula", { f: text, v: formatNumber(f(nth)), n: nth })],
            }
          : null,
  };
}

// --- Repeating units: colours, shapes, numbers, arrows. ---

const COLORS = [0, 1, 2, 3, 4, 5];

/** A unit spelled with letters ("AAB"), its letters given stones. */
function spell(pattern: string, stones: readonly Tile[]): Tile[] {
  const letters = [...new Set(pattern)];
  return [...pattern].map((ch) => stones[letters.indexOf(ch)]);
}

interface CycleOpts {
  rule: Text;
  wrong: Text[];
  way: Text;
  /** Stones of the same kind that are not in the unit, for wrong choices. */
  others: Tile[];
  far?: { kind: "tile" | "count"; nth: number } | null;
}

/** A unit again and again. */
function cycle(g: number, unit: Tile[], o: CycleOpts): Recipe {
  const L = unit.length;
  const at = (i: number) => unit[mod(i, L)];
  const members = distinctTiles(unit);
  let far: Far | null = null;
  if (o.far?.kind === "tile") {
    const nth = o.far.nth;
    const q = Math.floor((nth - 1) / L);
    const rest = nth - q * L;
    const right = at(nth - 1);
    far = {
      ask: T("ask.farTile", { nth }),
      right,
      wrong: distinctTiles([...members, ...o.others], [right]).slice(0, 3),
      explain: [T("explain.farCycle", { nth, n: L, q, r: rest })],
    };
  } else if (o.far?.kind === "count") {
    const nth = o.far.nth;
    const counted = members.find((m) => unit.filter((u) => sameTile(u, m)).length >= 2) ?? members[0];
    const each = unit.filter((u) => sameTile(u, counted)).length;
    const q = Math.floor(nth / L);
    const rest = nth - q * L;
    const extra = unit.slice(0, rest).filter((u) => sameTile(u, counted)).length;
    const total = q * each + extra;
    const wrong = [q * each, q * each + each, total + 1, total - 1, Math.round(nth / L)].filter((v, i, all) => v !== total && v >= 0 && all.indexOf(v) === i);
    far = {
      ask: T("ask.count", { n: nth, name: T(`colorName.${counted.value % 6}`) }),
      right: valueText(total),
      wrong: wrong.slice(0, 3).map(valueText),
      explain: [T("explain.count", { n: nth, L, q, r: rest, each, qe: q * each, extra, total })],
    };
  }
  return {
    at,
    shown: Math.min(9, Math.max(base(g), 2 * L)),
    lead: L,
    rule: o.rule,
    wrong: distinctTexts(o.wrong, o.rule),
    near: (i) => distinctTiles([...members, ...o.others], [at(i)]),
    way: o.way,
    explain: [T("explain.cycle")],
    far,
  };
}

/** The wrong rules for a unit of `L`: a stone more or less, no repeat. */
const unitWrongs = (L: number): Text[] => [T("rule.unit", { n: L - 1 }), T("rule.unit", { n: L + 1 }), T("rule.noRepeat"), T("rule.unit", { n: L + 2 })].filter((t) => (t.vars?.n ?? 2) !== 1);

function colorUnit(g: number, r: Random, pattern: string, far: CycleOpts["far"] = null): Recipe {
  const picked = r.shuffle(COLORS);
  const k = new Set(pattern).size;
  const unit = spell(pattern, picked.slice(0, k).map((v) => tile("color", v)));
  const plain = k === pattern.length;
  return cycle(g, unit, {
    rule: plain ? T("rule.colors", { n: k }) : T("rule.unit", { n: pattern.length }),
    wrong: plain ? [T("rule.colors", { n: k + 1 }), T("rule.same.color"), T("rule.random.color"), ...(k > 2 ? [T("rule.colors", { n: k - 1 })] : [])] : unitWrongs(pattern.length),
    way: T("way.unit"),
    others: picked.slice(k).map((v) => tile("color", v)),
    far,
  });
}

function shapeUnit(g: number, r: Random, pattern: string): Recipe {
  const picked = r.shuffle(COLORS);
  const k = new Set(pattern).size;
  const unit = spell(pattern, picked.slice(0, k).map((v) => tile("shape", v)));
  const plain = k === pattern.length;
  return cycle(g, unit, {
    rule: plain ? T("rule.shapes", { n: k }) : T("rule.unit", { n: pattern.length }),
    wrong: plain ? [T("rule.shapes", { n: k + 1 }), T("rule.same.shape"), T("rule.random.shape")] : unitWrongs(pattern.length),
    way: T("way.unit"),
    others: picked.slice(k).map((v) => tile("shape", v)),
  });
}

function numberUnit(g: number, r: Random, pattern: string, pool: number[]): Recipe {
  const picked = r.shuffle(pool);
  const k = new Set(pattern).size;
  const unit = spell(pattern, picked.slice(0, k).map((v) => num(v)));
  return cycle(g, unit, {
    rule: T("rule.unit", { n: pattern.length }),
    wrong: [...unitWrongs(pattern.length), T("rule.step", { n: sgn(unit[1].value - unit[0].value) })],
    way: T("way.unit"),
    others: picked.slice(k, k + 3).map((v) => num(v)),
  });
}

/** Colour and shape changing together: one unit of pairs. */
function pairs(g: number, r: Random, L: number, far: CycleOpts["far"] = null): Recipe {
  const colors = r.shuffle(COLORS);
  const shapes = r.shuffle(COLORS);
  const unit = Array.from({ length: L }, (_, i) => tile("dual", colors[i], shapes[i]));
  return cycle(g, unit, {
    rule: T("rule.pairs", { n: L }),
    wrong: [T("rule.onlyColorRepeats"), T("rule.onlyShapeRepeats"), T("rule.pairs", { n: L + 1 }), T("rule.noRepeat")],
    way: T("way.pairs"),
    others: [tile("dual", colors[0], shapes[1]), tile("dual", colors[1], shapes[0]), tile("dual", colors[L], shapes[L]), tile("dual", colors[L], shapes[0])],
    far,
  });
}

/** Colour on a cycle of `a`, shape on a cycle of `b` (MEB 4th: what changes together and what does not). */
function twoCycles(g: number, r: Random, [a, b]: readonly [number, number], far: "tile" | "again" | null, nth = 0): Recipe {
  const colors = r.shuffle(COLORS).slice(0, a);
  const shapes = r.shuffle(COLORS).slice(0, b);
  const at = (i: number) => tile("dual", colors[mod(i, a)], shapes[mod(i, b)]);
  const rule = T("rule.twoCycles", { a, b });
  const near = (i: number) => {
    const t = at(i);
    const c2 = colors[mod(i + 1, a)];
    const s2 = shapes[mod(i + 1, b)];
    return distinctTiles([tile("dual", c2, t.accent), tile("dual", t.value, s2), tile("dual", c2, s2), tile("dual", colors[mod(i - 1, a)], t.accent)], [t]);
  };
  let f: Far | null = null;
  if (far === "tile") {
    f = {
      ask: T("ask.farTile", { nth }),
      right: at(nth - 1),
      wrong: near(nth - 1).slice(0, 3),
      explain: [T("explain.farTwo", { nth, a, pa: mod(nth - 1, a) + 1, b, pb: mod(nth - 1, b) + 1 })],
    };
  } else if (far === "again") f = again(a, b, "explain.againColors");
  return {
    at,
    shown: 8,
    lead: Math.max(a, b),
    rule,
    wrong: distinctTexts([T("rule.twoCycles", { a: b, b: a }), T("rule.pairs", { n: Math.max(a, b) }), T("rule.twoCycles", { a, b: a }), T("rule.twoCycles", { a: b, b })], rule),
    near,
    way: T("way.twoCycles"),
    explain: [T("explain.twoCycles")],
    far: f,
  };
}

/** When two cycles of `a` and `b` first start again together: their least common multiple, plus one. */
function again(a: number, b: number, explain: string): Far {
  const p = lcm(a, b);
  const wrong = [a * b + 1, p, a + b + 1, p + a + 1, Math.max(a, b) + 1].filter((v, i, all) => v !== p + 1 && all.indexOf(v) === i);
  return {
    ask: T("ask.again"),
    right: valueText(p + 1),
    wrong: wrong.slice(0, 3).map(valueText),
    explain: [T(explain, { a, b, p, n: p + 1 })],
  };
}

/** The turn of an arrow in the grade's words: right or left in 1st–3rd, degrees from 4th. */
function turnText(g: number, t: number): Text {
  if (t === 0) return T("rule.sameDirection");
  if (Math.abs(t) === 4) return g >= 4 ? T("rule.turn180") : T("rule.halfTurn");
  if (g <= 3) return T(t > 0 ? "rule.turnRight" : "rule.turnLeft");
  return T("rule.turnDeg", { deg: Math.abs(t) * 45, side: T(t > 0 ? "side.right" : "side.left") });
}

/** An arrow turning `t` eighths each step, its size on a cycle of its own (none: one size). */
function turning(g: number, r: Random, t: number, sizes: number[], far: "tile" | "again" | null = null, nth = 0): Recipe {
  const d0 = between(r, 0, 7) & (Math.abs(t) % 2 === 0 ? 6 : 7);
  const S = sizes.length;
  const at = (i: number) => arrow(d0 + t * i, sizes[mod(i, S)]);
  const P = 8 / gcd(Math.abs(t), 8);
  const turn = turnText(g, t);
  const rule = S === 1 ? turn : T("rule.both", { a: turn, b: T("rule.sizeCycle", { n: S }) });
  const turnWrongs = [turnText(g, -t), turnText(g, t === 4 ? 2 : 2 * t > 4 ? t - 1 : 2 * t), T("rule.sameDirection"), turnText(g, t > 0 ? t + 1 : t - 1)].filter((x) => textId(x) !== textId(turn));
  const wrong =
    S === 1
      ? turnWrongs
      : [T("rule.both", { a: turnWrongs[0], b: T("rule.sizeCycle", { n: S }) }), T("rule.both", { a: turn, b: T("rule.sizeCycle", { n: S + 1 }) }), T("rule.both", { a: turnWrongs[1], b: T("rule.sizeCycle", { n: S }) }), T("rule.both", { a: turn, b: T("rule.sizeSame") })];
  const near = (i: number) => {
    const x = at(i);
    const other = sizes.find((s) => s !== x.accent) ?? (x.accent === 3 ? 3 : mod(x.accent + 1, 3));
    return distinctTiles([arrow(x.value - t, x.accent), arrow(x.value + 4, x.accent), arrow(x.value, other), arrow(x.value + t, x.accent), arrow(x.value + 2, x.accent), arrow(x.value - 2, x.accent)], [x]);
  };
  let f: Far | null = null;
  if (far === "tile") {
    f = {
      ask: T("ask.farTile", { nth }),
      right: at(nth - 1),
      wrong: near(nth - 1).slice(0, 3),
      explain: [S === 1 ? T("explain.farTurn", { nth, n: P, q: Math.floor((nth - 1) / P), r: nth - Math.floor((nth - 1) / P) * P }) : T("explain.farTwoArrow", { nth, a: P, pa: mod(nth - 1, P) + 1, b: S, pb: mod(nth - 1, S) + 1 })],
    };
  } else if (far === "again") f = again(P, S, "explain.againArrow");
  return {
    at,
    shown: Math.min(8, Math.max(base(g) + 1, S === 1 ? P + 1 : 6)),
    lead: S === 1 ? 2 : Math.max(2, S),
    rule,
    wrong: distinctTexts(wrong, rule),
    near,
    way: T(S === 1 ? (g >= 4 ? "way.turnDeg" : "way.turn") : "way.both"),
    explain: [T(S === 1 ? "explain.turn" : "explain.both")],
    far: f,
  };
}

/** Arrows or sizes on a unit (1st–2nd). */
function arrowUnit(g: number, pattern: string, dirs: number[], sizes?: number[]): Recipe {
  const k = new Set(pattern).size;
  const stones = Array.from({ length: k }, (_, i) => arrow(dirs[i], sizes ? sizes[i] : 3));
  const unit = spell(pattern, stones);
  return cycle(g, unit, {
    rule: sizes ? T("rule.pairsArrow", { n: pattern.length }) : k === pattern.length ? T("rule.directions", { n: k }) : T("rule.unit", { n: pattern.length }),
    wrong: [T("rule.sameDirection"), T("rule.turnRight"), T("rule.unit", { n: pattern.length + 1 }), T("rule.randomDirection")],
    way: T("way.unit"),
    others: [0, 2, 4, 6].filter((d) => !dirs.slice(0, k).includes(d)).map((d) => arrow(d, sizes ? sizes[0] : 3)),
  });
}

function sizeUnit(g: number, pattern: string, values: number[]): Recipe {
  const k = new Set(pattern).size;
  const unit = spell(pattern, values.slice(0, k).map((v) => tile("size", v)));
  return cycle(g, unit, {
    rule: pattern === "ABCB" ? T("rule.growShrink") : T("rule.sizes", { n: pattern.length }),
    wrong: [T("rule.sameSize"), T("rule.sizesNoRepeat"), T("rule.sizes", { n: pattern.length + 1 }), T("rule.onlyColors")],
    way: T("way.sizes"),
    others: [0, 1, 2].filter((v) => !values.slice(0, k).includes(v)).map((v) => tile("size", v)),
  });
}

/** k(n + m) + b, the same as (k)n + (km + b) (7th: equal expressions). */
function equalForms(g: number, r: Random, figureTiles: boolean): Recipe {
  for (;;) {
    const k = between(r, 2, 4);
    const m = between(r, 1, 3);
    const b = one(r, [-2, -1, 1, 2, 3]);
    const c = k * m + b;
    if (figureTiles && k * 7 + c > k * 8) continue;
    if (c < 1) continue;
    const show = (kk: number, mm: number, bb: number) => `${kk}(n + ${mm}) ${bb > 0 ? "+" : "−"} ${Math.abs(bb)}`;
    const base_ = figureTiles ? figure(g, k + c, k, k, { name: "linear", way: T("way.equivalent") }) : arith(g, k + c, k, { name: "linear", way: T("way.equivalent") });
    const right = T("rule.formula", { f: show(k, m, b) });
    const variants: [number, number, number][] = [
      [k, m + 1, b],
      [k, m, -b],
      [k + 1, m, b - m],
      [k, m - 1, b + 1],
    ];
    const wrong = variants
      .filter(([kk, mm, bb]) => mm >= 1 && bb !== 0 && !(kk === k && kk * mm + bb === c))
      .map(([kk, mm, bb]) => T("rule.formula", { f: show(kk, mm, bb) }));
    if (wrong.length < 3) continue;
    return { ...base_, rule: right, wrong, explain: [T("explain.equal", { e: show(k, m, b), f: formula(k, c) })] };
  }
}

/** The angle sums of polygons: 180°, 360°, 540° … (6th). */
function polygons(g: number, nth: number): Recipe {
  const deg = (v: number) => `${formatNumber(v)}°`;
  const recipe = arith(g, 180, 180, { name: "step", way: T("way.polygon"), label: deg });
  const term = (nth - 2) * 180;
  return {
    ...recipe,
    explain: [T("explain.polygonRow")],
    far: {
      ask: T("ask.polygon", { n: nth }),
      right: valueText(deg(term)),
      wrong: [nth * 180, (nth - 1) * 180, (nth - 3) * 180].map((v) => valueText(deg(v))),
      explain: [T("explain.polygon", { n: nth, m: nth - 2, term: formatNumber(term) })],
    },
  };
}

// --- The worlds by grade and level. ---

type Menu = (g: number, d: number, r: Random) => Recipe;

/** A start for a step within a limit: on from a multiple (or any number), never past the limit. */
function upFrom(r: Random, s: number, limit: number, shown: number, multiple: boolean, lo = 0): number {
  const room = limit - s * (shown + 3);
  const top = Math.max(lo, room);
  const a = between(r, lo, top);
  return multiple ? Math.floor(a / s) * s || (lo > 0 ? s : 0) : a;
}
/** A start for counting back: from the top, never under zero by the last term. */
function downFrom(r: Random, s: number, limit: number, shown: number, multiple: boolean): number {
  const low = s * (shown + 3);
  const a = between(r, low, limit);
  return multiple ? Math.ceil(a / s) * s > limit ? Math.floor(a / s) * s : Math.ceil(a / s) * s : a;
}

const colors: Menu = (g, d, r) => {
  const far = (lo: number, hi: number) => ({ kind: "tile" as const, nth: between(r, lo, hi) });
  const count = (lo: number, hi: number) => ({ kind: "count" as const, nth: between(r, lo, hi) });
  switch (g) {
    case 1:
      return colorUnit(g, r, ["AB", "ABC", one(r, ["AAB", "ABB"])][d]);
    case 2:
      return colorUnit(g, r, one(r, [["ABC", "AAB", "ABB"], ["AABB", "AABC", "ABCC"], ["ABCD", "ABAC", "ABBC"]][d]));
    case 3:
      return d === 0 ? colorUnit(g, r, one(r, ["ABCD", "AABB", "ABCC"])) : d === 1 ? pairs(g, r, between(r, 2, 3)) : colorUnit(g, r, one(r, ["AABBC", "ABCBA", "ABCDD"]));
    case 4:
      return d === 0 ? pairs(g, r, between(r, 3, 4)) : d === 1 ? twoCycles(g, r, one(r, [[2, 3], [3, 2]] as const), null) : twoCycles(g, r, one(r, [[2, 4], [3, 4], [4, 3], [4, 2]] as const), null);
    case 5:
      return d === 0 ? colorUnit(g, r, one(r, ["ABC", "AABC", "ABCD"]), far(10, 30)) : d === 1 ? colorUnit(g, r, one(r, ["AABCD", "ABCDE", "ABBCD"]), far(30, 60)) : pairs(g, r, between(r, 3, 4), far(40, 100));
    case 6:
      return d === 0 ? colorUnit(g, r, one(r, ["ABCD", "AABCD", "ABCDE"]), far(20, 100)) : d === 1 ? colorUnit(g, r, one(r, ["AABC", "ABAC", "AABBC", "ABACD"]), count(30, 80)) : twoCycles(g, r, one(r, [[2, 3], [3, 4], [2, 5], [4, 3]] as const), "again");
    case 7:
      return d === 0 ? colorUnit(g, r, one(r, ["ABCDE", "AABCDE", "ABCADE"]), far(50, 200)) : d === 1 ? colorUnit(g, r, one(r, ["AABCD", "ABACAD", "AABBCD"]), count(50, 150)) : twoCycles(g, r, one(r, [[3, 4], [2, 5], [4, 5]] as const), "tile", between(r, 30, 120));
    default:
      return d === 0 ? colorUnit(g, r, one(r, ["AABCDE", "ABCDEF", "ABCADB"]), far(100, 500)) : d === 1 ? colorUnit(g, r, one(r, ["AABACD", "ABACADE", "AABBCDE"]), count(100, 300)) : one(r, [() => twoCycles(g, r, one(r, [[4, 6], [3, 5], [6, 4]] as const), "again"), () => twoCycles(g, r, one(r, [[4, 5], [3, 4], [5, 6]] as const), "tile", between(r, 60, 300))])();
  }
};

const shapes: Menu = (g, d, r) => {
  const way = T("way.dots");
  const back = T("way.dotsBack");
  switch (g) {
    case 1:
      if (d === 0) return shapeUnit(g, r, "AB");
      if (d === 1) return shapeUnit(g, r, one(r, ["ABC", "AAB", "ABB"]));
      return one(r, [() => figure(g, between(r, 1, 3), 1, 5, { name: "step", way }), () => figure(g, 2, 2, 2, { name: "step", way })])();
    case 2: {
      if (d === 0) return one(r, [() => figure(g, between(r, 1, 2), 2, 2, { name: "step", way }), () => figure(g, between(r, 1, 3), 1, 5, { name: "step", way })])();
      if (d === 1) return one(r, [() => figure(g, between(r, 1, 3), 3, 3, { name: "step", way }), () => figure(g, between(r, 2, 3), 3, 3, { name: "step", way })])();
      const s = one(r, [2, 3]);
      return figure(g, s * 7 - between(r, 0, s - 1), -s, s, { name: "step", way: back });
    }
    case 3: {
      if (d === 0) {
        const s = one(r, [4, 5]);
        return figure(g, between(r, 1, s), s, s, { name: "step", way });
      }
      if (d === 1) {
        const s = one(r, [3, 6]);
        return figure(g, between(r, s + 1, 2 * s), s, s, { name: "step", way });
      }
      const s = one(r, [4, 5, 6]);
      return figure(g, s * 7 - between(r, 0, s - 1), -s, s, { name: "step", way: back });
    }
    case 4: {
      if (d === 0) {
        const s = one(r, [5, 6, 7]);
        return figure(g, between(r, 2, s), s, s, { name: "step", way });
      }
      const steps = d === 1 ? one(r, [[3, -1], [4, -2], [5, -3]]) : one(r, [[2, 2, -1], [3, 3, -2], [3, -1, -1]]);
      const rec = stepCycle(g, between(r, 1, 4), steps, T("way.zigzag"));
      return { ...rec, at: (i) => dots(rec.at(i).value, 5), near: (i) => rec.near(i).map((t) => dots(t.value, 5)).filter((t) => fits(g, t)) };
    }
    case 5: {
      // One operation (2 × n), then two (2 × n + 1), then bigger figures and a far step (MEB 5th).
      const k = d === 2 ? between(r, 4, 5) : d === 1 ? between(r, 2, 3) : between(r, 2, 4);
      const c = d === 0 ? 0 : d === 1 ? between(r, 1, k - 1) : one(r, [-2, -1, 2, 3]);
      return figure(g, k + c, k, k, { name: "linear", far: d === 2 ? "term" : null, nth: between(r, 20, 50), way: T("way.kat") });
    }
    case 6: {
      const k = d === 2 ? between(r, 6, 7) : between(r, 2, 5);
      const c = d === 1 ? -between(r, 1, k - 1) : d === 2 ? one(r, [-3, -2, -1, 1, 2, 3]) : between(r, 1, Math.min(3, k));
      return figure(g, k + c, k, k, { name: "linear", far: d === 0 ? null : "term", nth: d === 1 ? between(r, 10, 30) : between(r, 30, 100), way: T("way.formula") });
    }
    case 7: {
      if (d === 0) return equalForms(g, r, true);
      const k = d === 1 ? between(r, 2, 4) : between(r, 5, 7);
      const c = one(r, [-1, 1, 2, 3].filter((x) => x < k));
      return figure(g, k + c, k, k, { name: "linear", far: d === 1 ? "which" : "term", whichAt: between(r, 12, 40), nth: between(r, 50, 200), way: T(d === 1 ? "way.which" : "way.formula") });
    }
    default: {
      if (d === 0) return figures(g, (n) => n * n, (n) => n, "n²", ["2n", "n + 2", "2n − 1", "(n + 1)²"], "term", between(r, 10, 20));
      if (d === 1)
        return one(r, [
          () => figures(g, (n) => (n + 1) ** 2, (n) => n + 1, "(n + 1)²", ["n²", "n² + 1", "2n + 2", "n² + 2"], "term", between(r, 9, 19)),
          () => figures(g, (n) => n * n + 1, (n) => n, "n² + 1", ["n²", "(n + 1)²", "2n + 1", "n² − 1"], "term", between(r, 9, 19)),
        ])();
      return figures(g, (n) => n * (n + 1), (n) => n + 1, "n(n + 1)", ["n²", "2n", "(n + 1)²", "n² + 1"], "which", between(r, 8, 20));
    }
  }
};

const numbers: Menu = (g, d, r) => {
  const B = base(g);
  const up = T("way.step");
  const down = T("way.back");
  const step = (a: number, s: number) => arith(g, a, s, { name: "step", way: s > 0 ? up : down });
  switch (g) {
    case 1: {
      if (d === 0) return one(r, [() => step(between(r, 1, 12), 1), () => step(one(r, [0, 10, 20, 30]), 10)])();
      if (d === 1) return one(r, [() => step(one(r, [0, 5, 10, 15, 20, 25]), 5), () => step(between(r, 1, 9), 10), () => step(one(r, [0, 2, 4, 6]), 2)])();
      return one(r, [() => step(between(r, 12, 20), -1), () => step(one(r, [14, 16, 18, 20]), -2)])();
    }
    case 2: {
      if (d === 0) return one(r, [() => step(upFrom(r, 2, 20, B, true), 2), () => step(upFrom(r, 5, 100, B, true), 5), () => step(upFrom(r, 10, 100, B, true), 10)])();
      if (d === 1) return one(r, [() => step(upFrom(r, 3, 30, B, true), 3), () => step(upFrom(r, 4, 40, B, true), 4), () => step(downFrom(r, 5, 100, B, true), -5), () => step(downFrom(r, 2, 20, B, true), -2)])();
      return one(r, [() => step(downFrom(r, 3, 30, B, true), -3), () => step(downFrom(r, 4, 40, B, true), -4), () => step(between(r, 1, 39), 10), () => step(downFrom(r, 10, 100, B, false), -10)])();
    }
    case 3: {
      if (d === 0) return one(r, [() => step(between(r, 101, 899), 10), () => step(between(r, 1, 399), 100), () => step(between(r, 101, 999), -10)])();
      const s = one(r, [6, 7, 8, 9]);
      if (d === 1) return step(upFrom(r, s, s * 10, B, true), s);
      return one(r, [() => step(downFrom(r, s, s * 10, B, true), -s), () => step(downFrom(r, 100, 1000, B, false), -100)])();
    }
    case 4: {
      if (d === 0) return one(r, [() => step(between(r, 1000, 9000), 100), () => step(between(r, 1000, 90000), 1000)])();
      if (d === 1) return one(r, [() => step(between(r, 2000, 9999), -100), () => step(between(r, 20000, 99999), -1000), () => step(between(r, 4, 40) * 25, 250)])();
      return one(r, [() => step(between(r, 200, 900) * 10, -250), () => step(between(r, 20, 99) * 100, -500), () => step(between(r, 100, 900), 1100)])();
    }
    case 5: {
      if (d === 0) return step(between(r, 10, 200), between(r, 6, 15));
      const s = d === 1 ? between(r, 3, 9) : between(r, 12, 25);
      return arith(g, s + between(r, 1, 9), s, { name: "linear", far: "term", nth: d === 1 ? between(r, 10, 30) : one(r, [40, 50, 50, 60, 100]), way: T("way.far") });
    }
    case 6: {
      if (d === 0) {
        const k = between(r, 2, 9);
        return arith(g, k + between(r, -1, 9), k, { name: "linear", way: T("way.formula") });
      }
      if (d === 1) {
        const k = -between(r, 2, 6);
        const nth = between(r, 8, 15);
        const c = -k * nth + between(r, 0, 20);
        return arith(g, k + c, k, { name: "linear", far: "term", nth, way: T("way.formula") });
      }
      const k = between(r, 11, 25);
      return arith(g, k + between(r, -9, 9), k, { name: "linear", far: "term", nth: between(r, 25, 100), way: T("way.formula") });
    }
    case 7: {
      if (d === 0) {
        const s = one(r, [-1, 1]) * between(r, 2, 7);
        return arith(g, s > 0 ? -between(r, 4, 3 * s) : between(r, 4, -3 * s), s, { name: "step", way: T("way.integer") });
      }
      if (d === 1) {
        const s = one(r, [0.5, 0.25, 1.5, 0.75, -0.5, -0.25, -1.5]);
        return arith(g, between(r, -8, 16) / 4, s, { name: "step", way: T("way.decimal") });
      }
      const k = one(r, [-1, 1]) * between(r, 2, 6);
      return arith(g, k + between(r, -15, 15), k, { name: "linear", far: "which", whichAt: between(r, 10, 40), way: T("way.which") });
    }
    default: {
      if (d === 0) {
        const q = one(r, [2, 3, 5]);
        return powers(g, q, false, 0, between(r, 7, q === 2 ? 11 : 7));
      }
      if (d === 1) return powers(g, one(r, [2, 3, 10]), true, one(r, [3, 4]));
      return one(r, [
        () => polynomial(g, (n) => n * n, "n²", ["2n", "n + 2", "n² + 1", "3n − 2"], between(r, 12, 25), "way.square"),
        () => polynomial(g, (n) => n ** 3, "n³", ["n²", "3n", "n² + n", "n³ + 1"], between(r, 6, 10), "way.square"),
      ])();
    }
  }
};

const motion: Menu = (g, d, r) => {
  switch (g) {
    case 1:
      if (d === 0) return arrowUnit(g, "AB", one(r, [[0, 4], [2, 6]]));
      if (d === 1) return one(r, [() => sizeUnit(g, "ABC", [0, 1, 2]), () => turning(g, r, 2, [3])])();
      return sizeUnit(g, "ABCB", [0, 1, 2]);
    case 2:
      if (d === 0) return turning(g, r, one(r, [2, -2]), [3]);
      if (d === 1) return arrowUnit(g, one(r, ["AABB", "ABBC"]), r.shuffle([0, 2, 4, 6]));
      return arrowUnit(g, one(r, ["AB", "ABC"]), r.shuffle([0, 2, 4, 6]), r.shuffle([0, 1, 2]));
    case 3:
      if (d === 0) return one(r, [() => turning(g, r, one(r, [2, -2]), [3]), () => turning(g, r, 4, r.shuffle([0, 2]))])();
      return turning(g, r, one(r, [2, -2]), d === 1 ? r.shuffle([0, 2]) : r.shuffle([0, 1, 2]));
    case 4:
      if (d === 0) return turning(g, r, one(r, [2, -2]), [3]);
      if (d === 1) return turning(g, r, 4, r.shuffle([0, 1, 2]));
      return turning(g, r, one(r, [2, -2]), r.shuffle([0, 1, 2]));
    case 5:
      if (d === 0) return turning(g, r, one(r, [1, -1]), [3]);
      if (d === 1) return turning(g, r, one(r, [3, -3]), [3]);
      return turning(g, r, one(r, [1, -1, 2, -2, 3]), r.shuffle([0, 2]), "tile", between(r, 10, 40));
    case 6:
      if (d === 0) return turning(g, r, one(r, [1, -1, 3, -3]), [3], "tile", between(r, 20, 60));
      // Three sizes against a turn of four or eight steps: the least common multiple is more than either.
      if (d === 1) return turning(g, r, one(r, [2, -2]), r.shuffle([0, 1, 2]), "again");
      return turning(g, r, one(r, [1, -1, 3, -3]), r.shuffle([0, 1, 2]).slice(0, one(r, [2, 3])), "tile", between(r, 20, 80));
    case 7:
      if (d === 0) return turning(g, r, one(r, [3, -3, 1, -1]), [3], "tile", between(r, 30, 120));
      if (d === 1) return turning(g, r, one(r, [1, -1, 3, 2]), r.shuffle([0, 1, 2]), "again");
      return turning(g, r, one(r, [1, -1, 3, -3]), r.shuffle([0, 1, 2]).slice(0, 2), "tile", between(r, 50, 150));
    default:
      if (d === 0) return turning(g, r, one(r, [1, -1, 3, -3]), r.shuffle([0, 1, 2]).slice(0, 2), "tile", between(r, 100, 300));
      // Sizes on a cycle of six against eight directions: they meet at 24.
      if (d === 1) return turning(g, r, one(r, [1, -1, 3, -3]), one(r, [[0, 1, 2, 2, 1, 0], [0, 0, 1, 1, 2, 2], [2, 1, 0, 0, 1, 2]]), "again");
      return turning(g, r, one(r, [1, -1, 3, -3]), r.shuffle([0, 1, 2]), "tile", between(r, 200, 999));
  }
};

const rules: Menu = (g, d, r) => {
  switch (g) {
    case 1:
      if (d === 0) return numberUnit(g, r, "AB", [1, 2, 3, 4, 5, 6, 7, 8, 9]);
      if (d === 1) return numberUnit(g, r, one(r, ["ABC", "AAB", "ABB"]), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
      return pairs(g, r, 2);
    case 2:
      if (d === 0) return numberUnit(g, r, one(r, ["ABC", "AABB"]), one(r, [[10, 20, 30, 40, 50, 60, 70, 80, 90], [11, 12, 13, 14, 15, 16, 17, 18, 19]]));
      if (d === 1) return pairs(g, r, 3);
      return twice(g, between(r, 1, 9), one(r, [1, 2]));
    case 3:
      if (d === 0) return oddEven(g, between(r, 1, 400), one(r, [2, -2] as const));
      if (d === 1) return one(r, [() => twice(g, between(r, 1, 50), one(r, [2, 5, 10])), () => twice(g, between(r, 20, 60), -2)])();
      return interleave(g, between(r, 1, 9), one(r, [1, 2]), one(r, [10, 20, 50, 100]), one(r, [10, 100]));
    case 4:
      if (d === 0) {
        const p = between(r, 3, 10);
        return stepCycle(g, between(r, 1, 30), [p, -between(r, 1, p - 1)], T("way.zigzag"));
      }
      if (d === 1) {
        const p = between(r, 4, 10);
        return stepCycle(g, between(r, 10, 50), one(r, [[p, p, -between(r, 1, p)], [p, -between(r, 1, 3), -between(r, 1, 3)]]), T("way.cycle3"));
      }
      return interleave(g, between(r, 1, 50), one(r, [5, 10, 25]), between(r, 500, 900), -one(r, [10, 50, 100]));
    case 5: {
      if (d === 0) {
        // One operation first (MEB 5th: 2 × 2, 2 × 3, 2 × 4).
        const k = between(r, 2, 12);
        return arith(g, k, k, { name: "linear", way: T("way.kat") });
      }
      const k = d === 1 ? between(r, 2, 5) : between(r, 6, 12);
      const c = d === 1 ? between(r, 1, 5) : between(r, 1, 9);
      const nth = d === 1 ? one(r, [20, 25, 30, 40, 50]) : between(r, 60, 100);
      const rec = arith(g, k + c, k, { name: "linear", way: T("way.kat") });
      const e = (kk: number, n: number, cc: number) => (cc === 0 ? `${kk} × ${n}` : `${kk} × ${n} + ${cc}`);
      return {
        ...rec,
        far: {
          ask: T("ask.howFar", { nth }),
          right: T("rule.calc", { e: e(k, nth, c) }),
          wrong: [T("rule.calc", { e: e(k, nth, 0) }), T("rule.calc", { e: e(k + c, nth, 0) }), T("rule.calc", { e: e(k, nth, c + k) }), T("rule.calc", { e: `${nth} + ${k}` })],
          explain: [T("explain.howFar", { e1: e(k, 1, c), a: k + c, nth, e: e(k, nth, c), term: formatNumber(k * nth + c) })],
        },
      };
    }
    case 6:
      if (d === 0) {
        const k = between(r, 2, 9);
        return arith(g, k + one(r, [-1, 1]) * between(r, 1, k - 1), k, { name: "linear", way: T("way.formula") });
      }
      if (d === 1) return polygons(g, between(r, 7, 20));
      {
        const k = between(r, 10, 20);
        return arith(g, k + between(r, -9, 9), k, { name: "linear", far: "term", nth: between(r, 30, 100), way: T("way.formula") });
      }
    case 7:
      if (d === 0) {
        const k = between(r, 2, 9);
        return { ...arith(g, 3 * k, -k, { name: "step", way: T("way.integer") }), explain: [T("explain.signs", { k })] };
      }
      if (d === 1) return equalForms(g, r, false);
      {
        const k = -between(r, 2, 6);
        return arith(g, k + between(r, 20, 60), k, { name: "linear", far: "which", whichAt: between(r, 8, 30), way: T("way.which") });
      }
    default: {
      const k = one(r, [-1, 1]) * (d === 2 ? between(r, 6, 12) : between(r, 2, 5));
      const c = between(r, -9, 9) || 1;
      const rec = arith(g, k + c, k, { name: "linear", way: T("way.function") });
      const fn = { ...rec, rule: linearText(g, k, c, "x"), wrong: linearWrongs(g, k, c, "x"), explain: [T("explain.function", { f: formula(k, c, "x") })] };
      if (d === 0) return fn;
      if (d === 1) return one(r, [() => polynomial(g, (n) => n * n + 1, "n² + 1", ["2n + 1", "n²", "(n + 1)²", "3n − 1"], null, "way.square"), () => polynomial(g, (n) => n * n - n, "n² − n", ["n²", "2n − 2", "(n − 1)²", "n² − 1"], null, "way.square")])();
      return { ...fn, far: farTerm(g, k, c, between(r, 20, 100), "x") };
    }
  }
};

export const MENUS = { colors, shapes, numbers, motion, rules } as const;
export type WorldName = keyof typeof MENUS;

/** A recipe for a world, grade and level; 1st grade on 1st grade's own, so each grade has its patterns. */
export function recipe(world: WorldName, grade: number, difficulty: number, r: Random): Recipe {
  const g = Math.min(8, Math.max(1, Math.round(grade)));
  const d = Math.min(2, Math.max(0, Math.round(difficulty)));
  return MENUS[world](g, d, r);
}

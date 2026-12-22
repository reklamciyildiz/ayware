import { formatNumber as f } from "../operations/curriculum";
import type { Random } from "../random";

/**
 * What each grade's galaxies ask, after the 2024 programme (Türkiye Yüzyılı Maarif Modeli). The written sums live in
 * Dört İşlem and the mental ones in Balon; here the five planets are five ways of thinking about numbers, each a step
 * further by difficulty but never into a later grade's idea:
 *
 * - terra, the missing number: □ in a sum (1-4), inverse chains (3-4), the order of operations (5), "I thought of a
 *   number" (6), equations (7), linear relations (8).
 * - aqua, the balance: the meaning of = (MAT.1.2.3, 2.2.6, 3.2.8, 4.2.9), keeping equality and the properties of the
 *   operations (5.2.1), equivalent algebraic expressions (6.2), inequalities (7.2.2), lines and their equations (8.2).
 * - pyra, estimation: "tahminde bulunarak" in every grade (1.2.2 … 4.2.3), big products (5), decimals and percents
 *   (6.1.7), rationals and proportion (7.1), square roots and scientific notation (8.1).
 * - luna, number reasoning: relations between the operations (1.2.4, 2.2.3-4), odd and even (3.1.5-6), remainders
 *   (4.2.5), algorithms (5.2.4), divisibility (6.1.2), proofs about numbers (7.2.3), rational and irrational (8.1.3-4).
 * - nova, data and chance: tallies (1.4.1, 2.4.1), tables (3.4.1), impossible-possible-certain (4.4.1), chance in
 *   percent and likelier events (5.6), mode, range, median and mean (6.5.1), theoretical probability (7.7, 8.7).
 *
 * Every question is shot from three meteors (four at the hardest level), so a maker gives the answer and its likely
 * mistakes in order. Texts come out as keys with values (under `space.`), never finished sentences.
 */

export interface Text {
  key: string;
  vars?: Record<string, string | number | Text>;
}
/** What a meteor carries: a number or sign as written, or a word. */
export type Label = string | Text;
export type Ball = "red" | "blue" | "green" | "yellow" | "purple";
export const BALLS: readonly Ball[] = ["red", "blue", "green", "yellow", "purple"];
export type Board =
  | { kind: "tally"; rows: { name: Text; n: number }[] }
  | { kind: "table"; head: Label[]; rows: { name?: Label; cells: number[] }[] }
  | { kind: "flow"; steps: Text[] }
  | { kind: "bag"; bags: { name?: string; balls: { ball: Ball; n: number }[] }[] }
  | { kind: "list"; values: number[] };

export interface Spec {
  /** What to do, a line over the question. */
  ask: Text;
  /** The question in numbers and signs, written large. */
  show?: string;
  board?: Board;
  answer: Label;
  /** Wrong meteors, the likeliest mistake first. */
  wrong: Label[];
  /** The hint. */
  way: Text;
}
export type Maker = (r: Random) => Spec;
export type Topic = "terra" | "aqua" | "pyra" | "luna" | "nova";

const T = (key: string, vars?: Text["vars"]): Text => ({ key: `space.${key}`, vars });
const ri = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);
const pick = <X>(r: Random, xs: readonly X[]): X => xs[r.int(0, xs.length)];
const chance = (r: Random, p = 0.5) => r.next() < p;
const sup = (n: number) =>
  String(n)
    .split("")
    .map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)] ?? d)
    .join("");
/** A negative operand in brackets. */
const fo = (n: number) => (n < 0 ? `(${f(n)})` : f(n));
/** `ax + b`, written as a child writes it: x, −x, 3x − 2. */
export function lin(a: number, b: number, v = "x"): string {
  const ax = a === 0 ? "" : a === 1 ? v : a === -1 ? `−${v}` : `${f(a)}${v}`;
  if (!ax) return f(b);
  return b === 0 ? ax : `${ax} ${b < 0 ? "−" : "+"} ${f(Math.abs(b))}`;
}
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
/** A fraction in lowest terms, as a meteor writes it. */
export function frac(n: number, d: number): string {
  if (n === 0) return "0";
  const g = gcd(n, d);
  const [p, q] = [n / g, d / g];
  return q === 1 ? f(p) : `${f(p)}/${f(q)}`;
}

/** Wrong numbers: the likely mistakes and the neighbours by `step`, in turn. */
export function around(r: Random, x: number, step = 1, min = 0, errors: number[] = []): number[] {
  const out: number[] = [];
  const ok = (v: number) => Number.isFinite(v) && Math.abs(v - x) > 1e-9 && v >= min && !out.some((o) => Math.abs(o - v) < 1e-9);
  // A whole answer among broken numbers would give itself away: its mistakes are whole too.
  const errs = errors.map((v) => Math.round(v * 1e6) / 1e6).filter((v) => (Number.isInteger(x) ? Number.isInteger(v) : Number.isInteger(v * 100)));
  const nbs: number[] = [];
  for (const k of r.shuffle([1, -1, 2, -2])) nbs.push(x + k * step);
  for (let k = 3; k < 30; k++) nbs.push(x + k * step, x - k * step);
  let i = 0;
  let j = 0;
  while (out.length < 5 && (i < errs.length || j < nbs.length)) {
    if (i < errs.length) {
      const v = errs[i++];
      if (ok(v)) out.push(v);
    }
    if (out.length >= 5) break;
    while (j < nbs.length) {
      const v = Math.round(nbs[j++] * 1e6) / 1e6;
      if (ok(v)) {
        out.push(v);
        break;
      }
    }
  }
  return out;
}

const num = (ask: Text, show: string | undefined, answer: number, wrong: number[], way: Text, board?: Board): Spec => ({
  ask,
  show,
  board,
  answer: f(answer),
  wrong: wrong.map(f),
  way,
});

const SIGNS = ["<", "=", ">"] as const;
function cmp(show: string, left: number, right: number, way: Text): Spec {
  const s = left < right ? "<" : left > right ? ">" : "=";
  return { ask: T("ask.sign"), show, answer: s, wrong: SIGNS.filter((x) => x !== s), way };
}

// ———————————————————————————————————————— terra: the missing number

type Form = "a+□" | "□+a" | "c−□" | "□−a";
/** □ in a sum or a difference; `c` (the largest number) from lo to hi, in steps. */
function missing(r: Random, o: { lo: number; hi: number; step?: number; forms: Form[]; count?: boolean }): Spec {
  const s = o.step ?? 1;
  const form = pick(r, o.forms);
  const c = ri(r, Math.ceil(o.lo / s), Math.floor(o.hi / s)) * s;
  const a = ri(r, 1, c / s - 1) * s;
  const b = c - a;
  const ask = T("ask.missing");
  const [A, B, C] = [f(a), f(b), f(c)];
  if (form === "a+□" || form === "□+a")
    return num(
      ask,
      form === "a+□" ? `${A} + □ = ${C}` : `□ + ${A} = ${C}`,
      b,
      around(r, b, s, 0, [c + a, c]),
      o.count ? T("way.countOn", { a: A, c: C }) : T("way.undoAdd", { a: A, c: C }),
    );
  if (form === "c−□")
    return num(ask, `${C} − □ = ${A}`, b, around(r, b, s, 0, [c + a, a]), o.count ? T("way.countBack", { c: C, d: A }) : T("way.undoSubFrom", { c: C, d: A }));
  return num(ask, `□ − ${A} = ${B}`, c, around(r, c, s, 0, [b - a, b]), T("way.undoSub", { d: B, a: A }));
}

/** □ in a product or a quotient: a table's facts, or (zeros) with tens and hundreds. */
function mulMissing(r: Random, o: { tables: number[]; max: number; zeros?: boolean }): Spec {
  let a = ri(r, 2, o.max);
  let b = pick(r, o.tables);
  if (o.zeros) {
    const za = ri(r, 0, 1);
    const zb = ri(r, 1, 3 - za - (chance(r) ? 1 : 0));
    a = ri(r, 2, 9) * 10 ** za;
    b = ri(r, 2, 9) * 10 ** Math.max(1, zb);
  }
  const p = a * b;
  const [A, B, P] = [f(a), f(b), f(p)];
  const step = o.zeros ? 10 ** Math.floor(Math.log10(Math.max(a, 1))) : 1;
  const ask = T("ask.missing");
  const way = (w: Text) => (o.zeros ? T("way.zeros", { then: w }) : w);
  switch (pick(r, ["□×b", "a×□", "p÷□", "□÷b"] as const)) {
    case "□×b":
      return num(ask, `□ × ${B} = ${P}`, a, around(r, a, step, 1, [p - b, b]), way(T("way.howMany", { p: P, b: B })));
    case "a×□":
      return num(ask, `${A} × □ = ${P}`, b, around(r, b, o.zeros ? 10 ** Math.floor(Math.log10(b)) : 1, 1, [p - a, a]), way(T("way.howMany", { p: P, b: A })));
    case "p÷□":
      return num(ask, `${P} ÷ □ = ${A}`, b, around(r, b, o.zeros ? 10 ** Math.floor(Math.log10(b)) : 1, 1, [p - a, a]), way(T("way.divMiss", { p: P, q: A })));
    default:
      return num(ask, `□ ÷ ${B} = ${A}`, p, around(r, p, b, 1, [a + b, a]), way(T("way.undoDiv", { q: A, b: B })));
  }
}

/** A number went through two or three steps; which number went in? */
function machine(r: Random, steps: 2 | 3): Spec {
  for (;;) {
    const x = ri(r, 2, steps === 2 ? 9 : 15);
    const k = ri(r, 2, 9);
    let v = x * k;
    const ops: string[] = [`× ${k}`];
    const m = ri(r, 2, 20);
    const add = chance(r) || v - m < 2;
    v = add ? v + m : v - m;
    ops.push(`${add ? "+" : "−"} ${m}`);
    let d = 0;
    if (steps === 3) {
      const ds = [2, 3, 4, 5, 6].filter((q) => v % q === 0 && v / q >= 2);
      if (!ds.length) continue;
      d = pick(r, ds);
      v /= d;
      ops.push(`÷ ${d}`);
    }
    const res = v;
    // Going forward instead of back, and forgetting a step.
    const forward = steps === 3 ? (((res * d) as number) - (add ? m : -m)) * k : (res - (add ? m : -m)) * k;
    const skipped = steps === 3 ? (res * d) / k : res / k;
    return num(
      T("ask.reverse"),
      `□ → ${ops.join(" → ")} → ${f(res)}`,
      x,
      around(r, x, 1, 1, [Number.isInteger(skipped) ? skipped : -1, forward]),
      T("way.backwards", { res: f(res) }),
    );
  }
}

function family(r: Random): Spec {
  const a = ri(r, 2, 9);
  const b = ri(r, 2, 9);
  const c = a + b;
  const [sub, ans] = chance(r) ? [b, a] : [a, b];
  return num(T("ask.ifThen", { fact: `${a} + ${b} = ${c}` }), `${c} − ${sub} = □`, ans, around(r, ans, 1, 0, [c + sub, sub]), T("way.family", { a, b, c }));
}

// Order of operations (5).
function orderMissing(r: Random): Spec {
  const a = ri(r, 2, 9);
  switch (ri(r, 0, 2)) {
    case 0: {
      const x = ri(r, 2, 12);
      const b = ri(r, 1, 30);
      const c = a * x + b;
      return num(T("ask.missing"), `${a} × □ + ${b} = ${c}`, x, around(r, x, 1, 1, [c - b, (c + b) / a]), T("way.peel"));
    }
    case 1: {
      const q = ri(r, 2, 12);
      const b = ri(r, 1, 30);
      const x = q * a;
      return num(T("ask.missing"), `□ ÷ ${a} + ${b} = ${q + b}`, x, around(r, x, a, 1, [q, (q + 2 * b) * a]), T("way.peel"));
    }
    default: {
      const x = ri(r, 2, 9);
      const c = ri(r, 1, 20);
      const c0 = a * x + c;
      return num(T("ask.missing"), `${c0} − ${a} × □ = ${c}`, x, around(r, x, 1, 1, [c0 - c, (c0 - c) / a + 1]), T("way.peel"));
    }
  }
}

function parenMissing(r: Random): Spec {
  const a = ri(r, 2, 9);
  switch (ri(r, 0, 2)) {
    case 0: {
      const x = ri(r, 1, 15);
      const b = ri(r, 1, 12);
      const c = (x + b) * a;
      return num(T("ask.missing"), `(□ + ${b}) × ${a} = ${c}`, x, around(r, x, 1, 1, [x + b, c - b]), T("way.parenFirst"));
    }
    case 1: {
      const d = ri(r, 2, 9);
      const b = ri(r, 1, 12);
      const q = ri(r, 2, 12);
      return num(T("ask.missing"), `${d * q} ÷ (□ − ${b}) = ${q}`, d + b, around(r, d + b, 1, 1, [d, d * q - b]), T("way.parenFirst"));
    }
    default: {
      const d = ri(r, 1, 9);
      const y = ri(r, 10, 30);
      return num(T("ask.missing"), `(${y} − □) × ${a} = ${d * a}`, y - d, around(r, y - d, 1, 1, [d, y - d * a]), T("way.parenFirst"));
    }
  }
}

function orderValue(r: Random): Spec {
  for (;;) {
    const [a, b, c, d] = [ri(r, 2, 30), ri(r, 2, 9), ri(r, 2, 9), ri(r, 2, 9)];
    let show = "";
    let ans = 0;
    let ltr = 0;
    switch (ri(r, 0, 3)) {
      case 0:
        show = `${a} + ${b} × ${c}`;
        ans = a + b * c;
        ltr = (a + b) * c;
        break;
      case 1:
        if (a < b * c) continue;
        show = `${a} − ${b} × ${c} + ${d}`;
        ans = a - b * c + d;
        ltr = (a - b) * c + d;
        break;
      case 2: {
        const e = d * ri(r, 2, 9);
        show = `${b} × ${c} − ${e} ÷ ${d}`;
        ans = b * c - e / d;
        ltr = (b * c - e) / d;
        if (ans < 0) continue;
        break;
      }
      default:
        show = `(${a} + ${b}) × ${c} − ${d}`;
        ans = (a + b) * c - d;
        ltr = a + b * c - d;
    }
    return num(T("ask.value"), `${show} = ?`, ans, around(r, ans, 1, 0, [ltr, ans + 2 * d]), T("way.order"));
  }
}

// "I thought of a number" (6).
function think(r: Random, level: 1 | 2 | 3): Spec {
  const k = ri(r, 2, 6);
  const m = ri(r, 2, 15);
  const half = (x: number) => x % 2 === 0;
  const forms: { key: string; x: (x: number) => number; ok?: (x: number) => boolean; err: (res: number) => number[] }[] =
    level === 1
      ? [
          { key: "times", x: (x) => x * k, err: (y) => [y * k, y - k] },
          { key: "plus", x: (x) => x + m, err: (y) => [y + m] },
          { key: "minus", x: (x) => x - m, ok: (x) => x > m, err: (y) => [y - m] },
          { key: "half", x: (x) => x / 2, ok: half, err: (y) => [y / 2] },
        ]
      : level === 2
        ? [
            { key: "timesPlus", x: (x) => x * k + m, err: (y) => [(y - m) * k, y / k - m] },
            { key: "timesMinus", x: (x) => x * k - m, ok: (x) => x * k > m, err: (y) => [(y + m) * k, y / k + m] },
            { key: "halfPlus", x: (x) => x / 2 + m, ok: half, err: (y) => [(y + m) * 2, y / 2 - m] },
            { key: "halfMinus", x: (x) => x / 2 - m, ok: (x) => half(x) && x / 2 > m, err: (y) => [(y - m) * 2, y * 2 - m] },
          ]
        : [
            { key: "plusTimes", x: (x) => (x + m) * k, err: (y) => [y / k + m, y - m * k] },
            { key: "minusTimes", x: (x) => (x - m) * k, ok: (x) => x > m, err: (y) => [y / k - m, (y + m) / k] },
            { key: "minusHalf", x: (x) => (x - m) / 2, ok: (x) => x > m && half(x - m), err: (y) => [y * 2 - m, y / 2 + m] },
            { key: "plusHalf", x: (x) => (x + m) / 2, ok: (x) => half(x + m), err: (y) => [y * 2 + m, y + m] },
          ];
  for (;;) {
    const form = pick(r, forms);
    const x = ri(r, 3, level === 1 ? 30 : 25);
    if (form.ok && !form.ok(x)) continue;
    const res = form.x(x);
    return num(
      T(`think.${form.key}`, { k, m, r: f(res) }),
      undefined,
      x,
      around(r, x, 1, 1, form.err(res)),
      level === 1 ? T("way.undoOne") : level === 2 ? T("way.backwards2") : T("way.parenThink"),
    );
  }
}

// Equations (7).
function equation(r: Random, level: 1 | 2 | 3): Spec {
  for (;;) {
    const a = ri(r, 2, 9);
    let show = "";
    let x = 0;
    let errs: number[] = [];
    if (level === 1) {
      x = ri(r, 1, 12);
      const b = ri(r, 1, 20);
      const c = a * x + b;
      show = `${lin(a, b)} = ${f(c)}`;
      errs = [(c + b) / a, c - b];
    } else if (level === 2) {
      x = ri(r, -8, 10);
      if (x === 0) continue;
      const b = ri(r, 1, 12);
      switch (ri(r, 0, 2)) {
        case 0:
          show = `${lin(a, -b)} = ${f(a * x - b)}`;
          errs = [(a * x - 2 * b) / a, -x];
          break;
        case 1:
          show = `${a}(x + ${b}) = ${f(a * (x + b))}`;
          errs = [x + b, (a * (x + b) - b) / a];
          break;
        default:
          show = `${lin(-a, b)} = ${f(-a * x + b)}`;
          errs = [-x, (-a * x + 2 * b) / -a];
      }
    } else {
      const c = ri(r, 1, a - 1);
      x = ri(r, -8, 10);
      if (x === 0 || a === c) continue;
      const b = ri(r, -12, 12);
      if (chance(r)) {
        const d = (a - c) * x + b;
        show = `${lin(a, b)} = ${lin(c, d)}`;
        errs = [-x, (d - b) / (a + c), (d + b) / (a - c)];
      } else {
        const e = ri(r, 1, 6);
        const d = a * (x - e) - c * x;
        show = `${a}(x − ${e}) = ${lin(c, d)}`;
        errs = [-x, (d + e) / (a - c), (d + a * e) / (a + c)];
      }
    }
    return num(T("ask.solve"), show, x, around(r, x, 1, -99, errs), T("way.isolate"));
  }
}

// Linear relations (8).
function linear(r: Random, level: 1 | 2 | 3): Spec {
  for (;;) {
    const a = ri(r, -6, 6);
    const b = ri(r, -10, 10);
    if (a === 0) continue;
    const x = ri(r, -5, 6);
    const y = a * x + b;
    if (level === 1)
      return num(T("ask.yAt", { x: f(x) }), `y = ${lin(a, b)}`, y, around(r, y, 1, -999, [a * x - b, -a * x + b, a + x + b]), T("way.substitute"));
    if (level === 2) {
      if (x === 0) continue;
      return num(T("ask.xAt", { y: f(y) }), `y = ${lin(a, b)}`, x, around(r, x, 1, -99, [(y + b) / a, -x, y - b]), T("way.isolate"));
    }
    const dx = ri(r, 1, 4) * (chance(r) ? 1 : -1);
    const [x1, y1, x2, y2] = [x, y, x + dx, y + a * dx];
    return num(
      T("ask.slope", { p: `(${f(x1)}, ${f(y1)})`, q: `(${f(x2)}, ${f(y2)})` }),
      undefined,
      a,
      around(r, a, 1, -99, [-a, a * dx, dx / (a * dx)]),
      T("way.slope"),
    );
  }
}

// ———————————————————————————————————————— aqua: the balance

/** "Which meteor makes n?": sums and differences as labels. */
function equals(r: Random, n: number, max: number, ops: ("+" | "−")[], diffs: number[]): Spec {
  const make = (v: number): string | null => {
    const op = pick(r, ops);
    if (op === "+") {
      if (v < 2) return null;
      const a = ri(r, 1, v - 1);
      return `${f(a)} + ${f(v - a)}`;
    }
    if (v + 1 > max) return null;
    const a = ri(r, v + 1, max);
    return `${f(a)} − ${f(a - v)}`;
  };
  const answer = make(n) ?? `${f(n - 1)} + 1`;
  const wrong: string[] = [];
  for (const d of r.shuffle(diffs)) {
    const w = make(n + d);
    if (w && !wrong.includes(w) && w !== answer) wrong.push(w);
  }
  return { ask: T("ask.equals", { n: f(n) }), answer, wrong, way: T("way.eachMeteor", { n: f(n) }) };
}

function balance(r: Random, mixed: boolean): Spec {
  if (!mixed) {
    const s = ri(r, 6, 20);
    const a = ri(r, 1, s - 1);
    const c = ri(r, 1, s - 1);
    const show = chance(r) ? `${a} + ${s - a} = □ + ${c}` : `${a} + ${s - a} = ${c} + □`;
    return num(T("ask.balance"), show, s - c, around(r, s - c, 1, 0, [s, s + c]), T("way.balance", { expr: `${a} + ${s - a}`, v: s }));
  }
  if (chance(r)) {
    const a = ri(r, 8, 20);
    const d = ri(r, 3, a - 1);
    const c = ri(r, 1, d - 1);
    return num(T("ask.balance"), `${a} − ${a - d} = □ + ${c}`, d - c, around(r, d - c, 1, 0, [d, d + c]), T("way.balance", { expr: `${a} − ${a - d}`, v: d }));
  }
  const s = ri(r, 4, 15);
  const a = ri(r, 1, s - 1);
  const c = ri(r, s + 1, 20);
  return num(T("ask.balance"), `${a} + ${s - a} = ${c} − □`, c - s, around(r, c - s, 1, 0, [s, c + s]), T("way.balance", { expr: `${a} + ${s - a}`, v: s }));
}

/** One number moves, the other has to make up for it: 38 + 7 = 40 + □, 52 − 9 = 53 − □. */
function compensate(r: Random, big: boolean): Spec {
  const a = big ? ri(r, 101, 989) : ri(r, 12, 89);
  const k = pick(r, [1, 2, 3, -1, -2, -3]);
  if (chance(r)) {
    const b = big ? ri(r, 12, 99) : ri(r, 4, 9);
    if (b - k <= 0) return compensate(r, big);
    return num(T("ask.balance"), `${f(a)} + ${f(b)} = ${f(a + k)} + □`, b - k, around(r, b - k, 1, 0, [b, b + k]), T("way.compensate"));
  }
  const b = big ? ri(r, 12, 99) : ri(r, 3, 9);
  if (b + k <= 0 || b >= a) return compensate(r, big);
  return num(T("ask.balance"), `${f(a)} − ${f(b)} = ${f(a + k)} − □`, b + k, around(r, b + k, 1, 0, [b, b - k]), T("way.compensate"));
}

function mulBalance(r: Random, grade: 2 | 3): Spec {
  const tables = grade === 2 ? [2, 3, 4, 5, 10] : [2, 3, 4, 5, 6, 7, 8, 9];
  switch (ri(r, 0, grade === 2 ? 2 : 3)) {
    case 0: {
      if (grade === 3) {
        // 36 ÷ 4 = 18 ÷ □
        const d = pick(r, [2, 4, 6, 8]);
        const q = ri(r, 2, 9);
        return num(T("ask.balance"), `${d * q} ÷ ${d} = ${(d * q) / 2} ÷ □`, d / 2, around(r, d / 2, 1, 1, [d, d * 2]), T("way.divHalf"));
      }
      const b = pick(r, tables);
      const n = ri(r, 2, 5);
      return num(T("ask.balance"), `${Array(n).fill(b).join(" + ")} = □ × ${b}`, n, around(r, n, 1, 1, [n * b, b]), T("way.repeat", { b }));
    }
    case 1: {
      const a = ri(r, 2, 10);
      const b = pick(r, tables);
      return num(T("ask.balance"), `${a} × ${b} = ${b} × □`, a, around(r, a, 1, 1, [b, a * b]), T("way.turnAround"));
    }
    default: {
      const a = pick(r, [2, 3, 4, 5]);
      const b = pick(r, [2, 4, 6, 8, 10]);
      if (chance(r)) return num(T("ask.balance"), `${a} × ${b} = ${2 * a} × □`, b / 2, around(r, b / 2, 1, 1, [b, 2 * b]), T("way.doubleHalf"));
      return num(T("ask.balance"), `${2 * a} × ${b / 2} = ${a} × □`, b, around(r, b, 1, 1, [b / 2, b / 4]), T("way.doubleHalf"));
    }
  }
}

/** Compare without working the sums out: one number up, another down. */
function sameSide(r: Random, big: boolean): Spec {
  const u = big ? 100 : 1;
  if (!big && chance(r)) {
    const m = ri(r, 200, 900);
    const s = ri(r, 21, 98);
    const s2 = chance(r, 0.25) ? s : s + pick(r, [-9, -1, 1, 9]);
    return cmp(`${m} − ${s}  ○  ${m} − ${s2}`, m - s, m - s2, T("way.subtractMore"));
  }
  const a = big ? ri(r, 10, 50) * u : ri(r, 100, 900);
  const b = big ? ri(r, 10, 40) * u : ri(r, 12, 98);
  const k = ri(r, 0, 3) * u;
  const k2 = chance(r, 0.3) ? k : ri(r, 0, 3) * u;
  return cmp(`${f(a)} + ${f(b)}  ○  ${f(a - k)} + ${f(b + k2)}`, a + b, a - k + b + k2, T("way.changes"));
}

function scaleBalance(r: Random): Spec {
  const pairs: [number, number][] = [
    [25, 4],
    [50, 2],
    [5, 2],
    [15, 2],
    [35, 2],
    [45, 2],
    [20, 5],
    [125, 8],
  ];
  const [a, s] = pick(r, pairs);
  const b = s * ri(r, 2, 12);
  if (chance(r)) return num(T("ask.balance"), `${a} × ${b} = ${a * s} × □`, b / s, around(r, b / s, 1, 1, [b * s, b - s]), T("way.scale", { s }));
  return num(T("ask.balance"), `${a * s} × ${b / s} = ${a} × □`, b, around(r, b, s, 1, [b / s / s, b / s]), T("way.scale", { s }));
}

function distribute(r: Random, grade: 4 | 5): Spec {
  const a = ri(r, 3, grade === 4 ? 9 : 12);
  if (grade === 4) {
    const b = ri(r, 21, 99);
    if (b % 10 === 0) return distribute(r, grade);
    const tens = b - (b % 10);
    if (b % 10 >= 7 && chance(r)) {
      const up = tens + 10;
      return num(T("ask.missing"), `${a} × ${b} = ${a} × ${up} − ${a} × □`, up - b, around(r, up - b, 1, 1, [b % 10, a * (up - b)]), T("way.splitDown", { b, x: up, y: up - b }));
    }
    return num(T("ask.missing"), `${a} × ${b} = ${a} × ${tens} + ${a} × □`, b % 10, around(r, b % 10, 1, 1, [a * (b % 10), tens / 10]), T("way.split", { b, x: tens, y: b % 10 }));
  }
  const b = ri(r, 1, 5) * 10;
  const c = ri(r, 1, 9);
  switch (ri(r, 0, 2)) {
    case 0:
      return num(T("ask.missing"), `${a} × (${b} + ${c}) = ${a} × ${b} + ${a} × □`, c, around(r, c, 1, 1, [a * c, b + c]), T("way.distribute"));
    case 1:
      return num(T("ask.missing"), `${a} × ${b} + ${a} × ${c} = ${a} × □`, b + c, around(r, b + c, 1, 1, [b * c, a * (b + c)]), T("way.distribute"));
    default: {
      const up = ri(r, 2, 10) * 10;
      const e = ri(r, 1, 3);
      return num(T("ask.missing"), `${a} × ${up - e} = ${a} × ${up} − ${a} × □`, e, around(r, e, 1, 1, [up - e, a * e]), T("way.distribute"));
    }
  }
}

/** If two sides are equal, they stay equal when the same is done to both (5.2.1). */
function conserve(r: Random): Spec {
  const a = ri(r, 10, 60);
  const b = ri(r, 5, 40);
  const c = ri(r, 5, a + b - 5);
  const d = a + b - c;
  const k = ri(r, 2, 9);
  const fact = `${a} + ${b} = ${c} + ${d}`;
  if (chance(r) || d - k <= 0)
    return num(T("ask.ifThen", { fact }), `${a} + ${b} + ${k} = ${c} + □`, d + k, around(r, d + k, 1, 0, [k, d, d - k]), T("way.conserve"));
  return num(T("ask.ifThen", { fact }), `${a} + ${b} − ${k} = ${c} + □`, d - k, around(r, d - k, 1, 0, [k, d, d + k]), T("way.conserve"));
}

function properties(r: Random): Spec {
  switch (ri(r, 0, 2)) {
    case 0: {
      const [b, c] = pick(r, [
        [25, 75],
        [36, 64],
        [45, 55],
        [18, 82],
        [130, 70],
      ]);
      const a = ri(r, 11, 99);
      return num(T("ask.missing"), `(${a} + ${b}) + ${c} = ${a} + (□ + ${c})`, b, around(r, b, 1, 1, [a, c, b + c]), T("way.regroup"));
    }
    case 1: {
      const [a, c] = pick(r, [
        [4, 25],
        [2, 50],
        [5, 20],
        [8, 125],
      ]);
      const b = ri(r, 11, 49);
      return num(T("ask.missing"), `${a} × ${b} × ${c} = ${b} × (${a} × □)`, c, around(r, c, 1, 1, [a, b, a * c]), T("way.regroup"));
    }
    default: {
      const [a, b, c] = [ri(r, 11, 99), ri(r, 11, 99), ri(r, 11, 99)];
      if (a === b || b === c) return properties(r);
      return num(T("ask.missing"), `${a} + ${b} + ${c} = ${c} + □ + ${a}`, b, around(r, b, 1, 1, [a, c, a + c]), T("way.regroup"));
    }
  }
}

/** Equivalent algebraic expressions (6.2). */
function exprValue(r: Random): Spec {
  const a = ri(r, 2, 9);
  const v = ri(r, 2, 9);
  const b = ri(r, 1, 20);
  if (chance(r)) {
    const c = a * v + ri(r, 1, 20);
    return num(T("ask.valueAt", { v }), `${c} − ${a}x`, c - a * v, around(r, c - a * v, 1, 0, [c - (a * 10 + v), c - a - v]), T("way.substitute"));
  }
  return num(T("ask.valueAt", { v }), lin(a, b), a * v + b, around(r, a * v + b, 1, 0, [a * 10 + v + b, a + v + b]), T("way.substitute"));
}

function exprEquiv(r: Random): Spec {
  const a = ri(r, 2, 9);
  const b = ri(r, 2, 9);
  const c = ri(r, 2, 9);
  switch (ri(r, 0, 3)) {
    case 0:
      return num(T("ask.missing"), `${a}(x + ${b}) = ${a}x + □`, a * b, around(r, a * b, 1, 1, [b, a + b]), T("way.likeTerms"));
    case 1:
      return num(T("ask.missing"), `${a}(x − ${b}) = ${a}x − □`, a * b, around(r, a * b, 1, 1, [b, a + b]), T("way.likeTerms"));
    case 2:
      return num(T("ask.missing"), `${a}x + ${b}x = □x`, a + b, around(r, a + b, 1, 1, [a * b]), T("way.likeTerms"));
    default:
      return num(T("ask.missing"), `${a}x + ${b} + ${c}x = □x + ${b}`, a + c, around(r, a + c, 1, 1, [a + b + c, a * c]), T("way.likeTerms"));
  }
}

function exprPick(r: Random): Spec {
  const a = ri(r, 2, 6);
  const b = ri(r, 2, 6);
  const c = ri(r, 1, 9);
  if (chance(r)) {
    const answer = lin(a * b, a * c);
    const wrong = [lin(a * b, c), lin(a + b, a * c), lin(a * b, a + c), lin(a * b, a * c + 1)].filter((w) => w !== answer);
    return { ask: T("ask.sameAs"), show: `${a}(${lin(b, c)})`, answer, wrong: [...new Set(wrong)], way: T("way.likeTerms") };
  }
  const d = ri(r, 1, 12);
  if (c === d) return exprPick(r);
  const answer = lin(a + b, c - d);
  const wrong = [lin(a + b, c + d), lin(a + b, d - c), `${f(a + b + c - d)}x`, lin(a * b, c - d)].filter((w) => w !== answer);
  return { ask: T("ask.sameAs"), show: `${lin(a, c)} + ${b}x − ${d}`, answer, wrong: [...new Set(wrong)], way: T("way.likeTerms") };
}

// Inequalities (7).
type Rel = "<" | ">" | "≤" | "≥";
const FLIP: Record<Rel, Rel> = { "<": ">", ">": "<", "≤": "≥", "≥": "≤" };
const holds = (v: number, rel: Rel, t: number) => (rel === "<" ? v < t : rel === ">" ? v > t : rel === "≤" ? v <= t : v >= t);

function inequality(r: Random, level: 1 | 2 | 3): Spec {
  for (;;) {
    const rel = pick(r, ["<", ">", "≤", "≥"] as const);
    const a = level === 3 ? pick(r, [-5, -4, -3, -2, 2, 3, 4, 5]) : ri(r, 1, 5);
    const t = ri(r, -6, 9);
    const b = level === 1 && a === 1 ? ri(r, 1, 9) : ri(r, -9, 9);
    // a·x + b rel a·t + b: the solution is x rel' t.
    const c = a * t + b;
    const solRel = a < 0 ? FLIP[rel] : rel;
    const show = `${lin(a, b)} ${rel} ${f(c)}`;
    if (level === 1) {
      const sat = (v: number) => holds(v, solRel, t);
      const cands = [t - 3, t - 2, t - 1, t, t + 1, t + 2, t + 3];
      const yes = cands.filter(sat);
      const no = r.shuffle(cands.filter((v) => !sat(v)));
      if (!yes.length || no.length < 3) continue;
      // The edge itself is the likeliest mistake when it does not count.
      const answer = pick(r, yes);
      const wrong = (no.includes(t) ? [t, ...no.filter((v) => v !== t)] : no).map(f);
      return { ask: T("ask.ineqWhich"), show, answer: f(answer), wrong, way: T("way.ineqSolve") };
    }
    if (level === 2) {
      // Largest integer for < and ≤, smallest for > and ≥.
      const upper = solRel === "<" || solRel === "≤";
      const ans = solRel === "<" ? t - 1 : solRel === ">" ? t + 1 : t;
      const edge = solRel === "<" || solRel === ">" ? t : upper ? t + 1 : t - 1;
      return num(T(upper ? "ask.ineqMax" : "ask.ineqMin"), show, ans, around(r, ans, 1, -99, [edge, -ans]), T("way.ineqSolve"));
    }
    if (t === 0) continue;
    const answer = `x ${solRel} ${f(t)}`;
    const wrong = [`x ${FLIP[solRel]} ${f(t)}`, `x ${solRel} ${f(-t)}`, `x ${FLIP[solRel]} ${f(-t)}`];
    return { ask: T("ask.ineqSet"), show, answer, wrong, way: T("way.flip") };
  }
}

// Lines (8).
function lines(r: Random, level: 1 | 2 | 3): Spec {
  for (;;) {
    const a = ri(r, -5, 5);
    const b = ri(r, -8, 8);
    if (a === 0 || b === 0 || Math.abs(a) === Math.abs(b)) continue;
    const pt = (x: number, y: number) => `(${f(x)}, ${f(y)})`;
    if (level === 1) {
      const x = ri(r, -3, 4);
      const y = a * x + b;
      if (x === y) continue;
      const wrong = [pt(y, x), pt(x, y + 1), pt(x, a * x - b), pt(x, y - 1)].filter((w) => w !== pt(x, y));
      return { ask: T("ask.through"), show: `y = ${lin(a, b)}`, answer: pt(x, y), wrong: [...new Set(wrong)], way: T("way.substitute") };
    }
    if (level === 2) {
      const x0 = ri(r, 0, 1);
      const xs = [x0, x0 + 1, x0 + 2];
      const fits = (p: number, q: number) => xs.every((x) => p * x + q === a * x + b);
      const cands: [number, number][] = [
        [b, a],
        [a, b + a],
        [a + 1, b - 1],
        [-a, b],
        [a, -b],
      ];
      const wrong = [...new Set(cands.filter(([p, q]) => p !== 0 && !fits(p, q)).map(([p, q]) => `y = ${lin(p, q)}`))];
      return {
        ask: T("ask.whichRule"),
        board: { kind: "table", head: ["x", "y"], rows: xs.map((x) => ({ cells: [x, a * x + b] })) },
        answer: `y = ${lin(a, b)}`,
        wrong,
        way: T("way.ruleTable"),
      };
    }
    const b2 = ri(r, -8, 8);
    if (b2 === b || b2 === 0) continue;
    if (chance(r)) {
      const answer = `y = ${lin(a, b2)}`;
      const wrong = [...new Set([`y = ${lin(-a, b)}`, `y = ${lin(a + 1, b2)}`, `y = ${lin(b2, a)}`, `y = ${lin(-a, b2)}`, `y = ${lin(a - 1, b)}`])].filter((w) => w !== answer);
      return { ask: T("ask.parallel"), show: `y = ${lin(a, b)}`, answer, wrong, way: T("way.slopeIntercept") };
    }
    const c = pick(r, [a + 1, a - 1, -a].filter((v) => v !== 0 && v !== a));
    const wrong = [...new Set([`y = ${lin(a, b2)}`, `y = ${lin(c, -b)}`, `y = ${lin(b, c)}`, `y = ${lin(c, b2)}`])].filter((w) => w !== `y = ${lin(c, b)}`);
    return { ask: T("ask.sameIntercept"), show: `y = ${lin(a, b)}`, answer: `y = ${lin(c, b)}`, wrong, way: T("way.slopeIntercept") };
  }
}

// ———————————————————————————————————————— pyra: estimation

const roundTo = (n: number, to: number) => Math.round(n / to) * to;

/** An estimate: no wrong meteor may be as near the exact result as the estimate is. */
function estimate(show: string, est: number, exact: number, wrong: number[], way: Text): Spec {
  const d = Math.abs(est - exact);
  return num(T("ask.estimate"), show, est, wrong.filter((w) => Math.abs(w - exact) > d + 1e-9), way);
}

/** A sum or difference, each number rounded first; only where that gives the rounded exact result. */
function estimateSum(r: Random, lo: number, hi: number, to: number, subtract = true): Spec {
  for (;;) {
    const a = ri(r, lo, hi);
    const b = ri(r, lo, hi);
    const minus = subtract && chance(r, 0.4);
    const [x, y] = minus ? [Math.max(a, b), Math.min(a, b)] : [a, b];
    const unit = (v: number) => (v % to) / to;
    if (x % to === 0 || y % to === 0 || [x, y].some((v) => Math.abs(unit(v) - 0.5) < 0.15)) continue;
    const [rx, ry] = [roundTo(x, to), roundTo(y, to)];
    const est = minus ? rx - ry : rx + ry;
    const exact = minus ? x - y : x + y;
    if (est <= 0 || est !== roundTo(exact, to) || Math.abs((exact % to) / to - 0.5) < 0.2) continue;
    return estimate(
      `${f(x)} ${minus ? "−" : "+"} ${f(y)} ≈ ?`,
      est,
      exact,
      around(r, est, to, to, []),
      T(to === 10 ? "way.roundTens" : to === 100 ? "way.roundHundreds" : "way.roundThousands", { a: f(x), ra: f(rx), b: f(y), rb: f(ry) }),
    );
  }
}

function versus(r: Random, grade: 1 | 2, ten: boolean): Spec {
  if (ten) {
    const a = ri(r, 1, 9);
    const b = chance(r, 0.25) ? 10 - a : ri(r, 1, 9);
    return cmp(`${a} + ${b}  ○  10`, a + b, 10, T("way.makeTen", { a, k: 10 - a, b }));
  }
  if (chance(r, 0.6)) {
    const t = grade === 1 ? pick(r, [10, 15, 20]) : pick(r, [50, 60, 70, 80, 90, 100]);
    const s = Math.min(t + ri(r, -3, 3) * (grade === 1 ? 1 : 2), grade === 1 ? 20 : 100);
    const a = grade === 1 ? ri(r, Math.max(1, s - 9), Math.min(s - 1, 12)) : ri(r, 11, s - 11);
    return cmp(`${a} + ${s - a}  ○  ${t}`, s, t, T(grade === 1 ? "way.computeThen" : "way.tensFirst", { t }));
  }
  const t = grade === 1 ? pick(r, [5, 10]) : pick(r, [20, 30, 40, 50]);
  const d = Math.max(0, t + ri(r, -3, 3) * (grade === 1 ? 1 : 2));
  const a = grade === 1 ? ri(r, d + 1, 20) : ri(r, d + 11, 99);
  return cmp(`${a} − ${a - d}  ○  ${t}`, d, t, T(grade === 1 ? "way.computeThen" : "way.tensFirst", { t }));
}

function biggest(r: Random, grade: 1 | 2 | 5): Spec {
  for (;;) {
    const exprs: { label: string; v: number }[] = [];
    for (let i = 0; i < 4; i++) {
      if (grade === 1) {
        const a = ri(r, 2, 10);
        const b = ri(r, 1, 9);
        exprs.push({ label: `${a} + ${b}`, v: a + b });
      } else if (grade === 2) {
        const a = pick(r, [2, 3, 4, 5, 10]);
        const b = ri(r, 2, 9);
        exprs.push({ label: `${a} × ${b}`, v: a * b });
      } else {
        const a = ri(r, 12, 89);
        const b = ri(r, 12, 89);
        exprs.push({ label: `${a} × ${b}`, v: a * b });
      }
    }
    const vs = exprs.map((e) => e.v).sort((p, q) => q - p);
    if (new Set(vs).size < 4 || new Set(exprs.map((e) => e.label)).size < 4) continue;
    if (grade === 5 && vs[0] < vs[1] * 1.1) continue;
    const best = exprs.find((e) => e.v === vs[0])!;
    return {
      ask: T("ask.biggest"),
      answer: best.label,
      wrong: exprs.filter((e) => e !== best).sort((p, q) => q.v - p.v).map((e) => e.label),
      way: T(grade === 1 ? "way.eachSum" : grade === 2 ? "way.eachProduct" : "way.roundEach"),
    };
  }
}

function sumVsSum(r: Random): Spec {
  const b = ri(r, 1, 9);
  const a = ri(r, 1, 10);
  const c = chance(r, 0.25) ? a : ri(r, 1, 10);
  if (chance(r, 0.6)) return cmp(`${a} + ${b}  ○  ${c} + ${b}`, a + b, c + b, T("way.sameAddend", { b }));
  const d = ri(r, 1, 9);
  return cmp(`${a} + ${b}  ○  ${c} + ${d}`, a + b, c + d, T("way.computeBoth"));
}

function mulVersus(r: Random): Spec {
  const t = [2, 3, 4, 5, 10];
  const a = pick(r, t);
  const b = ri(r, 2, 9);
  if (chance(r, 0.25)) return cmp(`${a} × ${b}  ○  ${b} × ${a}`, a * b, a * b, T("way.turnAround"));
  for (let tries = 0; tries < 60; tries++) {
    const c = pick(r, t);
    const d = ri(r, 2, 9);
    if (Math.abs(a * b - c * d) <= 8 && (c !== a || d !== b)) return cmp(`${a} × ${b}  ○  ${c} × ${d}`, a * b, c * d, T("way.computeBoth"));
  }
  return cmp(`${a} × ${b}  ○  ${b} × ${a}`, a * b, a * b, T("way.turnAround"));
}

function estimateMul(r: Random, grade: 3 | 4): Spec {
  const near = () => ri(r, 1, 9) * 10 + pick(r, [1, 2, 8, 9]);
  const a = near();
  const ra = roundTo(a, 10);
  if (grade === 3) {
    const b = ri(r, 2, 9);
    const est = ra * b;
    return estimate(`${a} × ${b} ≈ ?`, est, a * b, around(r, est, b * 10, 10, [ra + b, est * 10]), T("way.roundMul", { a, ra, b }));
  }
  const b = near();
  const rb = roundTo(b, 10);
  const est = ra * rb;
  return estimate(`${a} × ${b} ≈ ?`, est, a * b, around(r, est, ra * 10, 10, [est * 10, est / 10]), T("way.roundBoth", { a, ra, b, rb }));
}

function estimateDiv(r: Random): Spec {
  const d = ri(r, 2, 9);
  const q0 = chance(r) ? ri(r, 2, 9) * 10 : ri(r, 1, 9) * 100;
  const m = q0 * d;
  const n = m + pick(r, [-1, 1]) * ri(r, 1, Math.min(d * 2, 9));
  const step = q0 >= 100 ? 100 : 10;
  return estimate(`${f(n)} ÷ ${d} ≈ ?`, q0, n / d, around(r, q0, step, step, [q0 * 10, q0 / 10]), T("way.friendly", { n: f(n), m: f(m), d }));
}

function estimateBig(r: Random): Spec {
  const k = ri(r, 2, 9);
  const a = k * 1000 + pick(r, [-1, 1]) * ri(r, 5, 80);
  const b = ri(r, 2, 9);
  const est = k * 1000 * b;
  return estimate(`${f(a)} × ${b} ≈ ?`, est, a * b, around(r, est, 1000 * b, 1000, [est / 10, est * 10]), T("way.roundBig", { a: f(a), ra: f(k * 1000) }));
}

function digits(r: Random): Spec {
  const a = ri(r, 12, 999);
  const b = ri(r, 12, 999);
  const n = String(a * b).length;
  return num(T("ask.digits"), `${a} × ${b}`, n, around(r, n, 1, 2, [n + 1, n - 1]), T("way.digits"));
}

const dec = (whole: number, r: Random) => Math.round((whole + pick(r, [-1, 1]) * ri(r, 1, 2) / 10) * 10) / 10;

function estimateDecimal(r: Random): Spec {
  for (;;) {
    const a0 = ri(r, 2, 9);
    const b0 = ri(r, 2, 9);
    const [a, b] = [dec(a0, r), dec(b0, r)];
    const est = a0 * b0;
    if (Math.abs(a * b - est) >= Math.min(a0, b0) / 2) continue;
    return estimate(`${f(a)} × ${f(b)} ≈ ?`, est, a * b, around(r, est, Math.min(a0, b0), 1, [est * 10, est / 10, a0 + b0]), T("way.nearWhole"));
  }
}

function estimatePercent(r: Random): Spec {
  const [p, base] = pick(r, [
    [50, 2],
    [25, 4],
    [10, 10],
    [20, 5],
    [75, 4],
  ] as const);
  const n0 = base * ri(r, 3, 40) * (chance(r) ? 10 : 1);
  if (n0 < 40) return estimatePercent(r);
  const n = n0 + pick(r, [-1, 1]) * ri(r, 1, 3);
  const q = p + pick(r, [-2, -1, 1, 2]);
  const ans = (n0 * p) / 100;
  return num(T("ask.pctOf", { n: f(n), p: q }), undefined, ans, around(r, ans, ans / 5 >= 1 ? Math.round(ans / 5) : 1, 1, [ans * 2, ans / 2, ans * 10, n0 - ans]), T("way.percentNear", { p }));
}

function estimateQuotient(r: Random): Spec {
  if (chance(r, 0.35)) {
    const n = ri(r, 3, 20) * 4;
    const half = n / 2;
    return estimate(`${f(0.49)} × ${n} ≈ ?`, half, 0.49 * n, around(r, half, 2, 1, [n * 2, half / 10, n]), T("way.nearHalf"));
  }
  for (;;) {
    const b0 = ri(r, 2, 9);
    const q = ri(r, 2, 12);
    const [a, b] = [dec(b0 * q, r), dec(b0, r)];
    if (Math.abs(a / b - q) >= 0.4) continue;
    return estimate(`${f(a)} ÷ ${f(b)} ≈ ?`, q, a / b, around(r, q, 1, 1, [q * 10, b0 * q - b0]), T("way.nearWhole"));
  }
}

function estimateSigned(r: Random): Spec {
  for (;;) {
    const a = dec(ri(r, 1, 9), r) * (chance(r) ? 1 : -1);
    const b = dec(ri(r, 1, 9), r) * (chance(r) ? 1 : -1);
    const times = chance(r, 0.4);
    const [ra, rb] = [Math.round(a), Math.round(b)];
    const est = times ? ra * rb : ra + rb;
    const exact = times ? a * b : a + b;
    if (Math.abs(exact - est) > (times ? 0.45 : 0.45) || est === 0) continue;
    return estimate(
      `${f(a)} ${times ? "×" : "+"} ${fo(b)} ≈ ?`,
      est,
      exact,
      around(r, est, 1, -999, [-est, times ? -est + 1 : ra - rb]),
      T("way.nearWhole"),
    );
  }
}

const BENCH: Record<string, string> = { "-1": "−1", "-0.5": "−½", "0": "0", "0.5": "½", "1": "1", "1.5": "1½", "2": "2" };
function estimateFractions(r: Random): Spec {
  for (;;) {
    const part = (): [number, number, number] => {
      const b = pick(r, [0.5, 1, 1]);
      for (;;) {
        const q = ri(r, 5, 15);
        const p = Math.round(b * q) + pick(r, [-1, 1]);
        if (p > 0 && p !== q && Math.abs(p / q - b) <= 0.12 && gcd(p, q) === 1) return [p, q, b];
      }
    };
    const [p1, q1, b1] = part();
    const [p2, q2, b2] = part();
    const neg = chance(r, 0.4);
    const sum = neg ? b2 - b1 : b1 + b2;
    const exact = neg ? p2 / q2 - p1 / q1 : p1 / q1 + p2 / q2;
    if (Math.abs(exact - sum) > 0.2 || BENCH[String(sum)] === undefined) continue;
    const others = Object.keys(BENCH)
      .map(Number)
      .filter((v) => v !== sum)
      .sort((x, y) => Math.abs(x - sum) - Math.abs(y - sum));
    return {
      ask: T("ask.estimate"),
      show: neg ? `−${p1}/${q1} + ${p2}/${q2} ≈ ?` : `${p1}/${q1} + ${p2}/${q2} ≈ ?`,
      answer: BENCH[String(sum)],
      wrong: r.shuffle(others.slice(0, 2)).concat(others.slice(2, 4)).map((v) => BENCH[String(v)]),
      way: T("way.benchmark"),
    };
  }
}

function estimateProportion(r: Random): Spec {
  const n = ri(r, 2, 5);
  const k = ri(r, 2, 5);
  const p0 = ri(r, 2, 15) * 5;
  const p = p0 + pick(r, [-2, -1, 1, 2]);
  const ans = p0 * k;
  const item = pick(r, ["pen", "notebook", "book", "ball"]);
  return num(
    T("ask.proportion", { n, m: n * k, p, item: T(`item.${item}`) }),
    undefined,
    ans,
    around(r, ans, p0, 1, [p0 * n * k, ans + p0]),
    T("way.proportion", { k }),
  );
}

function sqrtBetween(r: Random): Spec {
  for (;;) {
    const n = ri(r, 3, 200);
    const k = Math.floor(Math.sqrt(n));
    if (k * k === n) continue;
    const label = (x: number) => `${x}–${x + 1}`;
    const h = Math.floor(n / 2);
    const wrong = [label(k + 1), label(k - 1), ...(h !== k && h < 40 ? [label(h)] : []), label(k + 2)].filter((w) => !w.startsWith("0–"));
    return { ask: T("ask.sqrtBetween"), show: `√${n}`, answer: label(k), wrong, way: T("way.squares", { n, lo: k * k, hi: (k + 1) * (k + 1) }) };
  }
}

function sqrtNear(r: Random): Spec {
  for (;;) {
    const h = ri(r, 4, 24) / 2;
    const n = Math.round(h * h) + pick(r, [-1, 0, 1]);
    const s = Math.sqrt(n);
    if (Number.isInteger(s) || Math.abs(s - h) > 0.1) continue;
    return num(T("ask.sqrtNear"), `√${n} ≈ ?`, h, around(r, h, 0.5, 1, []), T("way.squaresNear"));
  }
}

function sciEstimate(r: Random): Spec {
  for (;;) {
    const a0 = ri(r, 1, 4);
    const b0 = ri(r, 2, 4);
    if (a0 * b0 >= 10) continue;
    const a = dec(a0, r);
    const b = dec(b0, r);
    if (a < 1 || b < 1) continue;
    const p = ri(r, 2, 6);
    const q = ri(r, 2, 6);
    const c = a0 * b0;
    const label = (m: number, e: number) => `${f(m)} × 10${sup(e)}`;
    return {
      ask: T("ask.estimate"),
      show: `(${f(a)} × 10${sup(p)}) × (${f(b)} × 10${sup(q)}) ≈ ?`,
      answer: label(c, p + q),
      wrong: [...new Set([label(c, p * q), label(c, p + q + 1), label(a0 + b0, p + q), label(c, p + q - 1), label(c, p + q + 2)])].filter((w) => w !== label(c, p + q)),
      way: T("way.sci"),
    };
  }
}

// ———————————————————————————————————————— luna: number reasoning

function nearDouble(r: Random): Spec {
  const a = ri(r, 2, 9);
  const up = chance(r);
  const ans = up ? 2 * a + 1 : 2 * a - 1;
  return num(T("ask.ifThen", { fact: `${a} + ${a} = ${2 * a}` }), `${a} + ${up ? a + 1 : a - 1} = □`, ans, around(r, ans, 1, 0, [2 * a, up ? 2 * a - 1 : 2 * a + 1]), T("way.nearDouble", { a, d: 2 * a }));
}

function makeTen(r: Random): Spec {
  const a = ri(r, 6, 9);
  const k = 10 - a;
  const b = ri(r, k + 1, 9);
  return num(T("ask.makeTen"), `${a} + ${b} = ${a} + ${k} + □`, b - k, around(r, b - k, 1, 0, [k, b]), T("way.makeTenSplit", { a, k, b }));
}

function shift(r: Random): Spec {
  const a = ri(r, 2, 9);
  const b = ri(r, 2, 9);
  const c = a + b;
  const v = pick(r, [
    { show: `${a + 1} + ${b}`, v: c + 1 },
    { show: `${a} + ${b - 1}`, v: c - 1 },
    { show: `${a + 1} + ${b - 1}`, v: c },
    { show: `${a + 2} + ${b}`, v: c + 2 },
    { show: `${a} + ${b + 1}`, v: c + 1 },
  ]);
  return num(T("ask.ifThen", { fact: `${a} + ${b} = ${c}` }), `${v.show} = □`, v.v, around(r, v.v, 1, 0, [c, c + 1, c - 1]), T("way.shift"));
}

function familyBig(r: Random): Spec {
  const a = ri(r, 11, 60);
  const b = ri(r, 5, 39);
  const c = a + b;
  return num(T("ask.ifThen", { fact: `${a} + ${b} = ${c}` }), `${c} − ${b} = □`, a, around(r, a, 10, 0, [c + b, b]), T("way.family", { a, b, c }));
}

function mulFamily(r: Random): Spec {
  const a = pick(r, [2, 3, 4, 5, 10]);
  const b = ri(r, 2, 10);
  const p = a * b;
  const [d, ans] = chance(r) ? [a, b] : [b, a];
  return num(T("ask.ifThen", { fact: `${a} × ${b} = ${p}` }), `${p} ÷ ${d} = □`, ans, around(r, ans, 1, 1, [p - d, d]), T("way.mulFamily", { a, b, p }));
}

function oneMoreGroup(r: Random): Spec {
  const a = pick(r, [2, 3, 4, 5, 10]);
  const b = ri(r, 3, 9);
  const p = a * b;
  const v = pick(r, [
    { show: `${a} × ${b + 1}`, v: p + a, err: p + b },
    { show: `${a} × ${b - 1}`, v: p - a, err: p - b },
    { show: `${a + 1} × ${b}`, v: p + b, err: p + a },
  ]);
  return num(T("ask.ifThen", { fact: `${a} × ${b} = ${p}` }), `${v.show} = □`, v.v, around(r, v.v, 1, 0, [p, v.err, p + 1]), T("way.oneMoreGroup", { p }));
}

function parityPick(r: Random): Spec {
  const even = chance(r);
  const make = (e: boolean) => {
    const n = ri(r, 50, 499) * 2 + (e ? 0 : 1);
    return n;
  };
  const answer = make(even);
  const wrong = [make(!even), make(!even), make(!even)].filter((v, i, s) => s.indexOf(v) === i);
  return { ask: T(even ? "ask.whichEven" : "ask.whichOdd"), answer: f(answer), wrong: wrong.map(f), way: T("way.lastDigit") };
}

/** "The sum of … can be which?": the parity is enough. */
function paritySum(r: Random, three: boolean): Spec {
  const kinds: [string, boolean][] = three
    ? [
        ["ooo", false],
        ["ooe", true],
        ["oooo", true],
        ["eeo", false],
      ]
    : [
        ["oo", true],
        ["ee", true],
        ["oe", false],
      ];
  const [kind, even] = pick(r, kinds);
  const make = (e: boolean) => ri(r, 10, 300) * 2 + (e ? 0 : 1);
  const answer = make(even);
  const wrong = [...new Set([make(!even), make(!even), make(!even), make(!even)])];
  return { ask: T(`ask.sum.${kind}`), answer: f(answer), wrong: wrong.map(f), way: T("way.pairUp") };
}

function remainder(r: Random): Spec {
  const d = ri(r, 3, 9);
  const q = ri(r, 2, 11);
  const rem = chance(r, 0.12) ? 0 : ri(r, 1, d - 1);
  const n = d * q + rem;
  return num(T("ask.remainder"), `${n} ÷ ${d}`, rem, around(r, rem, 1, 0, [q, d - rem]).filter((v) => v < d + 3), T("way.remainder", { n, d }));
}

function divChange(r: Random): Spec {
  const d = pick(r, [2, 4, 6, 8]);
  const q = ri(r, 3, 25);
  const n = d * q;
  const v = pick(r, [
    { show: `${n} ÷ ${d / 2}`, v: 2 * q },
    { show: `${2 * n} ÷ ${d}`, v: 2 * q },
    { show: `${n * 10} ÷ ${d}`, v: 10 * q },
    ...(q % 2 === 0 ? [{ show: `${n} ÷ ${2 * d}`, v: q / 2 }] : []),
  ]);
  return num(T("ask.ifThen", { fact: `${n} ÷ ${d} = ${q}` }), `${v.show} = □`, v.v, around(r, v.v, 1, 1, [q, v.v === 2 * q ? q / 2 : 2 * q]), T("way.divChange"));
}

function dividend(r: Random): Spec {
  const d = ri(r, 3, 9);
  if (chance(r, 0.25)) return num(T("ask.maxRemainder", { d }), undefined, d - 1, around(r, d - 1, 1, 1, [d, d - 2]), T("way.maxRemainder"));
  const q = ri(r, 5, 30);
  const rem = ri(r, 1, d - 1);
  const n = d * q + rem;
  return num(T("ask.dividend", { d, q, r: rem }), undefined, n, around(r, n, 1, 1, [d * q, d * q - rem, n + d]), T("way.dividend"));
}

const step = (k: string, vars?: Text["vars"]) => T(`flow.${k}`, vars);
function flow(r: Random, level: 1 | 2 | 3): Spec {
  if (level === 1) {
    for (;;) {
      const n = ri(r, 2, 12);
      const k = ri(r, 2, 6);
      const m = ri(r, 1, 20);
      const add = chance(r);
      const first = chance(r);
      const out = first ? (add ? n * k + m : n * k - m) : add ? (n + m) * k : (n - m) * k;
      if (out <= 0) continue;
      const opStep = add ? step("add", { k: m }) : step("sub", { k: m });
      const steps = first ? [step("start", { n }), step("mul", { k }), opStep, step("print")] : [step("start", { n }), opStep, step("mul", { k }), step("print")];
      const swapped = first ? (add ? (n + m) * k : (n - m) * k) : add ? n * k + m : n * k - m;
      return num(T("ask.flowOut"), undefined, out, around(r, out, 1, 0, [swapped]), T("way.trace"), { kind: "flow", steps });
    }
  }
  if (level === 2) {
    const n = ri(r, 3, 40);
    const times = ri(r, 2, 3);
    const go = (v: number) => (v % 2 === 0 ? v / 2 : 3 * v + 1);
    const seq = [n];
    for (let i = 0; i < times + 1; i++) seq.push(go(seq[seq.length - 1]));
    const out = seq[times];
    return num(
      T("ask.flowOut"),
      undefined,
      out,
      around(r, out, 1, 1, [seq[times - 1], seq[times + 1], n % 2 === 0 ? 3 * n + 1 : n / 2]),
      T("way.trace"),
      { kind: "flow", steps: [step("start", { n }), step("collatz"), step("repeat", { k: times }), step("print")] },
    );
  }
  const n = ri(r, 2, 7);
  const k = ri(r, 2, 3);
  const lim = ri(r, 30, 150);
  let v = n;
  let loops = 0;
  while (v < lim) {
    v *= k;
    loops++;
  }
  if (loops < 2) return flow(r, level);
  const steps = [step("start", { n }), step("whileLess", { l: lim, k }), step("print")];
  if (chance(r)) return num(T("ask.flowOut"), undefined, v, around(r, v, 1, 1, [v / k, v * k, lim]), T("way.trace"), { kind: "flow", steps });
  return num(T("ask.flowCount"), undefined, loops, around(r, loops, 1, 1, [loops + 1, loops - 1]), T("way.trace"), { kind: "flow", steps });
}

const RULES = [2, 3, 4, 5, 6, 9, 10] as const;
const divides = (d: number, n: number) => n % d === 0;
function divisibleBy(r: Random): Spec {
  const d = pick(r, RULES);
  const yes = d * ri(r, Math.ceil(100 / d), Math.floor(9999 / d));
  const no: number[] = [];
  for (let tries = 0; no.length < 3 && tries < 200; tries++) {
    const v = yes + pick(r, [-1, 1, 2, -2, 3, 10, -10, d === 3 || d === 9 ? 1 : 5]) * (tries % 3 === 0 ? 1 : ri(r, 1, 3));
    if (v > 0 && !divides(d, v) && !no.includes(v)) no.push(v);
  }
  return { ask: T("ask.divisibleBy", { d }), answer: f(yes), wrong: no.map(f), way: T(`way.rule${d}`) };
}

function digitFor(r: Random): Spec {
  for (;;) {
    const d = pick(r, [3, 9, 4, 6]);
    const ds = [ri(r, 1, 9), ri(r, 0, 9), ri(r, 0, 9), ri(r, 0, 9)];
    const at = d === 4 ? 2 : ri(r, 1, 3);
    const value = (x: number) => Number(ds.map((v, i) => (i === at ? x : v)).join(""));
    const valid = [...Array(10).keys()].filter((x) => divides(d, value(x)));
    const invalid = r.shuffle([...Array(10).keys()].filter((x) => !divides(d, value(x))));
    if (!valid.length || invalid.length < 3) continue;
    const answer = pick(r, valid);
    const shown = ds.map((v, i) => (i === at ? "□" : String(v))).join("");
    return { ask: T("ask.digitFor", { d }), show: shown, answer: String(answer), wrong: invalid.slice(0, 4).map(String), way: T(`way.rule${d}`) };
  }
}

function divisibleBoth(r: Random): Spec {
  const [a, b] = pick(r, [
    [2, 3],
    [3, 5],
    [4, 9],
    [2, 9],
    [3, 4],
    [5, 9],
    [4, 5],
  ] as const);
  const l = (a * b) / gcd(a, b);
  const yes = l * ri(r, Math.ceil(100 / l), Math.floor(2000 / l));
  const onlyA = () => {
    for (;;) {
      const v = a * ri(r, Math.ceil(100 / a), Math.floor(2000 / a));
      if (!divides(b, v)) return v;
    }
  };
  const onlyB = () => {
    for (;;) {
      const v = b * ri(r, Math.ceil(100 / b), Math.floor(2000 / b));
      if (!divides(a, v)) return v;
    }
  };
  const wrong = [...new Set([onlyA(), onlyB(), onlyA(), onlyB()])];
  return { ask: T("ask.divisibleBoth", { a, b }), answer: f(yes), wrong: wrong.map(f), way: T("way.both", { a, b }) };
}

function consecutive(r: Random, level: 1 | 2 | 3): Spec {
  if (level === 1) {
    const n = ri(r, 5, 60);
    const s = 3 * n;
    return num(T("ask.consec3"), undefined, s, around(r, s, 1, 3, [s + 1, s - 1, s + 2, s - 2]).filter((v) => v % 3 !== 0), T("way.consec3"));
  }
  if (level === 2) {
    const n = ri(r, 6, 60);
    switch (ri(r, 0, 2)) {
      case 0:
        return num(T("ask.consec3Mid", { s: 3 * n }), undefined, n, around(r, n, 1, 1, [n - 1, n + 1]), T("way.consec3"));
      case 1:
        return num(T("ask.consec5Max", { s: 5 * n }), undefined, n + 2, around(r, n + 2, 1, 1, [n, n + 4]), T("way.consec5"));
      default: {
        const e = 2 * ri(r, 3, 40);
        return num(T("ask.even2Min", { s: 2 * e + 2 }), undefined, e, around(r, e, 2, 2, [e + 1, e + 2, e - 1]), T("way.even2"));
      }
    }
  }
  switch (ri(r, 0, 2)) {
    case 0: {
      const p = (2 * ri(r, 1, 7) + 1) * (2 * ri(r, 1, 7) + 1);
      return { ask: T("ask.oddProduct"), answer: f(p), wrong: [p + 1, p - 1, p + 3, p + 5].map(f), way: T("way.oddTimesOdd") };
    }
    case 1: {
      const n = ri(r, 3, 15);
      const p = n * (n + 1);
      return { ask: T("ask.consecProduct"), answer: f(p), wrong: [p + 1, p - 1, p + 3, p - 3].map(f), way: T("way.consecProduct") };
    }
    default: {
      const n = ri(r, 1, 40);
      const s = 4 * n + 6;
      return { ask: T("ask.consec4"), answer: f(s), wrong: [s + 2, s - 2, s + 1, s - 1].map(f), way: T("way.consec4") };
    }
  }
}

function irrational(r: Random): Spec {
  const nonSquare = () => {
    for (;;) {
      const n = ri(r, 2, 60);
      if (!Number.isInteger(Math.sqrt(n))) return `√${n}`;
    }
  };
  const rationals = () =>
    r.shuffle([`√${ri(r, 2, 9) ** 2}`, f(ri(r, 1, 9) / 4 + ri(r, 0, 2)), `${ri(r, 1, 4)}/${ri(r, 5, 9)}`, `−√${ri(r, 1, 6) ** 2}`, `0,${ri(r, 1, 9)}${ri(r, 1, 9)}`]);
  if (chance(r)) {
    const wrong = [...new Set(rationals())].slice(0, 4);
    return { ask: T("ask.whichIrrational"), answer: nonSquare(), wrong, way: T("way.irrational") };
  }
  const wrong = [...new Set([nonSquare(), "π", nonSquare(), nonSquare()])];
  return { ask: T("ask.whichRational"), answer: rationals()[0], wrong, way: T("way.irrational") };
}

function sqrtCount(r: Random): Spec {
  for (;;) {
    const a = ri(r, 2, 60);
    const b = ri(r, a + 3, 160);
    if ([a, b].some((v) => Number.isInteger(Math.sqrt(v)))) continue;
    const n = Math.floor(Math.sqrt(b)) - Math.floor(Math.sqrt(a));
    if (n < 1 || n > 7) continue;
    return num(T("ask.sqrtCount"), `√${a}  …  √${b}`, n, around(r, n, 1, 0, [n + 1, n - 1]), T("way.squaresBetween"));
  }
}

function sqrtOps(r: Random): Spec {
  const s = pick(r, [2, 3, 5, 6, 7]);
  const x = ri(r, 1, 4);
  const y = ri(r, 1, 4);
  switch (ri(r, 0, 2)) {
    case 0: {
      if (x === y && x === 1) return sqrtOps(r);
      return num(T("ask.missing"), `√${s * x * x} × √${s * y * y} = □`, s * x * y, around(r, s * x * y, 1, 1, [x * y, s * (x + y)]), T("way.sqrtRules"));
    }
    case 1: {
      const k = ri(r, 2, 6);
      return num(T("ask.missing"), `√${s * k * k} ÷ √${s} = □`, k, around(r, k, 1, 1, [k * k, s]), T("way.sqrtRules"));
    }
    default: {
      const a = ri(r, 2, 4);
      const b = ri(r, 1, 3);
      return num(T("ask.missing"), `√${s * a * a} + √${s * b * b} = □√${s}`, a + b, around(r, a + b, 1, 1, [a * a + b * b, a * b]), T("way.sqrtRules"));
    }
  }
}

// ———————————————————————————————————————— nova: data and chance

const THINGS = ["star", "planet", "rocket", "comet", "moon", "satellite"] as const;
const thing = (id: string) => T(`thing.${id}`);
/** k rows of things with distinct counts. */
function rows(r: Random, k: number, lo: number, hi: number, by = 1): { name: Text; n: number }[] {
  const names = r.shuffle(THINGS).slice(0, k);
  const counts = r.shuffle([...Array(Math.floor((hi - lo) / by) + 1).keys()].map((i) => lo + i * by)).slice(0, k);
  return names.map((id, i) => ({ name: thing(id), n: counts[i] }));
}
const boardOf = (rs: { name: Text; n: number }[], tally: boolean): Board =>
  tally ? { kind: "tally", rows: rs } : { kind: "table", head: [T("word.thing"), T("word.count")], rows: rs.map((x) => ({ name: x.name, cells: [x.n] })) };

function most(r: Random, k: number, lo: number, hi: number, tally: boolean, by = 1): Spec {
  const rs = rows(r, k, lo, hi, by);
  const least = chance(r);
  const sorted = [...rs].sort((a, b) => (least ? a.n - b.n : b.n - a.n));
  return {
    ask: T(least ? "ask.least" : "ask.most"),
    board: boardOf(rs, tally),
    answer: sorted[0].name,
    wrong: sorted.slice(1).map((x) => x.name),
    way: T(tally ? "way.countRows" : "way.readTable"),
  };
}

function difference(r: Random, lo: number, hi: number, tally: boolean, by = 1, k = 2): Spec {
  const rs = rows(r, k, lo, hi, by);
  const [x, y] = rs[0].n > rs[1].n ? [rs[0], rs[1]] : [rs[1], rs[0]];
  const d = x.n - y.n;
  return num(T("ask.diff", { a: x.name, b: y.name }), undefined, d, around(r, d, by, 1, [x.n, y.n, x.n + y.n]), T(tally ? "way.matchUp" : "way.subtractRows"), boardOf(rs, tally));
}

function total(r: Random, k: number, lo: number, hi: number, tally: boolean): Spec {
  const rs = rows(r, k, lo, hi);
  if (chance(r, 0.4) && k >= 3) {
    const s = rs[0].n + rs[1].n;
    return num(T("ask.total2", { a: rs[0].name, b: rs[1].name }), undefined, s, around(r, s, 1, 1, [s + rs[2].n]), T("way.addRows"), boardOf(rs, tally));
  }
  const s = rs.reduce((a, x) => a + x.n, 0);
  return num(T("ask.total"), undefined, s, around(r, s, 1, 1, [s - rs[k - 1].n]), T("way.addRows"), boardOf(rs, tally));
}

function spread(r: Random, tally: boolean, lo: number, hi: number): Spec {
  const rs = rows(r, 4, lo, hi);
  const ns = rs.map((x) => x.n);
  const d = Math.max(...ns) - Math.min(...ns);
  return num(T("ask.mostMinusLeast"), undefined, d, around(r, d, 1, 1, [Math.max(...ns), Math.max(...ns) + Math.min(...ns)]), T("way.mostMinusLeast"), boardOf(rs, tally));
}

function timesAs(r: Random): Spec {
  const names = r.shuffle(THINGS).slice(0, 3);
  const b = ri(r, 2, 12) * 2;
  const k = ri(r, 2, 5);
  const third = ri(r, 3, 40);
  const rs = r.shuffle([
    { name: thing(names[0]), n: b * k },
    { name: thing(names[1]), n: b },
    { name: thing(names[2]), n: third },
  ]);
  return num(T("ask.timesAs", { a: thing(names[0]), b: thing(names[1]) }), undefined, k, around(r, k, 1, 2, [b * k - b]).filter((v) => v < 20), T("way.timesAs"), boardOf(rs, false));
}

function twoDays(r: Random): Spec {
  for (;;) {
    const names = r.shuffle(THINGS).slice(0, 4);
    const rs = names.map((id) => ({ name: thing(id), cells: [ri(r, 10, 60), ri(r, 10, 60)] }));
    const board: Board = { kind: "table", head: [T("word.thing"), T("word.day1"), T("word.day2")], rows: rs };
    if (chance(r)) {
      const row = pick(r, rs);
      const s = row.cells[0] + row.cells[1];
      return num(T("ask.rowTotal", { a: row.name }), undefined, s, around(r, s, 1, 1, [Math.abs(row.cells[0] - row.cells[1]), s + 10]), T("way.addRows"), board);
    }
    const ch = rs.map((x) => Math.abs(x.cells[0] - x.cells[1]));
    const sorted = [...rs].sort((a, b) => Math.abs(b.cells[0] - b.cells[1]) - Math.abs(a.cells[0] - a.cells[1]));
    if (new Set(ch).size < 4) continue;
    return { ask: T("ask.mostChange"), board, answer: sorted[0].name, wrong: sorted.slice(1).map((x) => x.name), way: T("way.mostChange") };
  }
}

const color = (b: Ball) => T(`color.${b}`);
const WORDS = { impossible: T("word.impossible"), possible: T("word.possible"), certain: T("word.certain") };
type Word = keyof typeof WORDS;
const wordSpec = (ask: Text, w: Word, way: Text, board?: Board): Spec => ({
  ask,
  board,
  answer: WORDS[w],
  wrong: (Object.keys(WORDS) as Word[]).filter((k) => k !== w).map((k) => WORDS[k]),
  way,
});

function bagWord(r: Random): Spec {
  const [c1, c2] = r.shuffle(BALLS);
  const kind = pick(r, ["certain", "impossible", "possible"] as Word[]);
  const one = kind === "certain" || (kind === "impossible" && chance(r));
  const balls = one ? [{ ball: c1, n: ri(r, 3, 7) }] : [
    { ball: c1, n: ri(r, 2, 5) },
    { ball: c2, n: ri(r, 2, 5) },
  ];
  const asked = kind === "impossible" ? r.shuffle(BALLS.filter((b) => !balls.some((x) => x.ball === b)))[0] : kind === "certain" ? c1 : pick(r, [c1, c2]);
  return wordSpec(T("ask.drawWord", { color: color(asked) }), kind, T("way.bagLook"), { kind: "bag", bags: [{ balls }] });
}

const DIE_EVENTS: [string, Word][] = [
  ["seven", "impossible"],
  ["zero", "impossible"],
  ["overSix", "impossible"],
  ["upToSix", "certain"],
  ["aboveZero", "certain"],
  ["even", "possible"],
  ["three", "possible"],
  ["odd", "possible"],
  ["underFive", "possible"],
];
function dieWord(r: Random): Spec {
  const [id, w] = pick(r, DIE_EVENTS);
  return wordSpec(T("ask.dieWord", { event: T(`event.${id}`) }), w, T("way.dieFaces"));
}

type CardEvent = { id: string; k?: number; holds: (n: number) => boolean };
function cardEvent(r: Random): CardEvent {
  const k = ri(r, 3, 15);
  return pick(r, [
    { id: "even", holds: (n: number) => n % 2 === 0 },
    { id: "odd", holds: (n: number) => n % 2 === 1 },
    { id: "over", k, holds: (n: number) => n > k },
    { id: "under", k, holds: (n: number) => n < k },
    { id: "multipleOf3", holds: (n: number) => n % 3 === 0 },
  ]);
}
const cardText = (e: CardEvent) => T(`card.${e.id}`, e.k === undefined ? undefined : { k: e.k });

/** Number cards face down; is drawing one with a property impossible, possible or certain? */
function cardWord(r: Random): Spec {
  for (;;) {
    const cards = [...new Set(dataList(r, ri(r, 3, 5), 1, 20))].sort((a, b) => a - b);
    const e = cardEvent(r);
    const yes = cards.filter(e.holds).length;
    const w: Word = yes === 0 ? "impossible" : yes === cards.length ? "certain" : "possible";
    if (w === "possible" && chance(r, 0.5)) continue;
    return wordSpec(T("ask.cardWord", { event: cardText(e) }), w, T("way.cardLook"), { kind: "list", values: cards });
  }
}

/** Cards 1 to N: the chance of a property, as a fraction. */
function cardChance(r: Random): Spec {
  for (;;) {
    const n = ri(r, 5, 12);
    const cards = [...Array(n).keys()].map((i) => i + 1);
    const e = cardEvent(r);
    const yes = cards.filter(e.holds).length;
    if (yes === 0 || yes === n) continue;
    const answer = frac(yes, n);
    const wrong = [...new Set([frac(n - yes, n), ...(yes < n - yes ? [`${yes}/${n - yes}`] : []), frac(yes, n + 1), frac(Math.max(1, yes - 1), n), `1/${n}`])].filter((w) => w !== answer);
    if (wrong.length < 3) continue;
    return { ask: T("ask.cardChance", { event: cardText(e) }), board: { kind: "list", values: cards }, answer, wrong, way: T("way.favourableCards") };
  }
}

const PCT = ["%0", "%50", "%100"];
function chancePercent(r: Random): Spec {
  const cases: { ask: Text; v: string; board?: Board }[] = [];
  const [c1, c2] = r.shuffle(BALLS);
  const n = ri(r, 2, 6);
  cases.push(
    { ask: T("ask.chanceCoin"), v: "%50" },
    { ask: T("ask.chanceDie", { event: T("event.seven") }), v: "%0" },
    { ask: T("ask.chanceDie", { event: T("event.upToSix") }), v: "%100" },
    { ask: T("ask.chanceDie", { event: T("event.zero") }), v: "%0" },
    { ask: T("ask.chanceDie", { event: T("event.aboveZero") }), v: "%100" },
    { ask: T("ask.chanceDraw", { color: color(c1) }), v: "%100", board: { kind: "bag", bags: [{ balls: [{ ball: c1, n }] }] } },
    { ask: T("ask.chanceDraw", { color: color(c2) }), v: "%0", board: { kind: "bag", bags: [{ balls: [{ ball: c1, n }] }] } },
    {
      ask: T("ask.chanceDraw", { color: color(c1) }),
      v: "%50",
      board: {
        kind: "bag",
        bags: [
          {
            balls: [
              { ball: c1, n },
              { ball: c2, n },
            ],
          },
        ],
      },
    },
  );
  const c = pick(r, cases);
  return { ask: c.ask, board: c.board, answer: c.v, wrong: PCT.filter((p) => p !== c.v), way: T("way.chancePct") };
}

function likeliest(r: Random): Spec {
  const cs = r.shuffle(BALLS).slice(0, 3);
  const ns = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 3);
  const balls = cs.map((ball, i) => ({ ball, n: ns[i] }));
  const least = chance(r);
  const sorted = [...balls].sort((a, b) => (least ? a.n - b.n : b.n - a.n));
  return {
    ask: T(least ? "ask.leastLikely" : "ask.mostLikely"),
    board: { kind: "bag", bags: [{ balls }] },
    answer: color(sorted[0].ball),
    wrong: sorted.slice(1).map((b) => color(b.ball)),
    way: T(least ? "way.fewestBalls" : "way.mostBalls"),
  };
}

const RANGE = ["%0", "< %50", "%50", "> %50", "%100"];
function chanceRange(r: Random): Spec {
  const cs = r.shuffle(BALLS).slice(0, 3);
  const k = ri(r, 1, 3);
  const balls = cs.slice(0, k).map((ball) => ({ ball, n: ri(r, 1, 6) }));
  const asked = chance(r, 0.15) ? cs[2] : pick(r, cs.slice(0, k));
  const t = balls.reduce((a, b) => a + b.n, 0);
  const n = balls.find((b) => b.ball === asked)?.n ?? 0;
  const v = n === 0 ? "%0" : n === t ? "%100" : 2 * n === t ? "%50" : 2 * n < t ? "< %50" : "> %50";
  const i = RANGE.indexOf(v);
  const wrong = RANGE.filter((x) => x !== v).sort((a, b) => Math.abs(RANGE.indexOf(a) - i) - Math.abs(RANGE.indexOf(b) - i));
  return { ask: T("ask.chanceDraw", { color: color(asked) }), board: { kind: "bag", bags: [{ balls }] }, answer: v, wrong, way: T("way.halfBag") };
}

function dataList(r: Random, n: number, lo: number, hi: number): number[] {
  return [...Array(n)].map(() => ri(r, lo, hi));
}

function modeRange(r: Random): Spec {
  for (;;) {
    const vs = dataList(r, 7, 1, 20);
    const counts = new Map<number, number>();
    for (const v of vs) counts.set(v, (counts.get(v) ?? 0) + 1);
    const top = Math.max(...counts.values());
    const modes = [...counts].filter(([, c]) => c === top).map(([v]) => v);
    const max = Math.max(...vs);
    const min = Math.min(...vs);
    if (chance(r)) {
      if (top < 2 || modes.length > 1) continue;
      const m = modes[0];
      const others = r.shuffle([...counts.keys()].filter((v) => v !== m));
      return num(T("ask.mode"), undefined, m, [top, ...others].filter((v) => v !== m), T("way.mode"), { kind: "list", values: vs });
    }
    const d = max - min;
    if (d < 3) continue;
    return num(T("ask.range"), undefined, d, around(r, d, 1, 1, [max, min, max + min]), T("way.range"), { kind: "list", values: vs });
  }
}

function median(r: Random): Spec {
  for (;;) {
    const n = pick(r, [5, 7]);
    const vs = r.shuffle([...new Set(dataList(r, n + 3, 1, 40))]).slice(0, n);
    if (vs.length < n) continue;
    const sorted = [...vs].sort((a, b) => a - b);
    const m = sorted[(n - 1) / 2];
    const naive = vs[(n - 1) / 2];
    if (naive === m) continue;
    const mean = vs.reduce((a, b) => a + b, 0) / n;
    return num(T("ask.median"), undefined, m, around(r, m, 1, 1, [naive, Math.round(mean), sorted[(n - 1) / 2 + 1]]), T("way.median"), { kind: "list", values: vs });
  }
}

function mean(r: Random): Spec {
  for (;;) {
    const n = pick(r, [4, 5]);
    const vs = dataList(r, n, 2, 30);
    const s = vs.reduce((a, b) => a + b, 0);
    if (s % n !== 0) continue;
    const m = s / n;
    const sorted = [...vs].sort((a, b) => a - b);
    const med = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    return num(T("ask.mean"), undefined, m, around(r, m, 1, 1, [s, med]), T("way.mean"), { kind: "list", values: vs });
  }
}

const DIE_CHANCE: [string, number, number][] = [
  ["even", 3, 6],
  ["odd", 3, 6],
  ["prime", 3, 6],
  ["overFour", 2, 6],
  ["multipleOf3", 2, 6],
  ["six", 1, 6],
  ["upToFour", 4, 6],
  ["notSix", 5, 6],
  ["overTwo", 4, 6],
];
const FRACS = ["1/2", "1/3", "1/6", "2/3", "5/6", "1/4"];
function dieChance(r: Random): Spec {
  const [id, n, d] = pick(r, DIE_CHANCE);
  const answer = frac(n, d);
  return { ask: T("ask.dieChance", { event: T(`event.${id}`) }), answer, wrong: r.shuffle(FRACS.filter((x) => x !== answer)), way: T("way.favourable") };
}

function bagChance(r: Random, complement: boolean): Spec {
  for (;;) {
    const cs = r.shuffle(BALLS).slice(0, ri(r, 2, 3));
    const balls = cs.map((ball) => ({ ball, n: ri(r, 1, 6) }));
    const t = balls.reduce((a, b) => a + b.n, 0);
    const asked = pick(r, balls);
    const n = complement ? t - asked.n : asked.n;
    const answer = frac(n, t);
    const wrong = [...new Set([frac(t - n, t), n < t - n ? frac(n, t - n) : `${n}/${t + 1}`, frac(Math.max(1, n - 1), t), frac(n, t + 1), `1/${t}`])].filter((w) => w !== answer);
    if (wrong.length < 3) continue;
    return {
      ask: T(complement ? "ask.bagNotChance" : "ask.bagChance", { color: color(asked.ball) }),
      board: { kind: "bag", bags: [{ balls }] },
      answer,
      wrong,
      way: T(complement ? "way.complement" : "way.favourable2"),
    };
  }
}

const EXPERIMENTS: [string, number, number[]][] = [
  ["twoCoins", 4, [2, 3, 6]],
  ["threeCoins", 8, [6, 4, 9]],
  ["coinDie", 12, [8, 6, 7]],
  ["twoDice", 36, [12, 18, 11]],
  ["letterDigit", 6, [5, 3, 9]],
  ["dieCard", 18, [9, 12, 15]],
];
function sampleSpace(r: Random): Spec {
  if (chance(r, 0.45)) {
    const a = ri(r, 2, 6);
    const b = ri(r, 2, 6);
    const c = chance(r, 0.4) ? ri(r, 2, 4) : 1;
    const n = a * b * c;
    return num(c > 1 ? T("ask.space.menu", { a, b, c }) : T("ask.space.outfit", { a, b }), undefined, n, around(r, n, 1, 1, [a + b + (c > 1 ? c : 0), n + a]), T("way.sampleSpace"));
  }
  const [id, n, errs] = pick(r, EXPERIMENTS);
  return num(T(`ask.space.${id}`), undefined, n, around(r, n, 1, 1, errs), T("way.sampleSpace"));
}

function percentChance(r: Random): Spec {
  for (;;) {
    const t = pick(r, [4, 5, 10, 20, 25]);
    const n = ri(r, 1, t - 1);
    const [c1, c2] = r.shuffle(BALLS);
    const p = (100 * n) / t;
    const wrong = [...new Set([100 - p, n, Math.round((100 * n) / (t - n))].filter((v) => v !== p && v <= 100 && v >= 0))].map((v) => `%${v}`);
    const near = [p + 10, p - 10, p + 5].filter((v) => v > 0 && v < 100).map((v) => `%${v}`);
    const all = [...new Set([...wrong, ...near])].filter((w) => w !== `%${p}`);
    if (all.length < 3) continue;
    return {
      ask: T("ask.chancePctOf", { color: color(c1) }),
      board: {
        kind: "bag",
        bags: [
          {
            balls: [
              { ball: c1, n },
              { ball: c2, n: t - n },
            ],
          },
        ],
      },
      answer: `%${p}`,
      wrong: all,
      way: T("way.favourablePct"),
    };
  }
}

function compareBags(r: Random): Spec {
  for (;;) {
    const [c1, c2] = r.shuffle(BALLS);
    const a = [ri(r, 1, 7), ri(r, 1, 7)];
    const b = [ri(r, 1, 7), ri(r, 1, 7)];
    const pa = a[0] / (a[0] + a[1]);
    const pb = b[0] / (b[0] + b[1]);
    // Most of the time the bag with more of the colour is not the likelier one.
    const tricky = (a[0] > b[0] && pa < pb) || (b[0] > a[0] && pb < pa);
    if (!tricky && chance(r, 0.6) && Math.abs(pa - pb) > 1e-9) continue;
    const answer: Label = Math.abs(pa - pb) < 1e-9 ? T("word.equal") : pa > pb ? "A" : "B";
    const wrong: Label[] = (["A", "B", T("word.equal")] as Label[]).filter((x) => JSON.stringify(x) !== JSON.stringify(answer));
    const bag = (name: string, [x, y]: number[]) => ({
      name,
      balls: [
        { ball: c1, n: x },
        { ball: c2, n: y },
      ],
    });
    return { ask: T("ask.compareBags", { color: color(c1) }), board: { kind: "bag", bags: [bag("A", a), bag("B", b)] }, answer, wrong, way: T("way.compareRatios") };
  }
}

function addBalls(r: Random): Spec {
  for (;;) {
    const red = ri(r, 1, 5);
    const blue = ri(r, 1, 8);
    const bag: Board = {
      kind: "bag",
      bags: [
        {
          balls: [
            { ball: "red", n: red },
            { ball: "blue", n: blue },
          ],
        },
      ],
    };
    if (chance(r) && blue > red) {
      const m = blue - red;
      return num(T("ask.addRed"), undefined, m, around(r, m, 1, 1, [blue, m + red]), T("way.addBalls"), bag);
    }
    const k = ri(r, 2, 5);
    const m = red * k - red - blue;
    if (m < 1 || m > 20) continue;
    return num(T("ask.addBlue", { q: k }), undefined, m, around(r, m, 1, 1, [red * k, k, red * k - red]), T("way.addBalls"), bag);
  }
}

// ———————————————————————————————————————— the menu

type Levels = [Maker[], Maker[], Maker[]];
type Menu = Record<Topic, Levels>;

const MENU: Record<number, Menu> = {
  1: {
    terra: [
      [(r) => missing(r, { lo: 3, hi: 10, forms: ["a+□", "□+a"], count: true })],
      [(r) => missing(r, { lo: 11, hi: 20, forms: ["a+□", "□+a"], count: true }), (r) => missing(r, { lo: 5, hi: 10, forms: ["c−□"], count: true })],
      [family, (r) => missing(r, { lo: 11, hi: 20, forms: ["c−□", "□−a"], count: true })],
    ],
    aqua: [[(r) => equals(r, ri(r, 4, 10), 10, ["+", "−"], [1, -1, 2, -2, 3])], [(r) => balance(r, false)], [(r) => balance(r, true)]],
    pyra: [[(r) => versus(r, 1, true)], [(r) => versus(r, 1, false)], [(r) => biggest(r, 1), sumVsSum]],
    luna: [[nearDouble], [makeTen], [shift]],
    nova: [[(r) => most(r, 3, 1, 9, true)], [(r) => difference(r, 1, 10, true)], [(r) => total(r, 3, 1, 7, true)]],
  },
  2: {
    terra: [
      [(r) => missing(r, { lo: 10, hi: 50, forms: ["a+□", "□+a", "c−□", "□−a"] })],
      [(r) => missing(r, { lo: 30, hi: 100, forms: ["a+□", "□+a", "c−□", "□−a"] })],
      [(r) => mulMissing(r, { tables: [2, 3, 4, 5, 10], max: 10 })],
    ],
    aqua: [[(r) => equals(r, ri(r, 20, 50), 60, ["+", "−"], [1, -1, 10, -10, 2])], [(r) => compensate(r, false)], [(r) => mulBalance(r, 2)]],
    pyra: [[(r) => estimateSum(r, 11, 49, 10)], [(r) => versus(r, 2, false)], [mulVersus, (r) => biggest(r, 2)]],
    luna: [[familyBig], [mulFamily], [oneMoreGroup]],
    nova: [[(r) => most(r, 4, 3, 15, true)], [(r) => difference(r, 4, 15, true)], [(r) => spread(r, true, 2, 15), (r) => total(r, 3, 4, 12, true)]],
  },
  3: {
    terra: [
      [(r) => missing(r, { lo: 100, hi: 1000, step: 10, forms: ["a+□", "□+a", "c−□", "□−a"] })],
      [(r) => mulMissing(r, { tables: [2, 3, 4, 5, 6, 7, 8, 9, 10], max: 10 })],
      [(r) => machine(r, 2)],
    ],
    aqua: [[(r) => sameSide(r, false)], [(r) => compensate(r, true)], [(r) => mulBalance(r, 3)]],
    pyra: [[(r) => estimateSum(r, 101, 899, 10)], [(r) => estimateSum(r, 101, 899, 100)], [(r) => estimateMul(r, 3)]],
    luna: [[parityPick], [(r) => paritySum(r, false)], [(r) => paritySum(r, true)]],
    nova: [[(r) => most(r, 4, 2, 20, false, 5)], [(r) => difference(r, 3, 20, false, 5, 3)], [timesAs]],
  },
  4: {
    terra: [
      [(r) => missing(r, { lo: 1000, hi: 9900, step: 100, forms: ["a+□", "□+a", "c−□", "□−a"] })],
      [(r) => mulMissing(r, { tables: [], max: 9, zeros: true })],
      [(r) => machine(r, 3)],
    ],
    aqua: [[(r) => sameSide(r, true)], [scaleBalance], [(r) => distribute(r, 4)]],
    pyra: [[(r) => estimateSum(r, 1001, 8999, 100)], [(r) => estimateMul(r, 4)], [estimateDiv]],
    luna: [[remainder], [divChange], [dividend]],
    nova: [[bagWord], [dieWord, cardWord], [twoDays]],
  },
  5: {
    terra: [[orderMissing], [parenMissing], [orderValue]],
    aqua: [[conserve], [properties], [(r) => distribute(r, 5)]],
    pyra: [[estimateBig], [digits], [(r) => biggest(r, 5)]],
    luna: [[(r) => flow(r, 1)], [(r) => flow(r, 2)], [(r) => flow(r, 3)]],
    nova: [[chancePercent], [likeliest], [chanceRange]],
  },
  6: {
    terra: [[(r) => think(r, 1)], [(r) => think(r, 2)], [(r) => think(r, 3)]],
    aqua: [[exprValue], [exprEquiv], [exprPick]],
    pyra: [[estimateDecimal], [estimatePercent], [estimateQuotient]],
    luna: [[divisibleBy], [digitFor], [divisibleBoth]],
    nova: [[modeRange], [median], [mean]],
  },
  7: {
    terra: [[(r) => equation(r, 1)], [(r) => equation(r, 2)], [(r) => equation(r, 3)]],
    aqua: [[(r) => inequality(r, 1)], [(r) => inequality(r, 2)], [(r) => inequality(r, 3)]],
    pyra: [[estimateSigned], [estimateFractions], [estimateProportion]],
    luna: [[(r) => consecutive(r, 1)], [(r) => consecutive(r, 2)], [(r) => consecutive(r, 3)]],
    nova: [[dieChance, cardChance], [(r) => bagChance(r, false)], [sampleSpace, (r) => bagChance(r, true)]],
  },
  8: {
    terra: [[(r) => linear(r, 1)], [(r) => linear(r, 2)], [(r) => linear(r, 3)]],
    aqua: [[(r) => lines(r, 1)], [(r) => lines(r, 2)], [(r) => lines(r, 3)]],
    pyra: [[sqrtBetween], [sqrtNear], [sciEstimate]],
    luna: [[irrational], [sqrtCount], [sqrtOps]],
    nova: [[percentChance], [compareBags], [addBalls]],
  },
};

export function makers(grade: number, topic: Topic, tier: 0 | 1 | 2): Maker[] {
  const g = Math.min(8, Math.max(1, Math.round(grade)));
  return MENU[g][topic][tier];
}

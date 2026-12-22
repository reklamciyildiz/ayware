import type { Random } from "../random";
export type { Text } from "./kit";
import { choose, chooseLabels, f, fraction, gcd, isPrime, lcm, mixed, pick, pow, ri, round, T, type Text } from "./kit";

/**
 * Kumsal Koyu by grade (the 2024 programme, Türkiye Yüzyılı Maarif Modeli): the cove keeps its five stages and asks
 * the grade's own questions about numbers.
 *
 * - Kabuk Kümeleri: equal groups built shell by shell, then counted the grade's way: rhythmic counting (MAT.1.1.5),
 *   multiplication (2.2.4, 3.2.4), a fraction of the whole (4.1.10), the order of operations (5.2.2), prime factors
 *   (6.1.3), a rational part (7.1.4), a square as a power (8.1.1).
 * - Sayı Tahtası: five stones with the property among sixteen: counted on in steps (1-2), odd numbers and multiples
 *   (3.1.5, 3.2.3), equivalent fractions (4.1.7), fractions and decimals compared with 1/2 and 1 (5.1.3-4), divisibility
 *   and primes (6.1.2-3), rationals (7.1.1-3), perfect squares, irrationals and negative powers (8.1.1-3).
 * - Şifre Kasası and Hazine Rotası: a sequence's next term and a route of four by one rule (patterns, 1.1.6 to 6.2.2,
 *   integers and rationals in 7, powers in 8.1.1).
 * - Hazine Mührü: three problems of the grade (common multiples and divisors in 6.1.4, rationals and proportion in 7,
 *   decimals by powers of ten, a square's side and a square root's nearest whole number in 8.1.1-2).
 *
 * Every value is a label, written as the grade writes it; the right choice is a place among the choices.
 */
export interface Shells {
  /** Shells in a group, and the groups to build. */
  size: number;
  groups: number;
  count: Text;
  choices: string[];
  answer: number;
  right: Text;
  hint: Text;
}
export interface Board {
  stones: string[];
  /** The places of the five stones with the property. */
  targets: number[];
  ask: Text;
  hint: Text;
}
export interface Vault {
  sequence: string[];
  options: string[];
  answer: number;
  hint: Text;
}
export interface RouteNode {
  id: number;
  label: string;
  /** Its place among the four steps, or -1 for a stone off the route. */
  step: number;
  x: number;
  y: number;
}
export interface Route {
  nodes: RouteNode[];
  targets: string[];
  /** The rule from stone to stone, written as an operation: + 3, × 2. */
  op: string;
  hint: Text;
}
export interface SealQuestion {
  prompt: Text;
  choices: string[];
  answer: number;
  hint: Text;
  explanation: Text;
}
export interface Beach {
  shells: Shells;
  board: Board;
  vault: Vault;
  route: Route;
  seal: SealQuestion[];
}

type D = 0 | 1 | 2;
const B = (key: string, vars?: Text["vars"]) => T(`beach.${key}`, vars);

// ———————————————————————————————————————— Kabuk Kümeleri

/** n written as its prime factors with powers: 2³ × 3. */
export function primeForm(n: number): string {
  const parts: string[] = [];
  let rest = n;
  for (let p = 2; p <= rest; p++) {
    let e = 0;
    while (rest % p === 0) {
      rest /= p;
      e++;
    }
    if (e) parts.push(e === 1 ? `${p}` : pow(p, e));
  }
  return parts.join(" × ");
}

function shellsOf(r: Random, g: number, d: D): Shells {
  const total = (s: number, n: number) => s * n;
  const count = (key = "count", vars?: Text["vars"]) => B(`sh.${key}`, vars);
  if (g <= 3) {
    const [s, n] =
      g === 1
        ? [[2, ri(r, 3, 5)], [5, ri(r, 2, 4)], [2, ri(r, 6, 10)]][d]
        : g === 2
          ? [[pick(r, [2, 5, 10]), ri(r, 2, 5)], [pick(r, [3, 4]), ri(r, 3, 6)], [pick(r, [3, 4, 5]), ri(r, 6, 10)]][d]
          : [[ri(r, 6, 9), ri(r, 2, 5)], [ri(r, 6, 9), ri(r, 4, 9)], [ri(r, 10, 12), ri(r, 4, 8)]][d];
    const t = total(s, n);
    const c = choose(r, t, [t + s, t - s, t + 1, s + n], { min: 1 });
    // Grade 1 has no multiplication sign: the groups are added.
    const right = g === 1 ? B("sh.add.right", { e: Array(n).fill(s).join(" + "), n: t }) : B("sh.times.right", { g: n, s, n: t });
    return { size: s, groups: n, count: count(), ...c, right, hint: B(g === 1 ? "sh.add.hint" : "sh.times.hint", { s, g: n }) };
  }
  if (g === 4 || g === 7) {
    // A part of all the shells: a fraction of an amount (4.1.10), a rational one (7.1.4).
    const parts = (
      g === 4
        ? [[["1/2", 1, 2], ["1/3", 1, 3], ["1/4", 1, 4]], [["1/5", 1, 5], ["1/6", 1, 6], ["1/4", 1, 4]], [["3/4", 3, 4], ["2/3", 2, 3], ["3/5", 3, 5]]]
        : [[["0,25", 1, 4], ["0,5", 1, 2], ["0,75", 3, 4]], [["2/3", 2, 3], ["3/4", 3, 4], ["2/5", 2, 5]], [["1,5", 3, 2], ["1,25", 5, 4], ["2,5", 5, 2]]]
    )[d] as [string, number, number][];
    const [x, p, q] = pick(r, parts);
    let s = 0;
    let n = 0;
    do [s, n] = [ri(r, 4, 8), ri(r, 2, 6)];
    while ((s * n) % q !== 0);
    const t = s * n;
    const ans = (t * p) / q;
    const key = p > q ? "timesOf" : "part";
    const c = choose(r, ans, [t / q, t - ans, t, ans + p], { min: 1 });
    return { size: s, groups: n, count: count(key, { x }), ...c, right: B(`sh.${key}.right`, { t, x, n: ans }), hint: B(`sh.${key}.hint`, { g: n, s, x }) };
  }
  if (g === 5) {
    // Which operation gives the shells: the order of operations and brackets (5.2.2).
    const [s, n] = [ri(r, 4, 9), ri(r, 3, 6)];
    const a = ri(r, 2, Math.min(9, s - 1));
    const [kind, right, value, slips] =
      d === 0
        ? (["more", `${n} × ${s} + ${a}`, n * s + a, [`${n} × (${s} + ${a})`, `(${n} + ${a}) × ${s}`, `${n} + ${s} + ${a}`]] as const)
        : d === 1
          ? (["lost", `${n} × ${s} − ${a}`, n * s - a, [`${n} × (${s} − ${a})`, `(${n} − ${a}) × ${s}`, `${n} − ${a} + ${s}`]] as const)
          : (["each", `${n} × (${s} + ${a})`, n * (s + a), [`${n} × ${s} + ${a}`, `${n} × ${s} × ${a}`, `(${n} + ${a}) × ${s}`]] as const);
    const c = chooseLabels(r, right, [...slips]);
    return { size: s, groups: n, count: count(`expr.${kind}`, { a }), ...c, right: B("sh.expr.right", { e: right, n: value }), hint: B("sh.expr.hint") };
  }
  if (g === 6) {
    // The shells' prime factors (6.1.3).
    const [s, n] = pick(r, [
      [[4, 3], [6, 2], [4, 5], [6, 3], [9, 2], [10, 2]],
      [[6, 4], [8, 3], [9, 4], [10, 3], [12, 2], [6, 6]],
      [[8, 6], [9, 6], [12, 4], [10, 6], [12, 6], [8, 9]],
    ][d]);
    const t = s * n;
    const right = primeForm(t);
    const exps = right.split(" × ");
    // Slips: a factor that is not prime, a power off by one.
    const bump = (i: number, by: number) =>
      exps
        .map((p, j) => {
          if (j !== i) return p;
          const [base, e] = [parseInt(p, 10), p.length > String(parseInt(p, 10)).length ? "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(p.slice(-1)) : 1];
          const ne = e + by;
          return ne <= 0 ? "" : ne === 1 ? `${base}` : pow(base, ne);
        })
        .filter(Boolean)
        .join(" × ");
    const wrong = [`${n} × ${s}`, bump(0, 1), bump(exps.length - 1, 1), bump(0, -1), `2 × ${t / 2}`].filter((w) => w && w !== right);
    const c = chooseLabels(r, right, wrong);
    return { size: s, groups: n, count: count("primes"), ...c, right: B("sh.primes.right", { n: t, e: right }), hint: B("sh.primes.hint") };
  }
  // Grade 8: a square of shells, its count as a power (8.1.1).
  const s = pick(r, [[3, 4, 5], [6, 7, 8], [9, 10]][d]);
  const t = s * s;
  const right = pow(s, 2);
  const wrong = [pow(s, 3), 2 ** s !== t ? pow(2, s) : pow(s, 4), pow(2 * s, 2), pow(t, 2), `2 × ${s}`];
  const c = chooseLabels(r, right, wrong);
  return { size: s, groups: s, count: count("square"), ...c, right: B("sh.square.right", { s, n: t }), hint: B("sh.square.hint") };
}

// ———————————————————————————————————————— Sayı Tahtası

/** Five stones with the property and eleven without, shuffled. */
function boardFrom(r: Random, yes: string[], no: string[], ask: Text, hint: Text): Board {
  const t = r.shuffle([...new Set(yes)]).slice(0, 5);
  const o = r.shuffle([...new Set(no)].filter((x) => !t.includes(x))).slice(0, 11);
  if (t.length < 5 || o.length < 11) throw new Error(`beach: a board too small (${ask.key})`);
  const stones = r.shuffle([...t, ...o]);
  return { stones, targets: t.map((x) => stones.indexOf(x)), ask, hint };
}
const span = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
/** Numbers in [lo, hi] with and without the property, the ones without close to the ones with. */
function numbers(lo: number, hi: number, has: (n: number) => boolean) {
  const all = span(lo, hi);
  const yes = all.filter(has);
  const near = new Set(yes.flatMap((n) => [n - 2, n - 1, n + 1, n + 2]).filter((n) => n >= lo && n <= hi && !has(n)));
  const no = near.size >= 14 ? [...near] : all.filter((n) => !has(n));
  return [yes.map(f), no.map(f)];
}
/** Fractions a/b (b in `dens`), their labels and values. */
const fractions = (dens: number[], top = (b: number) => b - 1, from = 1) =>
  dens.flatMap((b) => span(from, top(b)).map((a) => ({ label: `${a}/${b}`, value: a / b })));

function boardOf(r: Random, g: number, d: D): Board {
  const multiples = (k: number, lo: number, hi: number) => {
    const [yes, no] = numbers(lo, hi, (n) => n % k === 0);
    const kind = g <= 2 ? "steps" : "multiple";
    return boardFrom(r, yes, no, B(`b.${kind}`, { k, a: k, b: 2 * k, c: 3 * k }), B(`b.${kind}.hint`, { k }));
  };
  const divisible = (k: number) => {
    const has = (n: number) => n % k === 0;
    const yes = Array.from({ length: 40 }, () => ri(r, Math.ceil(100 / k), Math.floor(999 / k)) * k);
    const no = Array.from({ length: 60 }, () => ri(r, 100, 999)).filter((n) => !has(n));
    return boardFrom(r, yes.map(f), no.map(f), B("b.divisible", { k }), B(`b.divisible.hint.${k}`));
  };
  const valued = (all: { label: string; value: number }[], has: (v: number) => boolean, kind: string, vars?: Text["vars"]) =>
    boardFrom(
      r,
      all.filter((c) => has(c.value)).map((c) => c.label),
      all.filter((c) => !has(c.value)).map((c) => c.label),
      B(`b.${kind}`, vars),
      B(`b.${kind}.hint`, vars),
    );
  const labels = (yes: string[], no: string[], kind: string) => boardFrom(r, yes, no, B(`b.${kind}`), B(`b.${kind}.hint`));
  switch (g) {
    case 1:
      return [() => multiples(2, 1, 30), () => multiples(5, 1, 50), () => multiples(10, 3, 100)][d]();
    case 2:
      return [() => multiples(3, 1, 40), () => multiples(4, 1, 50), () => multiples(pick(r, [3, 4]), 20, 100)][d]();
    case 3: {
      if (d === 0) {
        const [yes, no] = numbers(10, 99, (n) => n % 2 === 1);
        return boardFrom(r, yes, no, B("b.odd"), B("b.odd.hint"));
      }
      return multiples(d === 1 ? pick(r, [6, 7]) : pick(r, [8, 9]), 10, 100);
    }
    case 4: {
      if (d === 0) return multiples(pick(r, [11, 12]), 20, 150);
      // Equivalent fractions (4.1.7): 1/2 = 2/4 = 3/6…
      const [p, q] = d === 1 ? [1, 2] : pick(r, [[2, 3], [3, 4]]);
      // Up to twenty-fourths for the equal ones, sixteenths for the others.
      const all = fractions(span(2, 24)).filter((c) => Math.abs(c.value - p / q) < 0.3 && (Math.abs(c.value - p / q) < 1e-9 || Number(c.label.split("/")[1]) <= 16));
      return valued(all, (v) => Math.abs(v - p / q) < 1e-9, "equiv", { x: `${p}/${q}` });
    }
    case 5: {
      if (d === 0) return valued(fractions(span(3, 12)), (v) => v > 0.5 + 1e-9, "overHalf");
      if (d === 1) {
        // Greater than 1: improper and mixed numbers; one whole (5/5) is not greater.
        const improper = fractions(span(2, 8), (b) => 2 * b - 1, 2).filter((c) => c.value >= 1);
        const mixedOnes = span(2, 6).flatMap((b) => span(1, b - 1).map((a) => ({ label: `1 ${a}/${b}`, value: 1 + a / b })));
        const proper = fractions(span(3, 9)).filter((c) => c.value > 0.4);
        return valued(
          [...improper, ...mixedOnes.filter((c) => gcd(Number(c.label.split(" ")[1].split("/")[0]), Number(c.label.split("/")[1])) === 1), ...proper],
          (v) => v > 1 + 1e-9,
          "overOne",
        );
      }
      return labels(
        ["0,6", "0,75", "3/5", "4/5", "0,9", "2/3", "0,55", "7/10", "5/8", "0,8", "%70", "%65"],
        ["0,5", "5/10", "0,45", "2/5", "1/3", "0,05", "0,25", "3/8", "0,4", "1/4", "0,49", "4/10", "%50", "%40"],
        "overHalfMixed",
      );
    }
    case 6: {
      if (d === 0) return divisible(3);
      if (d === 1) return divisible(pick(r, [4, 9]));
      const primes = span(11, 97).filter(isPrime);
      const odd = span(9, 99).filter((n) => n % 2 === 1 && !isPrime(n));
      return boardFrom(r, primes.map(f), [...odd, 1].map(f), B("b.prime"), B("b.prime.hint"));
    }
    case 7:
      return [
        () =>
          labels(
            ["1/2", "2/4", "3/6", "4/8", "5/10", "50/100", "0,5", "0,50", "10/20", "6/12"],
            ["0,05", "1/5", "5/100", "2/5", "0,25", "1/50", "0,55", "5/2", "0,15", "2/3", "0,45", "3/5", "0,005"],
            "half",
          ),
        () =>
          labels(
            ["−1/2", "−0,3", "−3/4", "−0,05", "−7/8", "−0,9", "−2/5", "−0,65", "−1/3"],
            ["−1,5", "−5/4", "0,2", "1/3", "−2", "−11/10", "0,7", "−1", "0", "3/4", "−1,05", "−3/2", "1/2"],
            "between",
          ),
        () =>
          labels(
            ["−3/4", "−0,6", "−1", "−5/8", "−2/3", "−0,75", "−1,2", "−7/10", "−3/2"],
            ["−0,4", "−1/3", "−0,5", "−2/5", "0", "1/2", "−0,45", "−3/10", "−1/4", "−0,05", "−4/9", "0,6"],
            "belowHalf",
          ),
      ][d]();
    default:
      return [
        () => {
          const squares = span(7, 15).map((n) => n * n);
          const no = squares.flatMap((s) => [s - 2, s - 1, s + 1, s + 3, s + 5]).filter((n) => !Number.isInteger(Math.sqrt(n)));
          return boardFrom(r, squares.map(f), no.map(f), B("b.square"), B("b.square.hint"));
        },
        () =>
          labels(
            ["√2", "√3", "√5", "√7", "√10", "√11", "π", "√15", "√20", "√6"],
            ["√9", "√16", "√25", "0,5", "3/4", "√36", "−2", "1,25", "√49", "√100", "2/3", "√1", "0"],
            "irrational",
          ),
        () =>
          labels(
            ["2⁻¹", "3⁻²", "10⁻¹", "5⁻¹", "4⁻¹", "10⁻²", "2⁻³", "(1/2)²"],
            ["2⁰", "3¹", "10²", "2³", "5⁰", "4²", "10⁰", "3⁰", "2¹", "(1/2)⁻¹", "10¹", "7⁰"],
            "belowOne",
          ),
      ][d]();
  }
}

// ———————————————————————————————————————— Şifre Kasası and Hazine Rotası

/** Four terms by one rule, how they are written, and the usual wrong ones for a term. */
interface Walk {
  values: number[];
  show: (x: number) => string;
  slips: (values: number[], i: number) => number[];
  op: string;
  hint: string;
}
const steps = (start: number, next: (x: number) => number) => {
  const out = [start];
  while (out.length < 4) out.push(round(next(out[out.length - 1])));
  return out;
};
/** By adding k: the slips are one off, a step too far, half a step. */
function plus(start: number, k: number, hint = "steps", show: (x: number) => string = f, label?: string): Walk {
  return {
    values: steps(start, (x) => x + k),
    show,
    // Whole steps keep whole slips: no 22,5 among first graders' stones.
    slips: (v, i) => [v[i] + 1, v[i] - 1, v[i] + k, v[i] + 2, v[i] - 2, v[i] + k / 2].map(round).filter((x) => !Number.isInteger(k) || Number.isInteger(x)),
    op: `${k < 0 ? "−" : "+"} ${label ?? f(Math.abs(k))}`,
    hint,
  };
}
/** By multiplying by m: the slips add m, multiply once more, are one off. */
function times(start: number, m: number, hint = "times", label = f(m)): Walk {
  return {
    values: steps(start, (x) => x * m),
    show: f,
    slips: (v, i) => [v[i - 1] + m, v[i] * m, v[i] + 1, v[i] - 1, v[i - 1] * (m + 1)].filter(Number.isFinite).map(round),
    op: `× ${label}`,
    hint,
  };
}
/** Fractions in units of 1/den: the slips are a unit off or a whole off. */
const units = (start: number, k: number, den: number, hint = "fractions"): Walk => ({
  values: steps(start, (x) => x + k),
  show: (u) => mixed(u, den),
  slips: (v, i) => [v[i] + 1, v[i] - 1, v[i] + den, v[i] - den, v[i] + k, v[i] + 3 * k, v[i] + den + 1, v[i] - den - 1].map(round),
  op: `${k < 0 ? "−" : "+"} ${mixed(Math.abs(k), den)}`,
  hint,
});
/** Powers of `base` by their exponents: the slips are the exponent doubled or off by one, the base changed. */
const powers = (start: number, by: number, base: number, op: string, hint: string): Walk => ({
  values: steps(start, (e) => e + by),
  show: (e) => pow(base, e),
  slips: (v, i) => [v[i] + by, v[i] - 2 * by, 2 * v[i - 1], v[i] + 2 * by, -v[i], v[i] + 3 * by].filter((e) => e !== v[i - 1]),
  op,
  hint,
});

function vaultWalk(r: Random, g: number, d: D): Walk {
  switch (g) {
    case 1:
      return [() => plus(ri(r, 0, 10), 2), () => plus(ri(r, 1, 6) * 5, 5), () => plus(ri(r, 14, 20), -2, "back")][d]();
    case 2:
      return [() => plus(ri(r, 1, 20), 3), () => plus(ri(r, 1, 30), 4), () => plus(ri(r, 60, 99), -5, "back")][d]();
    case 3:
      return [() => plus(ri(r, 5, 40), pick(r, [6, 7])), () => plus(ri(r, 5, 40), pick(r, [8, 9])), () => plus(ri(r, 4, 20) * 25, pick(r, [25, -25]), "steps")][d]();
    case 4:
      return [() => plus(ri(r, 8, 40) * 125, 125), () => times(ri(r, 13, 99), 2, "double"), () => plus(ri(r, 12, 39) * 250, -250, "back")][d]();
    case 5: {
      if (d === 1) return times(ri(r, 2, 6), 3);
      if (d === 0) {
        const den = pick(r, [3, 4, 5]);
        return units(ri(r, 1, den), 1, den);
      }
      // A rule of two steps (5.2.3): twice the term and one more.
      const start = ri(r, 1, 5);
      return {
        values: steps(start, (x) => 2 * x + 1),
        show: f,
        slips: (v, i) => [2 * v[i - 1], 2 * v[i - 1] + 2, v[i] + (v[i - 1] - v[i - 2]), 3 * v[i - 1]],
        op: "× 2 + 1",
        hint: "twoSteps",
      };
    }
    case 6: {
      if (d === 0) return plus(ri(r, 0, 12) * 0.25, 0.25, "decimals", f, "0,25");
      if (d === 1) return plus(ri(r, 30, 60) / 10, -0.3, "decimals", f, "0,3");
      // Square numbers (6.2.2): the differences grow by two.
      const n = ri(r, 2, 9);
      return {
        values: [0, 1, 2, 3].map((i) => (n + i) ** 2),
        show: f,
        slips: (v, i) => [v[i - 1] + (v[i - 1] - v[i - 2]), v[i] + 1, v[i] - 1, v[i] + 2],
        op: "n²",
        hint: "squares",
      };
    }
    case 7: {
      if (d === 0) return plus(ri(r, 4, 9), -4, "integers");
      if (d === 1) return { ...times(pick(r, [1, 2, 3, -1]), -2, "timesNegative", "(−2)"), slips: (v, i) => [-v[i], v[i] * 2, v[i - 1] - 2, v[i] + 1] };
      return units(ri(r, 1, 3) * 2, -1, 2, "rational");
    }
    default: {
      if (d === 0) return powers(ri(r, -3, -1), 1, 2, "× 2", "powerUp");
      if (d === 1)
        return {
          values: steps(ri(r, -4, -1), (e) => e + 1),
          show: (e) => f(round(10 ** e)),
          slips: (v, i) => [v[i] + 1, v[i] + 2, v[i] - 3, v[i] + 3],
          op: "× 10",
          hint: "powersOfTen",
        };
      return powers(ri(r, 2, 3), -1, 3, "÷ 3", "powerDown");
    }
  }
}

function routeWalk(r: Random, g: number, d: D): Walk {
  switch (g) {
    case 1:
      return [() => plus(ri(r, 1, 4) * 2, 2), () => plus(ri(r, 1, 4) * 5, 5), () => plus(ri(r, 1, 6) * 10, 10)][d]();
    case 2:
      return [() => plus(ri(r, 1, 8) * 3, 3), () => plus(ri(r, 1, 8) * 4, 4), () => plus(ri(r, 40, 60), -3, "back")][d]();
    case 3:
      return [() => plus(ri(r, 101, 599), 100), () => plus(ri(r, 2, 12) * 50, 50), () => plus(ri(r, 20, 39) * 25, -25, "back")][d]();
    case 4:
      return [() => plus(ri(r, 1, 5) * pick(r, [11, 12]), pick(r, [11, 12])), () => plus(ri(r, 100, 500) * 10, 250), () => times(ri(r, 13, 40), 2, "double")][d]();
    case 5:
      return [() => units(ri(r, 1, 3), 1, 2), () => units(ri(r, 1, 3), 2, 3), () => times(ri(r, 2, 5), 3)][d]();
    case 6:
      return [
        () => plus(ri(r, 1, 20) / 10, 0.4, "decimals", f, "0,4"),
        () => plus(ri(r, 0, 8) * 0.25, 1.25, "decimals", f, "1,25"),
        () => ({ ...times(pick(r, [0.15, 0.25, 0.35, 0.45]), 2, "double"), slips: (v: number[], i: number) => [v[i] * 10, v[i - 1] + 2, round(v[i] + 0.1), round(v[i] - 0.1)] }),
      ][d]();
    case 7:
      return [
        () => plus(ri(r, 4, 8), -3, "integers"),
        () => units(ri(r, 2, 3), -1, 4, "rational"),
        () => ({ ...times(pick(r, [1, -1, 2, -2]), -3, "timesNegative", "(−3)"), slips: (v: number[], i: number) => [-v[i], v[i - 1] - 3, v[i - 1] * 3, v[i] + 3] }),
      ][d]();
    default:
      return [
        () => powers(ri(r, 0, 3), 1, 2, "× 2", "powerUp"),
        () => powers(ri(r, 1, 2), -1, 10, "÷ 10", "powerDown"),
        () => powers(ri(r, 1, 2), -1, 3, "÷ 3", "powerDown"),
      ][d]();
  }
}

function vaultOf(r: Random, g: number, d: D): Vault {
  for (let tries = 0; ; tries++) {
    const w = vaultWalk(r, g, d);
    const shown = w.values.slice(0, 3).map(w.show);
    const right = w.show(w.values[3]);
    const wrong = w
      .slips(w.values, 3)
      .map(w.show)
      .filter((s) => s !== right && !shown.includes(s) && (g >= 7 || !s.startsWith("−")));
    if (new Set(wrong).size >= 3 && (g >= 7 || w.values.every((v) => v >= 0))) {
      const c = chooseLabels(r, right, wrong);
      return { sequence: shown, options: c.choices, answer: c.answer, hint: B(`v.hint.${w.hint}`, { op: w.op }) };
    }
    if (tries > 100) throw new Error(`beach: no vault for grade ${g}`);
  }
}

/** Where the eight stones lie on the sea (Kotlin's layout), the route's four on the even places. */
const ROUTE_XY: [number, number][] = [
  [0.22, 0.78],
  [0.68, 0.74],
  [0.38, 0.58],
  [0.78, 0.52],
  [0.52, 0.38],
  [0.24, 0.34],
  [0.74, 0.2],
  [0.35, 0.16],
];

function routeOf(r: Random, g: number, d: D): Route {
  for (let tries = 0; ; tries++) {
    const w = routeWalk(r, g, d);
    const targets = w.values.map(w.show);
    const off: string[] = [];
    for (const i of [1, 2, 3, 1, 2, 3, 0])
      for (const s of r.shuffle(w.slips(w.values, Math.max(1, i)).map(w.show)))
        if (off.length < 4 && !targets.includes(s) && !off.includes(s) && (g >= 7 || !s.startsWith("−"))) {
          off.push(s);
          break;
        }
    if (off.length === 4 && new Set(targets).size === 4 && (g >= 7 || w.values.every((v) => v >= 0))) {
      const labels = [targets[0], off[0], targets[1], off[1], targets[2], off[2], targets[3], off[3]];
      const nodes = labels.map((label, i) => ({ id: i + 1, label, step: i % 2 === 0 ? i / 2 : -1, x: ROUTE_XY[i][0], y: ROUTE_XY[i][1] }));
      return { nodes, targets, op: w.op, hint: B(`rt.hint.${w.hint}`, { op: w.op }) };
    }
    if (tries > 100) throw new Error(`beach: no route for grade ${g}`);
  }
}

// ———————————————————————————————————————— Hazine Mührü

const Q = (id: string, vars: Text["vars"], c: { choices: string[]; answer: number }, extra: Text["vars"] = {}): SealQuestion => ({
  prompt: B(`s.${id}`, vars),
  ...c,
  hint: B(`s.${id}.hint`, { ...vars, ...extra }),
  explanation: B(`s.${id}.explain`, { ...vars, ...extra, ans: c.choices[c.answer] }),
});

function sealOf(r: Random, g: number, d: D): SealQuestion[] {
  const pos = { min: 1 };
  switch (g) {
    case 1: {
      const [s, n] = [[2, ri(r, 3, 6)], [5, ri(r, 2, 4)], [10, ri(r, 2, 9)]][d];
      const seq = Array.from({ length: n }, (_, i) => (i + 1) * s).join(", ");
      const top = [10, 15, 20][d];
      const a = ri(r, 2, top - 2);
      const b = ri(r, 1, top - a);
      const c = ri(r, 4, top);
      const e = ri(r, 1, c - 1);
      return [
        Q("bags", { s, n }, choose(r, s * n, [s * n + s, s * n - s, s + n], pos), { seq }),
        Q("gulls", { a, b }, choose(r, a + b, [a + b + 1, a + b - 1, Math.abs(a - b)], pos)),
        Q("crabs", { a: c, b: e }, choose(r, c - e, [c + e, c - e + 1, c - e - 1], { min: 0 })),
      ];
    }
    case 2: {
      const k = pick(r, [[2, 5, 10], [3, 4], [3, 4, 5]][d]);
      const n = ri(r, 2, [5, 8, 10][d]);
      const q = ri(r, 2, [5, 8, 10][d]);
      const kk = ri(r, 2, 5);
      const a = ri(r, 20, [50, 70, 90][d]);
      const b = ri(r, 3, a - 5);
      const c = ri(r, 3, Math.min(40, 100 - (a - b)));
      return [
        Q("packs", { k, n }, choose(r, k * n, [k + n, k * n + k, k * n - k], pos)),
        Q("buckets", { n: kk * q, k: kk }, choose(r, q, [q + 1, q - 1, kk * q - kk], pos)),
        Q("twoSteps", { a, b, c }, choose(r, a - b + c, [a + b + c, a - b - c, a + b - c], pos)),
      ];
    }
    case 3: {
      const [k, n] = [[ri(r, 6, 9), ri(r, 3, 9)], [ri(r, 12, 25), ri(r, 3, 6)], [ri(r, 105, 160), ri(r, 2, 6)]][d];
      const box = ri(r, 2, 9);
      const each = ri(r, 2, [9, 10, 12][d]);
      const [a, kk, b] = [[ri(r, 50, 99), ri(r, 2, 4), ri(r, 5, 10)], [ri(r, 100, 500), ri(r, 2, 5), ri(r, 10, 40)], [ri(r, 500, 999), ri(r, 3, 6), ri(r, 25, 99)]][d];
      return [
        Q("chests", { k, n }, choose(r, k * n, [k * n + k, k * n - k, k + n, k * n + 10], pos)),
        Q("lanterns", { n: box * each, k: box }, choose(r, each, [each + 1, each - 1, box * each - box], pos)),
        Q("pirates", { a, k: kk, b }, choose(r, a - kk * b, [a - b, a + kk * b, a - kk - b], pos), { kb: kk * b }),
      ];
    }
    case 4: {
      const k = ri(r, 3, 9);
      const q = ri(r, ...([[5, 12], [10, 30], [20, 99]][d] as [number, number]));
      const rem = ri(r, 1, k - 1);
      const [p, den] = d === 0 ? [1, pick(r, [2, 3, 4, 5])] : pick(r, [[2, 3], [3, 4], [2, 5], [3, 5], [5, 6], [3, 8]]);
      const m = p * ri(r, 3, 12);
      const whole = (m / p) * den;
      const dist =
        d === 2
          ? (() => {
              const t = ri(r, 3000, 9999);
              const a = ri(r, 1001, t - 500);
              return Q("distanceLeft", { t, a }, choose(r, t - a, [t + a, t - a + 100, t - a - 1000, t - a + 10], { min: 1, step: 100 }));
            })()
          : (() => {
              const [a, b] = d === 0 ? [ri(r, 10, 40) * 100, ri(r, 10, 40) * 100] : [ri(r, 1000, 5000), ri(r, 1000, 4000)];
              return Q("distance", { a, b }, choose(r, a + b, [a + b + 1000, a + b - 100, a + b + 10], { min: 1, step: 100 }));
            })();
      return [
        Q("necklaces", { n: k * q + rem, k }, choose(r, q, [q + 1, rem, q - 1], pos), { rem }),
        Q("wholeOf", { x: `${p}/${den}`, m }, choose(r, whole, [m * den, m + den, (m / p) * (den - p), m * p], pos)),
        dist,
      ];
    }
    case 5: {
      const [a, b, c] = [[ri(r, 10, 40), ri(r, 2, 5), ri(r, 3, 9)], [ri(r, 20, 80), ri(r, 3, 8), ri(r, 6, 12)], [ri(r, 120, 300), ri(r, 3, 8), ri(r, 6, 15)]][d];
      const order =
        d === 2
          ? Q("orderMinus", { a, b, c }, choose(r, a - b * c, [(a - b) * c, a - b - c, a - b + c], pos), { bc: b * c })
          : Q("order", { a, b, c }, choose(r, a + b * c, [(a + b) * c, a + b + c, a * b + c], pos), { bc: b * c });
      const family = [
        [[1, 2], [3, 4], [5, 8], [3, 8], [1, 4], [7, 8]],
        [[2, 3], [5, 6], [1, 3], [7, 12], [3, 4], [5, 12], [1, 2]],
        [[3, 5], [7, 10], [1, 2], [4, 5], [13, 20], [3, 4]],
      ][d];
      const four = r.shuffle(family).slice(0, 4);
      const best = four.reduce((m, x) => (x[0] / x[1] > m[0] / m[1] ? x : m));
      // The hardest level writes some of them as decimals and percents (5.1.3).
      const label = ([p, q]: number[], i: number) => (d === 2 && i % 2 === 1 ? (i === 1 ? f(p / q) : `%${(p / q) * 100}`) : `${p}/${q}`);
      const labels = four.map(label);
      const biggest = chooseLabels(r, labels[four.indexOf(best)], labels.filter((_, i) => four[i] !== best));
      const [ka, kb, kc] = [ri(r, 12, 30), ri(r, 3, 6), ri(r, 5, 20)];
      return [
        order,
        Q("biggest", {}, biggest),
        Q("trip", { a: ka, b: kb, c: kc }, choose(r, ka * kb - kc, [ka * kb + kc, ka + kb - kc, (ka - kc) * kb], pos), { ab: ka * kb }),
      ];
    }
    case 6: {
      const [a, b] = pick(r, [[[2, 3], [3, 4], [4, 6], [2, 5]], [[6, 8], [4, 10], [6, 9], [8, 12]], [[12, 18], [10, 15], [9, 12], [15, 20]]][d]);
      const l = lcm(a, b);
      const [x, y] = pick(r, [[[12, 18], [16, 24], [15, 25], [20, 30]], [[24, 36], [18, 27], [28, 42], [30, 45]], [[36, 48], [45, 60], [42, 56], [54, 72]]][d]);
      const gg = gcd(x, y);
      const smaller = [2, 3, 5].map((p) => gg / p).filter((v) => Number.isInteger(v) && v > 1);
      const k = [3, 9, 6][d];
      const digitQ = (() => {
        for (;;) {
          const [pre, post] = [ri(r, 1, 9) * 10 + ri(r, 0, 9), ri(r, 0, 9)];
          const has = (dg: number) => (pre * 100 + dg * 10 + post) % k === 0;
          const good = span(0, 9).filter(has);
          const bad = r.shuffle(span(0, 9).filter((dg) => !has(dg)));
          if (good.length === 0 || bad.length < 3) continue;
          const ans = pick(r, good);
          const c = chooseLabels(r, String(ans), bad.map(String));
          const n = `${pre}□${post}`;
          const sum = String(pre).split("").reduce((s, ch) => s + Number(ch), 0) + post + ans;
          return Q(`digit.${k}`, { n, k }, c, { sum });
        }
      })();
      return [
        Q("lcm", { a, b }, choose(r, l, [a * b, a + b, 2 * l, gcd(a, b)].filter((v) => v !== l), pos)),
        Q("gcd", { a: x, b: y }, choose(r, gg, [...smaller, x / gg, y - x, 2 * gg], pos)),
        digitQ,
      ];
    }
    case 7: {
      let [a, b] = [0, 0];
      do [a, b] = d === 0 ? [ri(r, 5, 20), ri(r, 2, 30)] : d === 1 ? [ri(r, 5, 25) / 2, ri(r, 2, 30) / 2] : [ri(r, 10, 40) / 4, ri(r, 4, 60) / 4];
      while (a === b);
      const at = round(-a + b);
      const diver = Q("diver", { a: f(a), b: f(b) }, choose(r, at, [round(-a - b), round(a - b), round(-at)].filter((v) => v !== at), { step: 1 }));
      const [ka, per] = d === 2 ? [pick(r, [2, 4]), pick(r, [1.5, 2.5, 3.5])] : [ri(r, 2, 5), ri(r, 3, 9)];
      const kb = round(ka * per);
      const kc = d === 0 ? ka * ri(r, 2, 4) : ri(r, 3, 12);
      const sand = Q("sand", { a: ka, b: f(kb), c: kc }, choose(r, round(per * kc), [round(kb + kc - ka), round(kb * kc), round((kb * ka) / kc), round(per * (kc + 1))].filter((v) => Number.isInteger(round(v * 100))), { min: 0.5 }));
      const [[p1, q1], [p2, q2]] = pick(r, [
        [[1, 2], [1, 4]],
        [[2, 3], [1, 6]],
        [[3, 4], [1, 8]],
        [[3, 5], [1, 10]],
        [[1, 2], [1, 3]],
      ]);
      const den = lcm(q1, q2);
      const [n1, n2] = [(p1 * den) / q1, (p2 * den) / q2];
      const add = d === 0;
      const value = add ? n1 + n2 : n1 - n2;
      // The rationals as fractions or decimals (7.1.2): a quarter as 0,25.
      const lab = (p: number, q: number) => (d === 2 && q === 4 ? f(p / q) : `${p}/${q}`);
      const bottle = chooseLabels(
        r,
        fraction(value, den),
        [`${add ? p1 + p2 : Math.abs(p1 - p2)}/${add ? q1 + q2 : Math.abs(q1 - q2) || q1}`, fraction(add ? n1 - n2 : n1 + n2, den), fraction(value + 1, den), fraction(value - 1, den), `${p1}/${q2}`, fraction(value, q1 + q2), fraction(value, 2 * den), fraction(value + 2, den)].filter(
          (s) => !s.startsWith("0") && !s.startsWith("−"),
        ),
      );
      return [diver, sand, Q(add ? "bottleAdd" : "bottleDrink", { a: lab(p1, q1), b: lab(p2, q2) }, bottle)];
    }
    default: {
      // A decimal written with powers of ten (8.1.1, to the thousandths, without scientific notation).
      const digits = d === 0 ? [0, ri(r, 1, 9), ri(r, 1, 9)] : d === 1 ? [ri(r, 1, 9), ri(r, 1, 9), ri(r, 1, 9)] : [0, ri(r, 1, 9), 0, ri(r, 1, 9)];
      const value = digits.reduce((s, dg, i) => s + dg * 10 ** -i, 0);
      const term = (dg: number, e: number) => `${dg} × ${pow(10, e)}`;
      const written = (shift: number) =>
        digits
          .map((dg, i) => (dg ? term(dg, -i + shift) : ""))
          .filter(Boolean)
          .join(" + ");
      const plain = (shift: number) =>
        digits
          .map((dg, i) => (dg ? term(dg, i + shift) : ""))
          .filter(Boolean)
          .join(" + ");
      const decompose = chooseLabels(r, written(0), [written(-1), written(1), plain(0), plain(-1)]);
      const s = [ri(r, 4, 9), ri(r, 11, 15), ri(r, 16, 25)][d];
      let n = ri(r, [10, 30, 101][d], [80, 200, 600][d]);
      while (Number.isInteger(Math.sqrt(n))) n++;
      const lo = Math.floor(Math.sqrt(n));
      const near = n - lo * lo <= (lo + 1) * (lo + 1) - n ? lo : lo + 1;
      return [
        Q("decompose", { n: f(round(value)) }, decompose),
        Q("pool", { A: s * s }, choose(r, 4 * s, [s, (s * s) / 4, 2 * s, s * s], pos), { s }),
        Q("nearest", { n }, choose(r, near, [near === lo ? lo + 1 : lo, Math.round(n / 2), near + 2], pos), { aa: lo * lo, bb: (lo + 1) * (lo + 1), near: near * near }),
      ];
    }
  }
}

/** The grade's cove at a level (grades outside 1-8 are taken to the nearest). */
export function beachFor(r: Random, grade: number, d: D): Beach {
  const g = Math.min(8, Math.max(1, Math.round(grade)));
  return { shells: shellsOf(r, g, d), board: boardOf(r, g, d), vault: vaultOf(r, g, d), route: routeOf(r, g, d), seal: sealOf(r, g, d) };
}


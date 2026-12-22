import { formatNumber as f } from "../operations/curriculum";
import type { Random } from "../random";

/**
 * What each grade's forest asks, after the 2024 programme (Türkiye Yüzyılı Maarif Modeli). The four stages keep their
 * idea and take the grade's numbers:
 *
 * - the bridge, a span filled exactly with logs: making 10 and 20 (MAT.1.1), tens to 100 (2.1), hundreds to 1000 and
 *   whole, half, quarter (3.1.9), fractions with one denominator (4.1.10), denominators one a multiple of the other
 *   (5.1), decimals (6.1.7), rationals written as fractions and decimals at once (7.1.1-2), negative powers (8.1.1).
 * - the leaves, a sequence with one wrong term: counting on and back (1-2), hundreds, 25s and 50s (3), doubling, halving
 *   and four digits (4), fractions and growth (5), decimals (6), integers and × (−2) (7), powers, squares and square
 *   roots of squares (8.1.1-2).
 * - the trail, four jumps by one rule; the wrong stones are the rule's usual slips (0,9 + 0,1 = "0,10", 2³ × 2 = 2⁶).
 * - the old tree, three problems of the grade: rhythmic counting, making 10, counting back (1); tables, steps back,
 *   sharing (2); products, half and quarter, kilograms (3); a fraction of an amount, remainders, kilometres (4); adding
 *   fractions, ordering decimals, many steps (5); decimal products, ratio, an algebraic expression (6); proportion,
 *   equations, integers (7); powers, the side of a square, a square root between two whole numbers (8.1.1-2).
 *
 * Everything is integers underneath (a bridge counts in its unit: a quarter, a tenth, an eighth) and is shown as the
 * grade writes it. Texts are keys with values, under `forest.`.
 */
export interface Text {
  key: string;
  vars?: Record<string, string | number>;
}
export interface BridgeSpec {
  /** Each span's length and the logs, in the bridge's unit. */
  targets: number[];
  logs: number[];
  logLabels: string[];
  /** An amount of units as the grade writes it. */
  show: (units: number) => string;
  hint: Text;
}
export interface LeafRound {
  values: string[];
  wrong: number;
  right: string;
  rule: Text;
}
export interface TrailStep {
  from: string;
  to: string;
  choices: string[];
  /** The right stone's place among the choices. */
  target: number;
}
export interface TrailSpec {
  op: string;
  hint: Text;
  steps: TrailStep[];
}
export interface RootQuestion {
  prompt: Text;
  options: string[];
  /** The right option's place. */
  answer: number;
  hint: Text;
  reason: Text;
}
export interface Forest {
  bridge: BridgeSpec;
  leaves: LeafRound[];
  trail: TrailSpec;
  roots: RootQuestion[];
}

type D = 0 | 1 | 2;
const ri = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);
const pick = <X>(r: Random, xs: readonly X[]): X => xs[r.int(0, xs.length)];
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const round = (x: number) => Math.round(x * 1e6) / 1e6;
const T = (key: string, vars?: Text["vars"]): Text => ({ key: `forest.${key}`, vars });
export const sup = (n: number) =>
  String(n)
    .split("")
    .map((c) => (c === "-" ? "⁻" : ("⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)] ?? c)))
    .join("");
/** n/d in lowest terms, a whole part first when it is one or more: 3/4, 1 1/2, 2. */
export function mixed(n: number, d: number): string {
  if (n === 0) return "0";
  const sign = n < 0 ? "−" : "";
  const a = Math.abs(n);
  const whole = Math.floor(a / d);
  const rest = a % d;
  if (rest === 0) return sign + f(whole);
  const g = gcd(rest, d);
  const part = `${rest / g}/${d / g}`;
  return sign + (whole === 0 ? part : `${whole} ${part}`);
}
/** n/d as it is, not simplified (counting in eighths says 6/8): 6/8, 1 3/8. */
const plain = (n: number, d: number) => {
  const whole = Math.floor(n / d);
  const rest = n % d;
  return rest === 0 ? f(whole) : whole === 0 ? `${rest}/${d}` : `${whole} ${rest}/${d}`;
};
/** A negative number in brackets, as an operation writes it: × (−2). */
const fo = (x: number) => (x < 0 ? `(${f(x)})` : f(x));

// ———————————————————————————————————————— the bridge

/** Can `target` be laid from the logs, two or more of them? */
function fills(target: number, logs: number[]): boolean {
  if (logs.includes(target)) return false;
  const can = Array<boolean>(target + 1).fill(false);
  can[0] = true;
  for (let x = 1; x <= target; x++) can[x] = logs.some((l) => l <= x && can[x - l]);
  return can[target];
}

function bridgeOf(r: Random, grade: number, d: D): BridgeSpec {
  for (let tries = 0; ; tries++) {
    const spec = tryBridge(r, grade, d);
    if (spec.targets.every((t) => fills(t, spec.logs)) && new Set(spec.logLabels).size === 3) return spec;
    if (tries > 200) throw new Error(`forest: no bridge for grade ${grade}, level ${d}`);
  }
}

const three = (r: Random, pool: number[]) => r.shuffle(pool).slice(0, 3).sort((a, b) => a - b);

function tryBridge(r: Random, grade: number, d: D): BridgeSpec {
  const spans = (make: () => number) => [make(), make(), make()];
  const whole = (unit: number, logs: number[], targets: number[], hint: string): BridgeSpec => ({
    targets,
    logs,
    logLabels: logs.map((l) => f(l * unit)),
    show: (u) => f(round(u * unit)),
    hint: T(`bridge.hint.${hint}`),
  });
  switch (grade) {
    case 1: {
      const logs = d === 0 ? [1, 2, 3] : three(r, d === 1 ? [1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8, 9]);
      return whole(1, logs, spans(() => (d === 0 ? ri(r, 4, 6) : d === 1 ? ri(r, 7, 10) : ri(r, 11, 18))), d === 2 ? "twenty" : "ten");
    }
    case 2:
      if (d === 0) return whole(10, [1, 2, 3], spans(() => ri(r, 5, 9)), "tens");
      if (d === 1) return whole(10, three(r, [2, 3, 4, 5, 6, 7]), [10, 10, 10], "tens");
      return whole(5, three(r, [3, 5, 7, 9, 4, 6, 8]), spans(() => pick(r, [16, 18, 20])), "fives");
    case 3: {
      if (d === 0) return whole(100, three(r, [2, 3, 4, 5, 6, 7]), [10, 10, 10], "hundreds");
      // Whole, half and quarter (MAT.3.1.9): in quarters.
      const logs = d === 1 ? [1, 2, 3] : three(r, [1, 2, 3, 4]);
      return {
        targets: spans(() => (d === 1 ? pick(r, [4, 8]) : pick(r, [6, 7, 9, 10]))),
        logs,
        logLabels: logs.map((l) => mixed(l, 4)),
        show: (u) => mixed(u, 4),
        hint: T("bridge.hint.quarters"),
      };
    }
    case 4: {
      // One denominator (MAT.4.1.10): counted as it is, 3/8 + 5/8 = 8/8 = 1.
      const den = pick(r, [5, 6, 8, 10]);
      const logs = three(r, Array.from({ length: d === 0 ? den - 1 : den + 2 }, (_, i) => i + 1).filter((x) => x !== den));
      return {
        targets: spans(() => (d === 0 ? den : d === 1 ? 2 * den : ri(r, den + 1, 3 * den - 1))),
        logs,
        logLabels: logs.map((l) => `${l}/${den}`),
        show: (u) => plain(u, den),
        hint: T("bridge.hint.sameDen", { d: den }),
      };
    }
    case 5: {
      // Denominators one a multiple of the other (MAT.5.1): halves with quarters and eighths, thirds with sixths…
      const [den, pool] = pick(r, [
        [8, [4, 2, 6, 1, 3, 5]],
        [6, [3, 1, 5]],
        [6, [2, 4, 1, 5]],
        [10, [5, 1, 3, 7, 9]],
        [9, [3, 6, 1, 2, 4]],
      ] as [number, number[]][]);
      const logs = three(r, pool);
      return {
        targets: spans(() => (d === 0 ? den : d === 1 ? 2 * den : ri(r, den + 1, 2 * den + den / 2))),
        logs,
        logLabels: logs.map((l) => mixed(l, den)),
        show: (u) => mixed(u, den),
        hint: T("bridge.hint.multiDen"),
      };
    }
    case 6:
      if (d === 0) return whole(0.1, three(r, [2, 3, 4, 5, 6, 7]), [10, 10, 10], "decimals");
      if (d === 1) return whole(0.05, three(r, [5, 7, 9, 3, 4, 6, 8]), spans(() => pick(r, [20, 25, 30])), "decimals");
      return whole(0.1, three(r, [6, 7, 8, 9, 11, 12, 13, 15, 18]), spans(() => ri(r, 24, 40)), "decimals");
    case 7: {
      // Rationals as fractions and as decimals in one bridge (MAT.7.1.1-2).
      const [den, pool, targets] = [
        [4, [1, 2, 3, 5, 6], [8, 10, 12, 9]],
        [5, [1, 2, 3, 4, 6, 7], [10, 12, 15, 13]],
        [10, [5, 15, 25, 8, 12, 4], [25, 30, 35, 40, 28]],
      ][d] as [number, number[], number[]];
      const logs = three(r, pool);
      const asDecimal = r.shuffle([true, false, r.next() < 0.5]);
      return {
        targets: spans(() => pick(r, targets)),
        logs,
        logLabels: logs.map((l, i) => (asDecimal[i] ? f(l / den) : mixed(l, den))),
        show: (u) => f(round(u / den)),
        hint: T("bridge.hint.rational"),
      };
    }
    default: {
      // Negative powers (MAT.8.1.1): 2⁻¹ = 1/2, 2⁻² = 1/4, 2⁻³ = 1/8.
      if (d < 2) {
        const [den, logs, labels, targets] = d === 0 ? [8, [1, 2, 4], ["2⁻³", "2⁻²", "2⁻¹"], [8, 6, 12, 10]] : [16, [1, 4, 8], ["2⁻⁴", "2⁻²", "2⁻¹"], [16, 12, 20, 13]];
        return { targets: spans(() => pick(r, targets as number[])), logs: logs as number[], logLabels: labels as string[], show: (u) => mixed(u, den as number), hint: T("bridge.hint.negExp") };
      }
      return { targets: spans(() => ri(r, 9, 20)), logs: [1, 2, 5], logLabels: ["10⁻¹", "5⁻¹", "2⁻¹"], show: (u) => f(round(u / 10)), hint: T("bridge.hint.negExpMix") };
    }
  }
}

// ———————————————————————————————————————— the leaves

interface Rule {
  terms: number[];
  show: (x: number) => string;
  /** Wrong values for a term, in order of likeness. */
  slips: (x: number, at: number) => number[];
  rule: Text;
}

function leafOf(r: Random, rule: Rule): LeafRound | null {
  const wrong = ri(r, 2, 4);
  const right = rule.terms[wrong];
  const shown = rule.terms.map(rule.show);
  const bad = rule.slips(right, wrong).find((v) => {
    const label = rule.show(v);
    return Number.isFinite(v) && !shown.includes(label) && label !== shown[wrong];
  });
  if (bad === undefined) return null;
  return { values: shown.map((s, i) => (i === wrong ? rule.show(bad) : s)), wrong, right: shown[wrong], rule: rule.rule };
}

const seq = (start: number, next: (x: number) => number) => {
  const out = [start];
  while (out.length < 5) out.push(round(next(out[out.length - 1])));
  return out;
};
const near = (...ds: number[]) => (x: number) => ds.map((d) => round(x + d));

function ruleOf(r: Random, grade: number, d: D): Rule {
  const add = (start: number, k: number, slips: number[], show: (x: number) => string = f, label = f(Math.abs(k))): Rule => ({
    terms: seq(start, (x) => x + k),
    show,
    slips: near(...slips),
    rule: T(k > 0 ? "rule.add" : "rule.sub", { k: label }),
  });
  switch (grade) {
    case 1:
      if (d === 0) return add(ri(r, 1, 14), 1, [2, -2, 3]);
      if (d === 1) return add(ri(r, 0, 10), 2, [1, -1, 3]);
      return add(ri(r, 12, 20), -2, [1, -1, 3]);
    case 2:
      if (d === 0) return add(ri(r, 1, 59), 10, [1, -1, 2, 9]);
      if (d === 1) {
        const k = pick(r, [3, 4, 5]);
        return add(ri(r, 1, 99 - 4 * k), k, [1, -1, 2]);
      }
      return add(ri(r, 60, 99), -pick(r, [5, 10]), [1, -1, 2]);
    case 3:
      if (d === 0) return add(ri(r, 101, 559), 100, [10, -10, 1]);
      if (d === 1) {
        const k = pick(r, [25, 50]);
        return add(ri(r, 1, 20) * 25, k, [5, -5, 10]);
      }
      return add(ri(r, 24, 39) * 25, -pick(r, [25, 50]), [5, -5, 10]);
    case 4:
      if (d === 0) return { terms: seq(ri(r, 3, 15), (x) => x * 2), show: f, slips: near(2, -2, 1), rule: T("rule.mul", { k: 2 }) };
      if (d === 1) return add(ri(r, 100, 500) * 10, pick(r, [250, 500]), [50, -50, 100]);
      return { terms: seq(ri(r, 3, 9) * 32, (x) => x / 2), show: f, slips: near(2, -2, 4), rule: T("rule.div", { k: 2 }) };
    case 5: {
      if (d === 1) {
        const k = pick(r, [3, 4]);
        return { terms: seq(ri(r, 1, 4), (x) => x * k), show: f, slips: near(2, -2, 1), rule: T("rule.mul", { k }) };
      }
      // Fractions counted on or back, in lowest terms: 1/4, 1/2, 3/4, 1, 1 1/4. Slips are half a step off.
      const den = pick(r, [3, 4, 5]);
      const step = d === 0 ? 1 : -1;
      const start = d === 0 ? ri(r, 1, den) : ri(r, 2, 3) * den;
      return {
        terms: seq(start * 2, (x) => x + 2 * step),
        show: (x) => mixed(x, 2 * den),
        slips: near(1, -1),
        rule: T(step > 0 ? "rule.add" : "rule.sub", { k: `1/${den}` }),
      };
    }
    case 6:
      if (d === 0) {
        const k = pick(r, [0.25, 0.5]);
        return add(ri(r, 0, 12) * 0.25, k, [0.05, -0.05, 0.1]);
      }
      if (d === 1) return chance(r) ? add(ri(r, 1, 20) / 10, 0.3, [0.1, -0.1, 0.03]) : add(ri(r, 20, 40) / 10, -0.4, [0.1, -0.1, 0.04]);
      return { terms: seq(pick(r, [6.4, 9.6, 4.8, 3.2, 12.8, 2.4]), (x) => x * 0.5), show: f, slips: near(0.1, -0.1, 0.2), rule: T("rule.mul", { k: "0,5" }) };
    case 7:
      if (d === 0) return add(ri(r, 4, 9), -pick(r, [3, 4]), [1, -1, 2]);
      if (d === 1)
        return { terms: seq(pick(r, [1, 2, 3, -1]), (x) => x * -2), show: f, slips: (x) => [-x, x + 1, x - 1], rule: T("rule.mul", { k: "(−2)" }) };
      return add(ri(r, 2, 4) / 2, -0.5, [0.25, -0.25, 0.1], f, "0,5");
    default: {
      if (d === 0) {
        const b = pick(r, [2, 3]);
        return { terms: seq(b ** ri(r, 1, 2), (x) => x * b), show: f, slips: near(1, -1, 2), rule: T("rule.powers", { k: b }) };
      }
      const n = ri(r, 3, 11);
      const terms = [0, 1, 2, 3, 4].map((i) => (n + i) ** 2);
      const slips = (x: number) => [1, -1, 2, -2, 3].map((k) => x + k);
      if (d === 1) return { terms, show: f, slips, rule: T("rule.squares") };
      return { terms, show: (x) => `√${x}`, slips, rule: T("rule.roots") };
    }
  }
}
const chance = (r: Random, p = 0.5) => r.next() < p;

function leavesOf(r: Random, grade: number, d: D): LeafRound[] {
  const out: LeafRound[] = [];
  for (let tries = 0; out.length < 3; tries++) {
    const leaf = leafOf(r, ruleOf(r, grade, d));
    if (leaf && !out.some((l) => l.values.join() === leaf.values.join())) out.push(leaf);
    if (tries > 300) throw new Error(`forest: no leaves for grade ${grade}, level ${d}`);
  }
  return out;
}

// ———————————————————————————————————————— the trail

interface Walk {
  op: string;
  start: number;
  next: (x: number) => number;
  show: (x: number) => string;
  /** The stones of the usual slips, from a stone. */
  slips: (x: number) => string[];
  hint: string;
}

function walkOf(r: Random, grade: number, d: D): Walk {
  const by = (k: number, start: number, slips: (x: number) => number[], hint: string, show: (x: number) => string = f, kLabel?: string): Walk => ({
    op: `${k < 0 ? "−" : "+"} ${kLabel ?? f(Math.abs(k))}`,
    start,
    next: (x) => round(x + k),
    show,
    slips: (x) => slips(x).map((v) => show(round(v))),
    hint,
  });
  switch (grade) {
    case 1:
      if (d === 0) return by(2, ri(r, 0, 10), (x) => [x + 1, x + 3, x + 4], "count");
      if (d === 1) return by(-2, ri(r, 12, 20), (x) => [x - 1, x - 3, x + 2], "countBack");
      return chance(r) ? by(5, 0, (x) => [x + 4, x + 6, x + 1], "count") : by(-5, 20, (x) => [x - 4, x - 6, x + 5], "countBack");
    case 2:
      if (d === 0) return by(10, ri(r, 3, 59), (x) => [x + 1, x + 11, x + 9], "tens");
      if (d === 1) return by(5, ri(r, 1, 79), (x) => [x + 4, x + 6, x + 10], "count");
      return by(-10, ri(r, 50, 99), (x) => [x - 1, x - 9, x + 10], "tens");
    case 3:
      if (d === 0) return by(100, ri(r, 101, 599), (x) => [x + 10, x + 110, x + 1000], "hundreds");
      if (d === 1) return by(50, ri(r, 20, 140) * 5, (x) => [x + 5, x + 40, x + 60], "count");
      return by(-25, ri(r, 20, 40) * 25, (x) => [x - 20, x - 30, x - 5], "countBack");
    case 4:
      if (d === 0) return { op: "× 2", start: ri(r, 13, 60), next: (x) => x * 2, show: f, slips: (x) => [x + 2, x * 2 + 10, x * 3].map(f), hint: "double" };
      if (d === 1) return by(250, ri(r, 100, 500) * 10, (x) => [x + 25, x + 2500, x + 200], "thousands");
      return { op: "÷ 2", start: ri(r, 3, 20) * 32, next: (x) => x / 2, show: f, slips: (x) => [x - 2, x / 4, x * 2].map(f), hint: "half" };
    case 5: {
      if (d === 1) {
        // Counting in tenths: after 0,9 comes 1, not "0,10".
        const tenths = (x: number) => {
          const [w, t] = [Math.floor(x + 1e-9), Math.round((x - Math.floor(x + 1e-9)) * 10)];
          return `${f(w)},${t + 1}`;
        };
        return { op: "+ 0,1", start: ri(r, 3, 15) / 10, next: (x) => round(x + 0.1), show: f, slips: (x) => [tenths(x), f(round(x + 0.01)), f(round(x + 1))], hint: "tenths" };
      }
      // Fractions: the slip adds tops and bottoms, 1/4 + 1/4 = 2/8.
      const [den, top] = d === 0 ? [4, 1] : [pick(r, [3, 4]), d === 2 ? 2 : 1];
      const start = ri(r, 1, den - 1);
      const across = (x: number) => {
        const g = gcd(x, den);
        const [p, q] = [x / g, den / g];
        return x % den === 0 ? `${x / den + top}/${1 + den}` : `${p + top}/${q + den}`;
      };
      return {
        op: `+ ${top}/${den}`,
        start,
        next: (x) => x + top,
        show: (x) => mixed(x, den),
        slips: (x) => [across(x), mixed(x + den, den), mixed(x + 2 * top, den)],
        hint: "fractions",
      };
    }
    case 6:
      if (d === 0) return by(0.25, ri(r, 0, 12) * 0.25, (x) => [x + 0.2, x + 2.5, x + 0.025], "decimals");
      if (d === 1) return by(-0.4, ri(r, 30, 60) / 10, (x) => [x - 0.04, x + 0.4, x - 0.3], "decimals");
      return { op: "× 0,5", start: pick(r, [6.4, 9.6, 4.8, 3.2, 12.8, 2.4]), next: (x) => round(x * 0.5), show: f, slips: (x) => [x * 5, x * 2, x - 0.5].map((v) => f(round(v))), hint: "halfDecimal" };
    case 7:
      if (d === 0) return { op: "+ (−6)", start: ri(r, 8, 14), next: (x) => x - 6, show: f, slips: (x) => [x + 6, x - 5, x - 7].map(f), hint: "addNegative" };
      if (d === 1) return { op: "− (−4)", start: ri(r, -15, -5), next: (x) => x + 4, show: f, slips: (x) => [x - 4, x + 3, -(x + 4)].map(f), hint: "subNegative" };
      return { op: "× (−2)", start: pick(r, [1, 2, 3, -1, -2]), next: (x) => x * -2, show: f, slips: (x) => [x * 2, x - 2, x + 2].map(f), hint: "timesNegative" };
    default: {
      if (d === 0) {
        const e = ri(r, 1, 4);
        return { op: "× 2", start: e, next: (x) => x + 1, show: (x) => `2${sup(x)}`, slips: (x) => [`2${sup(2 * x)}`, `4${sup(x)}`, `2${sup(x + 2)}`], hint: "powerTimes" };
      }
      if (d === 1) {
        return { op: "× 10²", start: ri(r, 1, 4), next: (x) => x + 2, show: (x) => `10${sup(x)}`, slips: (x) => [`10${sup(2 * x)}`, `10${sup(x + 1)}`, `20${sup(x)}`], hint: "powerTen" };
      }
      return { op: "÷ 2", start: ri(r, 1, 3), next: (x) => x - 1, show: (x) => `2${sup(x)}`, slips: (x) => [`1${sup(x)}`, `2${sup(x - 2)}`, `2${sup(-x)}`], hint: "powerDown" };
    }
  }
}

function trailOf(r: Random, grade: number, d: D): TrailSpec {
  for (let tries = 0; ; tries++) {
    const w = walkOf(r, grade, d);
    let x = w.start;
    const steps: TrailStep[] = [];
    for (let i = 0; i < 4; i++) {
      const y = w.next(x);
      const to = w.show(y);
      const wrong = [...new Set(w.slips(x))].filter((s) => s !== to && s !== w.show(x) && (grade >= 7 || !s.startsWith("−"))).slice(0, 2);
      if (wrong.length < 2 || (grade <= 6 && y < 0)) break;
      const choices = r.shuffle([to, ...wrong]);
      steps.push({ from: w.show(x), to, choices, target: choices.indexOf(to) });
      x = y;
    }
    if (steps.length === 4) return { op: w.op, hint: T(`trail.hint.${w.hint}`), steps };
    if (tries > 200) throw new Error(`forest: no trail for grade ${grade}, level ${d}`);
  }
}

// ———————————————————————————————————————— the old tree

/** Four options, the answer and three slips (the likely ones first, then neighbours). */
function options(r: Random, answer: number, slips: number[], show: (x: number) => string = f, step = 1, min = 0) {
  const right = show(answer);
  const wrong: string[] = [];
  const add = (v: number) => {
    const s = show(round(v));
    if (Number.isFinite(v) && v >= min && s !== right && !wrong.includes(s)) wrong.push(s);
  };
  slips.forEach(add);
  for (let k = 1; wrong.length < 3 && k < 40; k++) r.shuffle([answer + k * step, answer - k * step]).forEach((v) => wrong.length < 3 && add(v));
  const all = r.shuffle([right, ...wrong.slice(0, 3)]);
  return { options: all, answer: all.indexOf(right) };
}
const Q = (id: string, vars: Text["vars"], o: { options: string[]; answer: number }, extra: Text["vars"] = {}): RootQuestion => {
  const shown = o.options[o.answer];
  return {
    prompt: T(`r.${id}`, vars),
    ...o,
    hint: T(`r.${id}.hint`, { ...vars, ...extra }),
    reason: T(`r.${id}.reason`, { ...vars, ...extra, ans: shown }),
  };
};
const labelsQ = (r: Random, id: string, vars: Text["vars"], right: string, wrong: string[], extra: Text["vars"] = {}) => {
  const others = [...new Set(wrong.filter((w) => w !== right))].slice(0, 3);
  const all = r.shuffle([right, ...others]);
  return Q(id, vars, { options: all, answer: all.indexOf(right) }, extra);
};

function rootsOf(r: Random, grade: number, d: D): RootQuestion[] {
  switch (grade) {
    case 1: {
      const b = d === 1 ? 5 : 2;
      const k = d === 2 ? ri(r, 5, 10) : d === 1 ? ri(r, 3, 4) : ri(r, 3, 7);
      const seqText = `${b}, ${2 * b}…`;
      const goal = d === 2 ? 20 : 10;
      const have = ri(r, d === 0 ? 3 : 1, goal - 2);
      const at = ri(r, [6, 10, 13][d], [10, 15, 20][d]);
      const back = ri(r, 2, Math.min(9, at - 1));
      return [
        Q("count", { k, b, seq: seqText }, options(r, k * b, [k + b, (k - 1) * b, (k + 1) * b])),
        Q("makeTen", { a: have, t: goal }, options(r, goal - have, [goal + have, have, goal - have + 1])),
        Q("hopBack", { a: at, b: back }, options(r, at - back, [at + back, at - back + 1, at - back - 1])),
      ];
    }
    case 2: {
      const b = pick(r, [[2, 5, 10], [3, 4], [3, 4, 5, 10]][d]);
      const k = ri(r, 2, d === 2 ? 10 : 5);
      const step = pick(r, [2, 3, 4, 5]);
      const times = ri(r, 2, 4);
      const from = ri(r, step * times + 5, [40, 70, 99][d]);
      const per = pick(r, [2, 3, 4, 5]);
      const groups = ri(r, 2, [5, 8, 10][d]);
      return [
        Q("nests", { k, b }, options(r, k * b, [k + b, (k - 1) * b, (k + 1) * b])),
        Q("back", { a: from, b: step, k: times }, options(r, from - step * times, [from + step * times, from - step, from - step * (times - 1)]), { kb: step * times }),
        Q("share", { n: per * groups, k: per }, options(r, groups, [groups + 1, per * groups - per, groups - 1], f, 1, 1)),
      ];
    }
    case 3: {
      const [a, b] = [[ri(r, 12, 49), ri(r, 2, 5)], [ri(r, 21, 99), ri(r, 6, 9)], [ri(r, 101, 333), ri(r, 2, 3)]][d];
      const [x, den, top] = [["1/2", 2, 1], ["1/4", 4, 1], ["3/4", 4, 3]][d] as [string, number, number];
      const n = ri(r, 3, [40, 60, 99][d]) * den;
      // A kilogram is 1000 grams (MAT.3.1.15), within the grade's 1000.
      const g = [ri(r, 1, 9) * 100, ri(r, 11, 89) * 10, ri(r, 101, 899)][d];
      return [
        Q("rows", { a, b }, options(r, a * b, [a + b, a * b + b, a * b - 10], f, 10)),
        Q("part", { n, x }, options(r, (n / den) * top, [n - (n / den) * top, n / den, n * top], f, 2, 1)),
        Q("mass", { g }, options(r, 1000 - g, [g, 1100 - g, 900 - g], f, 100, 1)),
      ];
    }
    case 4: {
      const den = pick(r, [3, 4, 5, 6, 8]);
      const top = d === 0 ? 1 : ri(r, 2, den - 1);
      const n = den * ri(r, 4, 15);
      const fracId = d === 2 ? "fracLeft" : "fracOf";
      const took = (n / den) * top;
      const k = ri(r, 4, 9);
      const rows = ri(r, 6, [12, 30, 99][d]);
      const rest = ri(r, 1, k - 1);
      const plants = k * rows + rest;
      const km = ri(r, 1, 9);
      const m = [ri(r, 1, 9) * 100, ri(r, 10, 99) * 10, ri(r, 1, 999)][d];
      return [
        Q(fracId, { n, x: `${top}/${den}` }, options(r, d === 2 ? n - took : took, d === 2 ? [took, n - n / den, n / den] : [n - took, n / den, n * top], f, 1, 1)),
        d === 2
          ? Q("plantsLeft", { n: plants, k }, options(r, rest, [rows, k - rest, rest + 1], f, 1, 1), { q: rows })
          : Q("plantRows", { n: plants, k }, options(r, rows, [rows + 1, rest, rows - 1], f, 1, 1), { rem: rest }),
        Q("path", { km, m }, options(r, km * 1000 + m, [km * 100 + m, km + m, km * 1000 + m * 10], f, 100, 1)),
      ];
    }
    case 5: {
      // Denominators one a multiple of the other.
      const [[n1, d1], [n2, d2]] = pick(r, [
        [[1, 4], [3, 8]],
        [[1, 2], [1, 6]],
        [[1, 3], [2, 9]],
        [[2, 5], [3, 10]],
        [[1, 4], [1, 2]],
        [[1, 6], [2, 3]],
        [[3, 10], [1, 5]],
        [[1, 8], [3, 4]],
      ] as [number, number][][]);
      const den = Math.max(d1, d2);
      const sum = n1 * (den / d1) + n2 * (den / d2);
      const fracVars = { a: `${n1}/${d1}`, b: `${n2}/${d2}` };
      const across = `${n1 + n2}/${d1 + d2}`;
      const fracQ =
        d === 2
          ? labelsQ(r, "fracRest", fracVars, mixed(den - sum, den), [mixed(sum, den), `${den - n1 - n2}/${den}`, across, mixed(den - sum + 1, den)])
          : labelsQ(r, "fracAdd", fracVars, mixed(sum, den), [across, `${n1 + n2}/${den}`, mixed(sum + 1, den), mixed(sum - 1, den)].filter((s) => s !== "0"));
      // Decimals ordered: the longest is not the one with most digits.
      const lens = pick(r, [
        [0.5, 0.45, 0.405, 0.38],
        [0.7, 0.65, 0.068, 0.609],
        [1.2, 1.15, 1.105, 1.09],
        [0.9, 0.85, 0.899, 0.09],
        [2.4, 2.35, 2.345, 2.04],
      ]);
      const longest = d !== 1;
      const pickLen = longest ? Math.max(...lens) : Math.min(...lens);
      const orderQ = labelsQ(r, longest ? "longest" : "shortest", {}, f(pickLen), lens.map(f));
      const [days, a, eaten] = [[ri(r, 3, 6), ri(r, 12, 30), ri(r, 5, 20)], [ri(r, 7, 15), ri(r, 25, 60), ri(r, 20, 90)], [ri(r, 12, 30), ri(r, 105, 250), ri(r, 150, 900)]][d];
      return [fracQ, orderQ, Q("steps", { k: days, a, b: eaten }, options(r, days * a - eaten, [days * a + eaten, days * a, (days - 1) * a - eaten], f, 10, 1), { ka: days * a })];
    }
    case 6: {
      const [a, k] = [[ri(r, 12, 48) / 10, ri(r, 3, 9)], [ri(r, 12, 48) / 10, pick(r, [1.5, 2.5, 0.5])], [ri(r, 105, 375) / 100, pick(r, [1.2, 2.4, 0.8])]][d];
      const prod = round(a * k);
      const [p, q] = pick(r, [[12, 8], [15, 10], [9, 6], [20, 12], [14, 21], [18, 24], [10, 25]]);
      const g = gcd(p, q);
      const ratioQ =
        d === 2
          ? labelsQ(r, "ratioWhole", { a: p, b: q }, `${p / gcd(p, p + q)} : ${(p + q) / gcd(p, p + q)}`, [`${q / g} : ${p / g}`, `${p / g} : ${q / g}`, `${q / gcd(q, p + q)} : ${(p + q) / gcd(q, p + q)}`])
          : labelsQ(r, "ratio", { a: p, b: q }, `${p / g} : ${q / g}`, [`${q / g} : ${p / g}`, `${p / gcd(p, p + q)} : ${(p + q) / gcd(p, p + q)}`, `${(p + q) / g} : ${q / g}`]);
      const [ea, eb, en] = [ri(r, 2, 9), ri(r, 3, 20), ri(r, 3, 12)];
      return [
        Q("decMul", { a: f(a), k: f(k) }, options(r, prod, [round(a + k), round(prod * 10), round(prod / 10)], f, 0.1, 0.1)),
        ratioQ,
        Q("expr", { a: ea, b: eb, n: en }, options(r, ea * en + eb, [ea * en, (ea + eb) * en, ea + eb + en], f, 1, 1)),
      ];
    }
    case 7: {
      const a = d === 2 ? pick(r, [1.5, 2.5, 0.5]) : ri(r, 2, 6);
      const per = ri(r, 3, 12);
      const b = round(a * per);
      const c = d === 0 ? a * ri(r, 2, 4) : d === 1 ? ri(r, 3, 12) : pick(r, [3.5, 4.5, 6, 7.5]);
      const birds = round(c * per);
      const kk = ri(r, 3, 9);
      const x = ri(r, 4, 20);
      const extra = ri(r, 5, 40);
      const total = d === 2 ? kk * x - extra : kk * x + extra;
      const [lo, hi] = d === 2 ? [-pick(r, [2.5, 3.5, 4.5, 1.5]), pick(r, [4.5, 6.5, 7.5, 3.5])] : [-ri(r, 2, 12), ri(r, 3, 15)];
      return [
        Q("proportion", { a: f(a), b: f(b), c: f(c) }, options(r, birds, [round(b + c - a), round(c * b), round(b * a / c)], f, 1, 1)),
        Q(d === 2 ? "equationAte" : "equation", { k: kk, b: extra, t: total }, options(r, x, [Math.round(total / kk), x + 1, x - 1], f, 1, 1)),
        Q("warm", { a: f(lo), b: f(hi) }, options(r, round(hi - lo), [round(hi + lo), round(-lo), round(hi - lo + 1)], f, 1, 0)),
      ];
    }
    default: {
      const [base, a, k] = [[2, ri(r, 2, 5), ri(r, 2, 4)], [3, ri(r, 1, 3), ri(r, 2, 3)], [10, ri(r, 2, 4), ri(r, 2, 5)]][d];
      const pw = (b: number, e: number) => `${b}${sup(e)}`;
      const powerQ = labelsQ(r, `grow.${base}`, { A: pw(base, a), k }, pw(base, a + k), [pw(base, a * k), pw(base * k, a), pw(base, a + k + 1), pw(base * base, a + k)]);
      const side = [ri(r, 4, 10), ri(r, 11, 15), ri(r, 16, 25)][d];
      const area = side * side;
      const sideQ = Q("square", { A: area }, options(r, side, [area / 2, area / 4, side + 1], f, 1, 1));
      let root = ri(r, [11, 30, 101][d], [80, 200, 600][d]);
      while (Number.isInteger(Math.sqrt(root))) root++;
      const lo = Math.floor(Math.sqrt(root));
      const between = (x: number) => `${x} < √${root} < ${x + 1}`;
      const half = Math.floor(root / 2);
      const rootQ = labelsQ(r, "between", { n: root }, between(lo), [between(lo - 1), between(lo + 1), between(half), between(lo + 2)], { a: lo, b: lo + 1, aa: lo * lo, bb: (lo + 1) * (lo + 1) });
      return [powerQ, sideQ, rootQ];
    }
  }
}

/** The grade's forest at a level (grades outside 1-8 are taken to the nearest). */
export function forestFor(r: Random, grade: number, d: D): Forest {
  const g = Math.min(8, Math.max(1, Math.round(grade)));
  return { bridge: bridgeOf(r, g, d), leaves: leavesOf(r, g, d), trail: trailOf(r, g, d), roots: rootsOf(r, g, d) };
}

import { formatNumber, formatOperand } from "../operations/curriculum";
import type { Random } from "../random";

/**
 * Sayı Avı's content, grade by grade (8 December 2026, after the MEB programme: Türkiye Yüzyılı Maarif Modeli, the
 * "Sayılar ve Nicelikler" and "İşlemlerden Cebirsel Düşünmeye" themes, read in the programme text). Each grade has
 * four chapters, each a topic of its own year; every one of the six kinds of task in a chapter is drawn from that
 * chapter's topic. The level (Temel, Orta, Zor) is a real step every time: bigger numbers, the next idea of the
 * topic, closer values to tell apart, a missing term instead of a result.
 *
 * Never past the grade's programme: no odd and even in grade 1 (grade 3's), no carrying in grade 1, nothing past 100
 * or 5 × 10 in grade 2, no primes or divisors before grade 6, no negatives before grade 7, no roots before grade 8.
 *
 * By grade:
 * 1. Numbers to 20 and their order; comparing, counting on in fives and tens; adding and subtracting without crossing ten.
 * 2. Tens and ones, rounding to tens; counting in 2s, 3s, 4s, 5s, 10s and patterns; + and − to 100; 1-5 × up to 10.
 * 3. Three digits, rounding to tens and hundreds; odd and even; × and ÷ with the tables to 10; + and − to 1000.
 * 4. Numbers to six digits, rounding to thousands; fractions (unit, same denominator, improper, equivalent, a fraction
 *    of a number); × and ÷ with the shortcuts; patterns and their nth term.
 * 5. Millions; fractions as decimals and percents; order of operations, squares and cubes; patterns.
 * 6. Factors, multiples and primes; divisibility, GCD and LCM; decimals; percents.
 * 7. Integers; rational numbers; signs and operations with rationals; ratio, proportion and equations.
 * 8. Powers (negative exponents too); square roots; scientific notation; real numbers.
 */

export type Level = 0 | 1 | 2;
export interface Text {
  key: string;
  vars?: Record<string, string | number>;
}
export interface Token {
  label: string;
  value: number;
}
/** A question: asked by `prompt`, written as `label` where it must be short (a seal, a portal), answered by `answer`. */
export interface Ex {
  prompt: Text;
  label: string;
  answer: string;
  /** The answer as a whole number, for the dial; null when it is not one (a fraction, a decimal). */
  value: number | null;
  hint: Text;
  /** Wrong answers a child could give; the engine fills up to three with near misses. */
  wrong: string[];
}
/** Twelve stones: four of `yes`, eight of `no`. */
export interface Scan {
  key: string;
  vars?: Text["vars"];
  yes: string[];
  no: string[];
}
export interface Topic {
  scan(d: Level, r: Random): Scan;
  bridge(d: Level, r: Random): Token[];
  ex(d: Level, r: Random): Ex;
  /** The dial's question when `ex` can't be one (its answer is not a whole number, or the dial's range would give it away). */
  dial?(d: Level, r: Random): Ex;
  cipher?(d: Level, r: Random): Ex;
  pairs?(d: Level, r: Random): [string, string][];
}

// --- Helpers. ---

const between = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);
const one = <T>(r: Random, items: readonly T[]): T => items[r.int(0, items.length)];
const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const text = (key: string, vars?: Text["vars"]): Text => (vars ? { key, vars } : { key });
/** A number as written in Turkish: 12,5; −7; 10.000. */
export const n$ = (x: number) => formatNumber(x);
/** An operand: a negative one in brackets unless it opens a sum or a difference. */
const o$ = (x: number, first = false, op: "add" | "subtract" | "multiply" | "divide" = "multiply") => formatOperand(x, first, op);
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const isPrime = (n: number) => n >= 2 && range(2, Math.floor(Math.sqrt(n))).every((d) => n % d !== 0);
const divisorsOf = (n: number) => range(1, n).filter((d) => n % d === 0);
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) => (n < 0 ? "⁻" : "") + [...String(Math.abs(n))].map((d) => SUP[Number(d)]).join("");
const pow = (b: number | string, e: number) => `${b}${sup(e)}`;
const frac = (p: number, q: number) => `${p < 0 ? "−" : ""}${Math.abs(p)}/${q}`;
/** A mixed number: 1 3/4. */
const mixed = (whole: number, p: number, q: number) => `${whole} ${p}/${q}`;

/** Draws until it has `count` different results. */
function distinct<T>(count: number, make: () => T, key: (x: T) => string | number = (x) => String(x)): T[] {
  const out = new Map<string | number, T>();
  for (let i = 0; i < 2000 && out.size < count; i++) {
    const x = make();
    if (!out.has(key(x))) out.set(key(x), x);
  }
  return [...out.values()];
}
const numbers = (r: Random, count: number, make: () => number) => distinct(count, make);
const tokens = (values: number[]) => values.map((v) => ({ label: n$(v), value: v }));
/** Four expressions with four different values. */
const exprTokens = (make: () => [string, number]) => distinct(4, make, ([, v]) => v).map(([label, value]) => ({ label, value }));

/** Draws until both sides are full: at least 6 stones that fit the rule and 10 that do not. */
function sample<T>(make: () => T, ok: (x: T) => boolean, label: (x: T) => string): { yes: string[]; no: string[] } {
  const yes = new Set<string>();
  const no = new Set<string>();
  for (let i = 0; i < 4000 && (yes.size < 6 || no.size < 10); i++) {
    const x = make();
    (ok(x) ? yes : no).add(label(x));
  }
  return { yes: [...yes], no: [...no] };
}
const sampleScan = (key: string, vars: Text["vars"] | undefined, make: () => number, ok: (n: number) => boolean): Scan => ({ key, vars, ...sample(make, ok, n$) });

/** Numbers that fit a rule among a pool. */
function numberScan(key: string, vars: Text["vars"] | undefined, pool: number[], ok: (n: number) => boolean): Scan {
  return { key, vars, yes: pool.filter(ok).map(n$), no: pool.filter((n) => !ok(n)).map(n$) };
}
/** Expressions equal to a target, among near misses. */
function resultScan(key: string, target: number, yes: () => string, no: () => string): Scan {
  return { key, vars: { n: n$(target) }, yes: distinct(6, yes), no: distinct(10, no) };
}

// --- Questions. ---

const calc = (label: string, value: number, hint: string, wrong: number[] = []): Ex => ({
  prompt: text("q.expr", { e: label }),
  label,
  answer: n$(value),
  value,
  hint: text(`hint.${hint}`),
  wrong: wrong.map(n$),
});
/** "12 + ? = 17": the missing term. */
const find = (label: string, value: number, hint: string, wrong: number[] = []): Ex => ({
  prompt: text("q.find", { e: label }),
  label,
  answer: n$(value),
  value,
  hint: text(`hint.${hint}`),
  wrong: wrong.map(n$),
});
const ask = (key: string, vars: Text["vars"], label: string, value: number, hint: string, wrong: number[] = []): Ex => ({
  prompt: text(`q.${key}`, vars),
  label,
  answer: n$(value),
  value,
  hint: text(`hint.${hint}`),
  wrong: wrong.map(n$),
});
/** A question whose answer is written, not a whole number: a fraction, a decimal, a sign. */
const askText = (prompt: Text, label: string, answer: string, hint: string, wrong: string[]): Ex => ({
  prompt,
  label,
  answer,
  value: null,
  hint: text(`hint.${hint}`),
  wrong,
});

/** The next term of a pattern: a, a+k, a+2k, ? */
function nextTerm(start: number, step: number): Ex {
  const terms = [0, 1, 2].map((i) => start + i * step);
  const answer = start + 3 * step;
  const list = terms.map(n$).join(", ");
  return ask("next", { list }, `${list}, ?`, answer, "next", [answer + step, answer + 1, answer - 1, answer + 2]);
}
/** A missing term inside a pattern: a, ?, a+2k, a+3k. */
function missingTerm(start: number, step: number): Ex {
  const answer = start + step;
  const list = [n$(start), "?", n$(start + 2 * step), n$(start + 3 * step)].join(", ");
  return ask("missing", { list }, list, answer, "missing", [answer + 1, answer - 1, start + 2 * step, answer + step]);
}
/** The nth term of a pattern. */
function nthTerm(start: number, step: number, n: number): Ex {
  const answer = start + (n - 1) * step;
  const list = [0, 1, 2].map((i) => n$(start + i * step)).join(", ");
  return ask("nthTerm", { list, n }, `${list}, … (${n})`, answer, "nthTerm", [start + n * step, start + (n - 2) * step, n * step, answer + 1]);
}
/** Rounding to a place: the other neighbour, the wrong place, the number itself as wrong answers. */
function round(n: number, place: number): Ex {
  const answer = Math.round(n / place) * place;
  const other = answer > n ? answer - place : answer + place;
  const coarser = Math.round(n / (place * 10)) * place * 10;
  const finer = Math.round(n / Math.max(1, place / 10)) * Math.max(1, place / 10);
  return ask(`round.${place}`, { n: n$(n) }, `${n$(n)} ≈ ?`, answer, `round.${place}`, [other, coarser, finer, n, answer + place]);
}
/** The place value of a digit (not the last, never 0) of a number whose digits are all different. */
function placeValue(r: Random, digits: number): Ex {
  const first = between(r, 1, 9);
  const s = [first, ...r.shuffle(range(0, 9).filter((x) => x !== first)).slice(0, digits - 1)].join("");
  const n = Number(s);
  const at = one(r, range(0, digits - 2).filter((i) => s[i] !== "0"));
  const digit = Number(s[at]);
  const place = 10 ** (digits - 1 - at);
  return ask("placeValue", { n: n$(n), digit }, `${n$(n)} → ${digit}`, digit * place, "placeValue", [digit, digit * place * 10, digit * (place / 10)]);
}
/** An expanded form: 300 + 40 + 5. */
function expanded(r: Random, digits: number, keepZeros: boolean): [string, number] {
  const parts = range(0, digits - 1)
    .map((p) => (p === 0 ? between(r, 1, 9) : keepZeros && r.next() < 0.3 ? 0 : between(r, 1, 9)) * 10 ** (digits - 1 - p))
    .filter((x) => x > 0);
  return [parts.map(n$).join(" + "), parts.reduce((s, x) => s + x, 0)];
}
/** Three different remainders below the divisor. */
function remainder(a: number, b: number): Ex {
  const answer = a % b;
  const others = range(0, b - 1).filter((x) => x !== answer);
  return ask("remainder", { a: n$(a), b }, `${n$(a)} ÷ ${b} → ?`, answer, "remainder", others);
}

// --- Grade 1: to 20, no carrying. ---

const g1: Topic[] = [
  // Sayılar ve sıra.
  {
    scan(d, r) {
      if (d === 0) {
        const lo = between(r, 1, 8);
        return numberScan("between", { lo, hi: lo + 3 }, range(1, 12), (n) => n >= lo && n <= lo + 3);
      }
      if (d === 1) {
        const lo = between(r, 3, 15);
        return numberScan("between", { lo, hi: lo + 4 }, range(1, 20), (n) => n >= lo && n <= lo + 4);
      }
      // The stones around the window too: 9, 10 next to 11-14.
      const lo = between(r, 5, 13);
      return numberScan("between", { lo, hi: lo + 3 }, range(lo - 4, lo + 7), (n) => n >= lo && n <= lo + 3);
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, 1, 10)));
      if (d === 1) return tokens(numbers(r, 4, () => between(r, 1, 20)));
      const lo = between(r, 10, 14);
      return tokens(numbers(r, 4, () => between(r, lo, lo + 6)));
    },
    ex(d, r) {
      if (d === 0) {
        const n = between(r, 1, 9);
        return ask("after", { n }, `${n} → ?`, n + 1, "after", [n - 1, n + 2, n]);
      }
      if (d === 1) {
        const n = between(r, 11, 20);
        return ask("before", { n }, `? → ${n}`, n - 1, "before", [n + 1, n - 2, n]);
      }
      const a = between(r, 1, 18);
      return ask("between", { a, b: a + 2 }, `${a} < ? < ${a + 2}`, a + 1, "between", [a, a + 2, a + 3]);
    },
    pairs(d, r) {
      // Ten and some ones: 10 + 4 = 14.
      const ones = r.shuffle(range(1, d === 0 ? 5 : 9)).slice(0, 3);
      return ones.map((u) => (d === 2 && r.next() < 0.5 ? [`${u} + 10`, n$(10 + u)] : [`10 + ${u}`, n$(10 + u)]));
    },
  },
  // Karşılaştırma ve ritmik sayma.
  {
    scan(d, r) {
      if (d === 0) {
        const n = between(r, 8, 11);
        return numberScan("greater", { n }, range(1, 15), (x) => x > n);
      }
      if (d === 1) {
        const n = between(r, 6, 12);
        return numberScan("less", { n }, range(1, 20), (x) => x < n);
      }
      const k = one(r, [5, 10]);
      return numberScan(`countBy.${k}`, undefined, range(1, k === 5 ? 60 : 100), (x) => x % k === 0);
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, 1, 15)));
      if (d === 1) return tokens(numbers(r, 4, () => between(r, 1, 10) * 10));
      const lo = between(r, 2, 12);
      return tokens(numbers(r, 4, () => between(r, lo, lo + 6) * 5));
    },
    ex(d, r) {
      if (d === 0) return nextTerm(between(r, 1, 16), 1);
      if (d === 1) return r.next() < 0.5 ? nextTerm(between(r, 1, 6) * 10, 10) : nextTerm(between(r, 1, 14) * 5, 5);
      // Back from 20 in ones and twos.
      return r.next() < 0.5 ? nextTerm(between(r, 10, 20), -1) : nextTerm(between(r, 12, 20), -2);
    },
  },
  // Toplama (without carrying).
  {
    scan(d, r) {
      const sumOf = (n: number, teen: boolean) => () => {
        if (!teen) {
          const a = between(r, 1, n - 1);
          return `${a} + ${n - a}`;
        }
        const a = between(r, 10, n - 1);
        return r.next() < 0.5 ? `${a} + ${n - a}` : `${n - a} + ${a}`;
      };
      if (d === 0) {
        const n = between(r, 5, 9);
        return resultScan("result", n, sumOf(n, false), () => sumOf(one(r, [n - 2, n - 1, n + 1, n + 2].filter((m) => m >= 3 && m <= 10)), false)());
      }
      const n = between(r, d === 1 ? 15 : 16, 19);
      const spread = d === 1 ? [n - 3, n - 2, n + 1, n - 1] : [n - 1, n + 1];
      return resultScan("result", n, sumOf(n, true), () => sumOf(one(r, spread.filter((m) => m >= 12 && m <= 20)), true)());
    },
    bridge(d, r) {
      if (d === 0)
        return exprTokens(() => {
          const a = between(r, 1, 7);
          const b = between(r, 1, 9 - a);
          return [`${a} + ${b}`, a + b];
        });
      // Zor: sums close together, 15 to 19, either way round.
      return exprTokens(() => {
        const s = between(r, d === 2 ? 15 : 11, 19);
        const a = 10 + between(r, 0, s - 11);
        return d === 2 && r.next() < 0.5 ? [`${s - a} + ${a}`, s] : [`${a} + ${s - a}`, s];
      });
    },
    ex(d, r) {
      if (d === 0) {
        const a = between(r, 1, 7);
        const b = between(r, 1, 9 - a);
        return calc(`${a} + ${b}`, a + b, "add", [a + b + 1, a + b - 1, Math.max(a, b)]);
      }
      const a = between(r, 10, 17);
      const b = between(r, 1, Math.max(1, 9 - (a % 10)));
      if (d === 1) return calc(`${a} + ${b}`, a + b, "add", [a + b + 1, a + b - 1, a + b + 10]);
      return find(`${a} + ? = ${a + b}`, b, "findAdd", [a + b, b + 1, b - 1]);
    },
  },
  // Çıkarma (without breaking a ten).
  {
    scan(d, r) {
      const diffOf = (n: number, teen: boolean) => () => {
        if (!teen) {
          const a = between(r, n + 1, 9);
          return `${a} − ${a - n}`;
        }
        const y = between(r, 1, 19 - n);
        return `${n + y} − ${y}`;
      };
      if (d === 0) {
        const n = between(r, 1, 5);
        return resultScan("result", n, diffOf(n, false), () => diffOf(one(r, [n - 1, n + 1, n + 2].filter((m) => m >= 1 && m <= 6)), false)());
      }
      const n = between(r, 11, 15);
      const near = d === 1 ? [n - 2, n + 2, n + 1] : [n - 1, n + 1];
      // At Zor, sums that make the same number too: 13 + 2 next to 18 − 3.
      const plus = () => {
        const a = 10 + between(r, 0, n - 11);
        return `${a} + ${n - a}`;
      };
      const yes = d === 2 ? () => (r.next() < 0.4 ? plus() : diffOf(n, true)()) : diffOf(n, true);
      return resultScan("result", n, yes, () => diffOf(one(r, near.filter((m) => m >= 10 && m <= 16)), true)());
    },
    bridge(d, r) {
      if (d === 0)
        return exprTokens(() => {
          const a = between(r, 3, 9);
          const b = between(r, 1, a - 1);
          return [`${a} − ${b}`, a - b];
        });
      return exprTokens(() => {
        const a = between(r, 12, 19);
        const b = between(r, 1, a % 10);
        return [`${a} − ${b}`, a - b];
      });
    },
    ex(d, r) {
      if (d === 0) {
        const a = between(r, 3, 9);
        const b = between(r, 1, a - 1);
        return calc(`${a} − ${b}`, a - b, "sub", [a - b + 1, a + b, a - b - 1]);
      }
      const a = between(r, 12, 19);
      const b = between(r, 1, a % 10);
      if (d === 1) return calc(`${a} − ${b}`, a - b, "sub", [a - b + 1, a - b - 1, a + b]);
      return r.next() < 0.5
        ? find(`${a} − ? = ${a - b}`, b, "findSub", [a - b, b + 1, a])
        : find(`? − ${b} = ${a - b}`, a, "findSub", [a - 2 * b, a + 1, a - b]);
    },
  },
];

// --- Grade 2: to 100. ---

const g2: Topic[] = [
  // Onluk ve birlik, onluğa yuvarlama.
  {
    scan(d, r) {
      if (d === 0) {
        const t = between(r, 2, 8);
        return numberScan("tens", { t }, numbers(r, 30, () => between(r, 10, 99)).concat(range(t * 10, t * 10 + 9)), (n) => Math.floor(n / 10) === t);
      }
      if (d === 1) {
        const u = between(r, 1, 9);
        return numberScan("ones", { u }, range(10, 99), (n) => n % 10 === u);
      }
      const n = between(r, 3, 8) * 10;
      return numberScan("roundTo.10", { n }, range(n - 14, n + 14), (x) => Math.round(x / 10) * 10 === n);
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, 10, 99)));
      // The same digits the other way round: 47 and 74; the same tens: 43, 48.
      if (d === 1) {
        const [x, y] = r.shuffle(range(1, 9)).slice(0, 2);
        const more = distinct(2, () => (r.next() < 0.5 ? 10 * x : 10 * y) + between(r, 0, 9)).filter((v) => v !== 10 * x + y && v !== 10 * y + x);
        return tokens([10 * x + y, 10 * y + x, ...more, ...distinct(4, () => 10 * x + between(r, 0, 9))].filter((v, i, all) => all.indexOf(v) === i).slice(0, 4));
      }
      return exprTokens(() => {
        const t = between(r, 3, 8);
        const u = between(r, 0, 19);
        return r.next() < 0.5 ? [`${t * 10} + ${u}`, t * 10 + u] : [n$(t * 10 + u), t * 10 + u];
      });
    },
    ex(d, r) {
      const t = between(r, 1, 8);
      if (d === 0) {
        const u = between(r, 0, 9);
        return ask("tensOnes", { t, u }, `${t * 10} + ${u}`, 10 * t + u, "tensOnes", [10 * u + t, t + u, 10 * t + u + 10]);
      }
      if (d === 1) {
        // More than nine ones: 3 onluk 14 birlik.
        const u = between(r, 10, 19);
        return ask("tensOnes", { t, u }, `${t * 10} + ${u}`, 10 * t + u, "regroup", [10 * t + u - 10, 10 * (t + u), t * 10 + (u % 10)]);
      }
      return round(between(r, 11, 94), 10);
    },
    dial(d, r) {
      const t = between(r, 1, 8);
      const u = d === 0 ? between(r, 0, 9) : between(r, 10, 19);
      return ask("tensOnes", { t, u }, `${t * 10} + ${u}`, 10 * t + u, d === 0 ? "tensOnes" : "regroup");
    },
    pairs(d, r) {
      return distinct(3, () => {
        const t = between(r, 1, 8);
        const u = d === 0 ? between(r, 1, 9) : between(r, 10, 19);
        return [`${t * 10} + ${u}`, n$(t * 10 + u)] as [string, string];
      }, ([, v]) => v);
    },
  },
  // Ritmik sayma ve örüntüler.
  {
    scan(d, r) {
      if (d === 0) {
        const k = one(r, [5, 10]);
        return numberScan(`countBy.${k}`, undefined, range(1, 100), (x) => x % k === 0);
      }
      if (d === 1) return numberScan("countBy.2", undefined, range(1, 40), (x) => x % 2 === 0);
      const k = one(r, [3, 4]);
      return numberScan(`countBy.${k}`, undefined, range(1, k * 10), (x) => x % k === 0);
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, 1, 10) * 10));
      if (d === 1) return tokens(numbers(r, 4, () => between(r, 2, 20) * 5));
      const lo = between(r, 20, 80);
      return tokens(numbers(r, 4, () => between(r, lo, lo + 9)));
    },
    ex(d, r) {
      if (d === 0) return r.next() < 0.5 ? nextTerm(between(r, 1, 6) * 10, 10) : nextTerm(between(r, 1, 14) * 5, 5);
      if (d === 1) return r.next() < 0.5 ? nextTerm(between(r, 2, 40) * 2, 2) : nextTerm(between(r, 5, 10) * 10, -10);
      const k = one(r, [3, 4]);
      return r.next() < 0.5 ? missingTerm(k * between(r, 1, 5), k) : nextTerm(k * between(r, 5, 9), -k);
    },
  },
  // Toplama ve çıkarma (to 100).
  {
    scan(d, r) {
      const n = between(r, 30, 90);
      const make = (m: number) => () => {
        const b = d === 0 ? between(r, 1, 9) : between(r, 11, 39);
        if ((r.next() < 0.5 || m + b > 100) && m - b >= 10) return `${m - b} + ${b}`;
        return `${m + b} − ${b}`;
      };
      const target = n;
      const near = d === 2 ? [target - 1, target + 1, target - 10, target + 10] : [target - 2, target + 2, target - 5, target + 5];
      return resultScan("result", target, make(target), () => make(one(r, near.filter((m) => m >= 20 && m <= 99)))());
    },
    bridge(d, r) {
      return exprTokens(() => {
        const a = between(r, 20, 79);
        const b = between(r, d === 0 ? 1 : 11, d === 0 ? 9 : Math.min(99 - a, 40));
        return r.next() < 0.5 && a + b <= 100 ? [`${a} + ${b}`, a + b] : [`${a + b} − ${b}`, a];
      });
    },
    ex(d, r) {
      if (d === 0) {
        const a = between(r, 2, 8) * 10 + between(r, 1, 4);
        const b = between(r, 1, 5);
        return r.next() < 0.5 ? calc(`${a} + ${b}`, a + b, "add", [a + b + 10, a + b - 1, a + b + 1]) : calc(`${a} − ${b}`, a - b, "sub", [a - b - 10, a - b + 1, a + b]);
      }
      const a = between(r, 23, 68);
      const b = between(r, 14, 31);
      if (d === 1)
        return r.next() < 0.5 ? calc(`${a} + ${b}`, a + b, "add", [a + b - 10, a + b + 10, a + b + 1]) : calc(`${a + b} − ${b}`, a, "sub", [a + 10, a - 10, a + 1]);
      return r.next() < 0.5 ? find(`? + ${b} = ${a + b}`, a, "findAdd", [a + b, a - 10, a + 10]) : find(`${a + b} − ? = ${a}`, b, "findSub", [b + 10, b - 10, a]);
    },
  },
  // Çarpma ve bölme (1-5 × up to 10; up to 20 ÷ 2-5).
  {
    scan(d, r) {
      const n = d === 0 ? one(r, [20, 30, 40]) : d === 1 ? one(r, [12, 18, 24, 30]) : one(r, [4, 6]);
      const facts: [string, number][] = [];
      for (let a = 1; a <= 5; a++) for (let b = 2; b <= 10; b++) if (a > 1) facts.push([`${a} × ${b}`, a * b], [`${b} × ${a}`, a * b]);
      for (let q = 2; q <= 10; q++) for (let k = 2; k <= 5; k++) if (q * k <= 20) facts.push([`${q * k} ÷ ${k}`, q]);
      const yes = facts.filter(([, v]) => v === n).map(([l]) => l);
      const no = facts.filter(([, v]) => v !== n && Math.abs(v - n) <= (d === 2 ? 4 : 8)).map(([l]) => l);
      return { key: "result", vars: { n }, yes: [...new Set(yes)], no: [...new Set(no)] };
    },
    bridge(d, r) {
      return exprTokens(() => {
        const a = d === 0 ? one(r, [2, 5, 10]) : between(r, 2, 5);
        const b = between(r, 2, d === 0 ? 5 : 10);
        if (d === 2 && r.next() < 0.4) {
          const k = between(r, 2, 5);
          const q = between(r, 2, Math.floor(20 / k));
          return [`${q * k} ÷ ${k}`, q];
        }
        return [`${a} × ${b}`, a * b];
      });
    },
    ex(d, r) {
      if (d === 0) {
        const a = one(r, [2, 5, 10]);
        const b = between(r, 2, a === 10 ? 5 : 10);
        return calc(`${a} × ${b}`, a * b, "mul", [a * b + a, a * b - a, a + b]);
      }
      if (d === 1) {
        if (r.next() < 0.5) {
          const a = one(r, [3, 4]);
          const b = between(r, 2, 10);
          return calc(`${b} × ${a}`, a * b, "mul", [a * b + a, a * b - a, a + b]);
        }
        const k = between(r, 2, 5);
        const q = between(r, 2, Math.floor(20 / k));
        return calc(`${q * k} ÷ ${k}`, q, "div", [q + 1, q - 1, q * k - k]);
      }
      const a = between(r, 2, 5);
      const b = between(r, 2, 10);
      if (r.next() < 0.6) return find(`${a} × ? = ${a * b}`, b, "findMul", [a * b - a, b + 1, b - 1]);
      const q = between(r, 2, Math.floor(20 / a));
      return find(`? ÷ ${a} = ${q}`, a * q, "findDiv", [q + a, a * q + a, a * q - a]);
    },
  },
];

// --- Grade 3: to 1000. ---

const g3: Topic[] = [
  // Üç basamaklı sayılar, onluğa ve yüzlüğe yuvarlama.
  {
    scan(d, r) {
      if (d === 0) {
        const h = between(r, 2, 8);
        return numberScan("hundreds", { h }, numbers(r, 24, () => between(r, 100, 999)).concat(numbers(r, 8, () => h * 100 + between(r, 0, 99))), (n) => Math.floor(n / 100) === h);
      }
      if (d === 1) {
        const t = between(r, 1, 9);
        return numberScan("tens", { t }, numbers(r, 24, () => between(r, 100, 999)).concat(numbers(r, 8, () => between(r, 1, 9) * 100 + t * 10 + between(r, 0, 9))), (n) => Math.floor(n / 10) % 10 === t);
      }
      const n = between(r, 2, 8) * 100;
      return numberScan("roundTo.100", { n: n$(n) }, numbers(r, 40, () => between(r, n - 120, n + 120)), (x) => Math.round(x / 100) * 100 === n);
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, 100, 999)));
      if (d === 1) {
        const h = between(r, 1, 9);
        return tokens(numbers(r, 4, () => h * 100 + between(r, 0, 99)));
      }
      // The same three digits: 405, 450, 504, 540.
      const digits = r.shuffle(range(1, 9)).slice(0, 2).concat(one(r, [0, between(r, 1, 9)]));
      const perms = [...new Set([[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map(([a, b, c]) => digits[a] * 100 + digits[b] * 10 + digits[c]).filter((v) => v >= 100))];
      return perms.length >= 4 ? tokens(r.shuffle(perms).slice(0, 4)) : tokens(numbers(r, 4, () => digits[0] * 100 + between(r, 0, 99)));
    },
    ex(d, r) {
      const h = between(r, 1, 9);
      const t = between(r, 0, 9);
      const u = between(r, 0, 9);
      if (d === 0) return ask("place3", { h, t, u }, `${h * 100} + ${t * 10} + ${u}`, 100 * h + 10 * t + u, "place3", [100 * h + 10 * u + t, 100 * t + 10 * h + u, h + t + u]);
      if (d === 1) {
        if (r.next() < 0.5) return round(between(r, 101, 989), 10);
        // More than nine tens: 3 yüzlük 12 onluk 5 birlik.
        const h2 = between(r, 1, 8);
        const t2 = between(r, 10, 19);
        return ask("place3", { h: h2, t: t2, u }, `${h2 * 100} + ${t2 * 10} + ${u}`, 100 * h2 + 10 * t2 + u, "regroup", [100 * h2 + 10 * (t2 - 10) + u, 100 * (h2 + t2) + u, 100 * h2 + 10 * t2 + u + 100]);
      }
      return round(between(r, 101, 949), 100);
    },
    dial(d, r) {
      const [label, value] = expanded(r, 3, d > 0);
      return ask("expanded", { e: label }, label, value, "place3");
    },
    pairs(d, r) {
      return distinct(3, () => expanded(r, 3, d > 0), ([, v]) => v).map(([l, v]) => [l, n$(v)] as [string, string]);
    },
  },
  // Tek, çift ve örüntüler.
  {
    scan(d, r) {
      if (d === 0) return sampleScan("even", undefined, () => between(r, 10, 99), (n) => n % 2 === 0);
      if (d === 1) return sampleScan("odd", undefined, () => between(r, 100, 999), (n) => n % 2 === 1);
      // Odd + odd and even + even are even: MEB 3.1.6.
      const sum = () => `${between(r, 11, 99)} + ${between(r, 11, 99)}`;
      const all = distinct(40, sum);
      const value = (s: string) => s.split(" + ").reduce((x, y) => x + Number(y), 0);
      return { key: "sumEven", yes: all.filter((s) => value(s) % 2 === 0), no: all.filter((s) => value(s) % 2 === 1) };
    },
    bridge(d, r) {
      const step = d === 0 ? one(r, [2, 5, 10]) : d === 1 ? one(r, [25, 50, 100]) : one(r, [3, 6, 7, 9]);
      const start = between(r, 1, 40) * (d === 1 ? 5 : 1) + 100;
      return tokens(r.shuffle(range(0, 5)).slice(0, 4).map((i) => start + i * step));
    },
    ex(d, r) {
      if (d === 0) return nextTerm(between(r, 100, 900), one(r, [2, 5, 10, 20]));
      if (d === 1) return r.next() < 0.5 ? nextTerm(between(r, 1, 8) * 50, one(r, [25, 50, 100])) : nextTerm(between(r, 50, 99) * 10, -one(r, [10, 50, 100]));
      return missingTerm(between(r, 100, 800), one(r, [3, 6, 7, 8, 9, 12, 15]));
    },
  },
  // Çarpma ve bölme.
  {
    scan(d, r) {
      const n = d === 0 ? one(r, [18, 24, 36, 40]) : d === 1 ? one(r, [48, 60, 72, 84, 90]) : one(r, [96, 120, 144]);
      const facts: [string, number][] = [];
      for (let a = 2; a <= 10; a++) for (let b = 2; b <= (d === 0 ? 10 : 48); b++) facts.push([`${a} × ${b}`, a * b], [`${b} × ${a}`, a * b]);
      for (let k = 2; k <= 9; k++) for (let q = 2; q * k <= 99; q++) facts.push([`${q * k} ÷ ${k}`, q]);
      const yes = facts.filter(([, v]) => v === n).map(([l]) => l);
      const no = facts.filter(([, v]) => v !== n && Math.abs(v - n) <= (d === 2 ? 4 : 6)).map(([l]) => l);
      return { key: "result", vars: { n }, yes: [...new Set(yes)], no: [...new Set(no)] };
    },
    bridge(d, r) {
      return exprTokens(() => {
        if (d === 0) {
          const a = between(r, 6, 9);
          const b = between(r, 2, 10);
          return [`${a} × ${b}`, a * b];
        }
        if (d === 1) {
          const a = between(r, 11, 30);
          const b = between(r, 2, 6);
          return r.next() < 0.5 || a * b > 99 ? [`${a} × ${b}`, a * b] : [`${a * b} ÷ ${b}`, a];
        }
        const a = between(r, 11, 30);
        const b = between(r, 11, 30);
        return a * b <= 999 ? [`${a} × ${b}`, a * b] : [`${a} × 10`, a * 10];
      });
    },
    ex(d, r) {
      if (d === 0) {
        const a = between(r, 6, 9);
        const b = between(r, 3, 10);
        return r.next() < 0.6 ? calc(`${a} × ${b}`, a * b, "mul", [a * b + a, a * b - a, a * (b + 2)]) : calc(`${a * b} ÷ ${a}`, b, "div", [b + 1, b - 1, a]);
      }
      if (d === 1) {
        const kind = between(r, 0, 2);
        if (kind === 0) {
          const a = between(r, 12, 49);
          const b = between(r, 3, 9);
          return calc(`${a} × ${b}`, a * b, "mul", [a * b + 10, a * b - b, a * b + b]);
        }
        if (kind === 1) {
          const a = between(r, 12, 99);
          const by = a <= 9 ? 100 : 10;
          return calc(`${a} × ${by}`, a * by, "times10", [a * by * 10, a, a * by / 10 + a]);
        }
        const k = between(r, 2, 8);
        const q = between(r, 11, Math.floor(99 / k));
        return calc(`${q * k} ÷ ${k}`, q, "div", [q + 1, q - 1, q + 10]);
      }
      if (r.next() < 0.5) {
        const a = between(r, 11, 31);
        const b = between(r, 11, Math.floor(999 / a));
        return calc(`${a} × ${b}`, a * b, "mul2", [a * b + a, a * b - b, a * b + 10]);
      }
      const b = between(r, 4, 9);
      let a = between(r, 20, 99);
      if (a % b === 0) a += 1;
      return remainder(a, b);
    },
  },
  // Toplama ve çıkarma (to 1000).
  {
    scan(d, r) {
      const n = between(r, 300, 900);
      const make = (m: number) => () => {
        const b = d === 0 ? between(r, 1, 9) * 10 : between(r, 101, Math.min(m - 101, 499));
        return (r.next() < 0.5 || m + b > 999) && m - b >= 100 ? `${m - b} + ${b}` : m + b <= 999 ? `${m + b} − ${b}` : `${m - b} + ${b}`;
      };
      const near = d === 2 ? [n - 1, n + 1, n - 10, n + 10, n - 100, n + 100] : [n - 20, n + 20, n - 100, n + 100];
      return resultScan("result", n, make(n), () => make(one(r, near))());
    },
    bridge(d, r) {
      return exprTokens(() => {
        const a = between(r, 120, 680);
        const b = d === 0 ? between(r, 1, 9) * 10 : between(r, 101, 299);
        return r.next() < 0.5 ? [`${a} + ${b}`, a + b] : [`${a + b} − ${b}`, a];
      });
    },
    ex(d, r) {
      if (d === 0) {
        const a = between(r, 1, 6) * 100 + between(r, 1, 4) * 10 + between(r, 1, 4);
        const b = between(r, 1, 3) * 100 + between(r, 1, 5) * 10 + between(r, 1, 5);
        return calc(`${a} + ${b}`, a + b, "add", [a + b + 10, a + b - 100, a + b + 1]);
      }
      const a = between(r, 168, 579);
      const b = between(r, 137, 399);
      if (d === 1) return r.next() < 0.5 ? calc(`${a} + ${b}`, a + b, "add", [a + b - 10, a + b + 10, a + b - 100]) : calc(`${a + b} − ${b}`, a, "sub", [a + 10, a - 10, a + 100]);
      return r.next() < 0.5 ? find(`? + ${b} = ${a + b}`, a, "findAdd", [a + b, a - 10, a + 10]) : find(`${a + b} − ? = ${a}`, b, "findSub", [b + 10, b - 10, b + 100]);
    },
  },
];

// --- Grade 4: six digits, fractions. ---

const g4: Topic[] = [
  // Büyük sayılar, yuvarlama.
  {
    scan(d, r) {
      const place = d === 0 ? 100 : d === 1 ? 1000 : 10000;
      const n = between(r, 12, 98) * place;
      return numberScan(`roundTo.${place}`, { n: n$(n) }, numbers(r, 40, () => between(r, n - 1.3 * place, n + 1.3 * place)), (x) => Math.round(x / place) * place === n);
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, 1000, 9999)));
      if (d === 1) {
        const top = between(r, 10, 99) * 1000;
        return tokens(numbers(r, 4, () => top + between(r, 0, 999)));
      }
      const digits = r.shuffle(range(1, 9)).slice(0, 3);
      const make = () => Number(r.shuffle(digits).concat([0, 5, 7]).join(""));
      return tokens(numbers(r, 4, make));
    },
    ex(d, r) {
      if (d === 0) return placeValue(r, 4);
      if (d === 1) return round(between(r, 10101, 98949), 100);
      return round(between(r, 101001, 989499), 1000);
    },
    dial(d, r) {
      const [label, value] = expanded(r, d === 0 ? 4 : d === 1 ? 5 : 6, true);
      return ask("expanded", { e: label }, label, value, "expanded");
    },
    pairs(d, r) {
      return distinct(3, () => expanded(r, d === 0 ? 4 : d === 1 ? 5 : 6, true), ([, v]) => v).map(([l, v]) => [l, n$(v)] as [string, string]);
    },
  },
  // Kesirler.
  {
    scan(d, r) {
      if (d === 0) {
        const [p, q] = one(r, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4]] as const);
        const yes = range(2, 6).map((k) => frac(p * k, q * k));
        const no = distinct(10, () => {
          const den = q * between(r, 2, 6);
          const num = between(r, 1, den - 1);
          return num * q === p * den ? frac(num + 1, den) : frac(num, den);
        }).filter((s) => !yes.includes(s));
        return { key: "equivalent", vars: { f: frac(p, q) }, yes, no };
      }
      if (d === 1) {
        // Improper fractions: more than a whole.
        const pick = () => {
          const den = between(r, 2, 9);
          return frac(between(r, 1, 2 * den), den);
        };
        const all = distinct(40, pick);
        const value = (s: string) => Number(s.split("/")[0]) / Number(s.split("/")[1]);
        return { key: "improper", yes: all.filter((s) => value(s) > 1), no: all.filter((s) => value(s) < 1) };
      }
      const den = one(r, [12, 13, 14, 15]);
      const a = between(r, 9, 10);
      return { key: "fractionGreater", vars: { f: frac(a, den) }, yes: range(a + 1, a + 8).map((p) => frac(p, den)), no: range(1, a - 1).map((p) => frac(p, den)) };
    },
    bridge(d, r) {
      if (d === 0) return distinct(4, () => between(r, 2, 10)).map((q) => ({ label: frac(1, q), value: 1 / q }));
      if (d === 1) {
        const den = between(r, 5, 12);
        return distinct(4, () => between(r, 1, den + 4)).map((p) => ({ label: frac(p, den), value: p / den }));
      }
      // Improper and mixed, in quarters or thirds: 7/4, 1 1/2, 5/4, 2.
      const q = one(r, [3, 4, 5]);
      return distinct(4, () => between(r, q + 1, 3 * q - 1), (x) => x).map((p) => (r.next() < 0.5 ? { label: frac(p, q), value: p / q } : { label: p % q === 0 ? String(p / q) : mixed(Math.floor(p / q), p % q, q), value: p / q }));
    },
    ex(d, r) {
      const q = between(r, 2, 9);
      if (d === 0) {
        const w = q * between(r, 3, 12);
        return ask("fractionOf", { w, f: frac(1, q) }, `${w} → ${frac(1, q)}`, w / q, "fractionOf", [w - w / q, w * q, w / q + 1]);
      }
      const p = between(r, 2, q - 1 > 2 ? q - 1 : 2);
      const den = Math.max(q, p + 1);
      const w = den * between(r, 3, 15);
      if (d === 1) return ask("fractionOf", { w, f: frac(p, den) }, `${w} → ${frac(p, den)}`, (w / den) * p, "fractionOf", [w / den, w - (w / den) * p, (w / den) * (p + 1)]);
      const part = (w / den) * p;
      return ask("wholeFrom", { f: frac(p, den), p: part }, `${frac(p, den)} → ${part}`, w, "wholeFrom", [(part / p) * (den - 1), part * den, part + w / den]);
    },
    cipher(d, r) {
      // Which fraction is bigger.
      if (d === 0) {
        const qs = r.shuffle(range(2, 10)).slice(0, 4);
        const best = Math.min(...qs);
        return askText(text("q.largest"), "", frac(1, best), "unitFractions", qs.filter((q) => q !== best).map((q) => frac(1, q)));
      }
      const den = between(r, 5, 12);
      const ps = r.shuffle(range(1, den + 3)).slice(0, 4);
      const best = Math.max(...ps);
      return askText(text("q.largest"), "", frac(best, den), "sameDenominator", ps.filter((p) => p !== best).map((p) => frac(p, den)));
    },
    pairs(d, r) {
      if (d === 0)
        return distinct(3, () => {
          const [p, q] = one(r, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [1, 5]] as const);
          const k = between(r, 2, 4);
          return [frac(p, q), frac(p * k, q * k)] as [string, string];
        }, ([a]) => a);
      return distinct(3, () => {
        const q = between(r, 2, 6);
        const whole = between(r, 1, d === 1 ? 2 : 4);
        const p = between(r, 1, q - 1);
        return [frac(whole * q + p, q), mixed(whole, p, q)] as [string, string];
      }, ([a]) => a);
    },
  },
  // Çarpma ve bölme.
  {
    scan(d, r) {
      const n = d === 0 ? one(r, [120, 240, 360, 480]) : d === 1 ? one(r, [1200, 2400, 3600]) : one(r, [600, 840, 960]);
      const facts: [string, number][] = [];
      if (d === 1) {
        for (const base of [12, 24, 36, 48, 6, 4, 3, 8, 2]) for (const by of [10, 100, 1000, 50, 25, 200, 300, 400, 150]) facts.push([`${base} × ${by}`, base * by]);
        for (const big of [12000, 24000, 36000, 48000, 120000, 240000, 360000]) for (const by of [10, 100, 1000]) facts.push([`${n$(big)} ÷ ${by}`, big / by]);
      } else {
        for (let a = 2; a <= 9; a++) for (let b = 11; b * a <= 999; b++) facts.push([`${b} × ${a}`, a * b], [`${a * b} ÷ ${a}`, b]);
        if (d === 2) for (let a = 11; a <= 40; a++) for (let b = 11; a * b <= 999; b++) facts.push([`${a} × ${b}`, a * b]);
      }
      const yes = [...new Set(facts.filter(([, v]) => v === n).map(([l]) => l))];
      const no = [...new Set(facts.filter(([, v]) => v !== n && (d === 1 || Math.abs(v - n) <= n / (d === 2 ? 12 : 4))).map(([l]) => l))];
      return { key: "result", vars: { n: n$(n) }, yes, no };
    },
    bridge(d, r) {
      return exprTokens(() => {
        if (d === 0) {
          const a = between(r, 101, 333);
          const b = between(r, 2, 3);
          return [`${a} × ${b}`, a * b];
        }
        if (d === 1) {
          const a = between(r, 12, 99);
          const by = one(r, [10, 100, 25, 50]);
          return [`${a} × ${by}`, a * by];
        }
        const a = between(r, 101, 299);
        const b = between(r, 11, 33);
        return [`${a} × ${b}`, a * b];
      });
    },
    ex(d, r) {
      if (d === 0) {
        const a = between(r, 112, 329);
        const b = between(r, 3, 9);
        if (r.next() < 0.5) return calc(`${a} × ${b}`, a * b, "mul", [a * b + 10, a * b - b, a * b + 100]);
        const q = between(r, Math.ceil(100 / b), Math.floor(999 / b));
        return calc(`${q * b} ÷ ${b}`, q, "div", [q + 1, q - 1, q * 10]);
      }
      if (d === 1) {
        const kind = between(r, 0, 2);
        if (kind === 0) {
          const a = between(r, 12, 99);
          const by = one(r, [10, 100, 1000]) * between(r, 1, 9);
          return calc(`${a} × ${n$(by)}`, a * by, "times10", [a * by * 10, a * by / 10, a * by + by]);
        }
        if (kind === 1) {
          const a = between(r, 2, 99) * 1000;
          const by = one(r, [10, 100, 1000]);
          return calc(`${n$(a)} ÷ ${n$(by)}`, a / by, "times10", [a / by / 10, a / by * 10, a / by + 1]);
        }
        const a = between(r, 3, 40) * 4;
        const by = one(r, [5, 25, 50]);
        return calc(`${a} × ${by}`, a * by, "times25", [a * by + by, a * by - by, a * by * 10]);
      }
      if (r.next() < 0.5) {
        const a = between(r, 112, 499);
        const b = between(r, 12, 39);
        return calc(`${a} × ${b}`, a * b, "mul2", [a * b + a, a * b - a, a * b + 100]);
      }
      const b = between(r, 4, 9);
      let a = between(r, 101, 999);
      if (a % b === 0) a += 1;
      return remainder(a, b);
    },
  },
  // Örüntüler ve toplama-çıkarma.
  {
    scan(d, r) {
      const k = d === 0 ? one(r, [25, 50]) : d === 1 ? one(r, [125, 250, 75]) : one(r, [36, 45, 64, 99]);
      const a = between(r, 1, 30) * (d === 2 ? 7 : 5);
      const terms = range(0, 9).map((i) => a + i * k);
      const no = distinct(14, () => one(r, terms) + one(r, [-10, 10, -5, 5, -1, 1, k / 5].map(Math.round)), (x) => x).filter((x) => !terms.includes(x) && x > 0);
      return { key: "patternTerms", vars: { a: n$(a), k: n$(k) }, yes: terms.slice(1).map(n$), no: no.map(n$) };
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, 1000, 9999)));
      return exprTokens(() => {
        const a = between(r, 1200, 6800);
        const b = between(r, 1100, 3100);
        return r.next() < 0.5 ? [`${a} + ${b}`, a + b] : [`${a + b} − ${b}`, a];
      });
    },
    ex(d, r) {
      if (d === 0) {
        const a = between(r, 1234, 5678);
        const b = between(r, 1234, 3999);
        return r.next() < 0.5 ? calc(`${a} + ${b}`, a + b, "add", [a + b - 10, a + b + 100, a + b - 1000]) : calc(`${a + b} − ${b}`, a, "sub", [a + 10, a - 100, a + 1000]);
      }
      if (d === 1) return r.next() < 0.5 ? nextTerm(between(r, 1, 40) * 25, one(r, [125, 250, 75])) : nextTerm(between(r, 50, 99) * 100, -one(r, [250, 500, 1000]));
      return nthTerm(between(r, 2, 30), between(r, 3, 15), between(r, 10, 20));
    },
  },
];

// --- Grade 5: millions; fractions as decimals and percents; squares and cubes. ---

const g5: Topic[] = [
  // Büyük sayılar.
  {
    scan(d, r) {
      const place = d === 0 ? 1000 : d === 1 ? 10000 : 100000;
      const n = between(r, d === 2 ? 12 : 102, d === 2 ? 98 : 998) * place;
      return numberScan(`roundTo.${place}`, { n: n$(n) }, numbers(r, 40, () => between(r, n - 1.3 * place, n + 1.3 * place)), (x) => Math.round(x / place) * place === n);
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, 100000, 999999)));
      const top = between(r, 1, 9) * 1000000;
      if (d === 1) return tokens(numbers(r, 4, () => top + between(r, 0, 999) * 1000));
      const digits = r.shuffle(range(1, 9)).slice(0, 4);
      return tokens(numbers(r, 4, () => Number([...r.shuffle(digits), 0, 0, 0, 0].join(""))));
    },
    ex(d, r) {
      if (d === 0) return placeValue(r, 6);
      if (d === 1) return round(between(r, 101001, 989999), 10000);
      return placeValue(r, 8);
    },
    dial(d, r) {
      const [label, value] = expanded(r, d === 0 ? 5 : 6, true);
      return ask("expanded", { e: label }, label, value, "expanded");
    },
    pairs(d, r) {
      return distinct(3, () => expanded(r, d === 0 ? 5 : d === 1 ? 6 : 7, true), ([, v]) => v).map(([l, v]) => [l, n$(v)] as [string, string]);
    },
  },
  // Kesirler, ondalık ve yüzde gösterimleri.
  {
    scan(d, r) {
      const reps: [string, number][] = [
        ["1/2", 0.5], ["1/4", 0.25], ["3/4", 0.75], ["1/5", 0.2], ["2/5", 0.4], ["3/5", 0.6], ["4/5", 0.8], ["1/10", 0.1], ["3/10", 0.3], ["7/10", 0.7], ["9/10", 0.9],
        ["0,35", 0.35], ["0,45", 0.45], ["0,55", 0.55], ["0,65", 0.65], ["0,15", 0.15], ["0,85", 0.85], ["0,4", 0.4], ["0,6", 0.6],
        ["%30", 0.3], ["%45", 0.45], ["%55", 0.55], ["%70", 0.7], ["%20", 0.2], ["%95", 0.95], ["%5", 0.05],
      ];
      const cut = d === 0 ? 0.5 : d === 1 ? one(r, [0.4, 0.6]) : one(r, [0.45, 0.55, 0.65]);
      const pool = reps.filter(([label, v]) => v !== cut && (d === 0 ? !label.startsWith("%") : true));
      return { key: "greaterThan", vars: { x: n$(cut) }, yes: pool.filter(([, v]) => v > cut).map(([l]) => l), no: pool.filter(([, v]) => v < cut).map(([l]) => l) };
    },
    bridge(d, r) {
      if (d === 0) return distinct(4, () => between(r, 1, 9)).map((x) => (r.next() < 0.5 ? { label: n$(x / 10), value: x / 10 } : { label: frac(x, 10), value: x / 10 }));
      if (d === 1)
        return distinct(4, () => one(r, [5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90])).map((p) => {
          const kind = between(r, 0, 2);
          const g = gcd(p, 100);
          return { label: kind === 0 ? `%${p}` : kind === 1 ? n$(p / 100) : frac(p / g, 100 / g), value: p / 100 };
        });
      // Close values in three forms: 0,6; 5/8; %62; 3/5.
      return distinct(4, () => one(r, [0.6, 0.625, 0.62, 0.65, 0.58, 0.55, 0.675])).map((v) =>
        v === 0.625 ? { label: "5/8", value: v } : v === 0.675 ? { label: n$(v), value: v } : r.next() < 0.5 ? { label: `%${Math.round(v * 100)}`, value: v } : { label: n$(v), value: v },
      );
    },
    ex(d, r) {
      if (d === 0) {
        const [p, q] = one(r, [[1, 2], [1, 5], [2, 5], [3, 5], [4, 5]] as const);
        return find(`${frac(p, q)} = ?/10`, (p * 10) / q, "toTenths", [p * q, p + 10, (p * 10) / q + 1]);
      }
      if (d === 1) {
        const [p, q] = one(r, [[1, 4], [3, 4], [1, 20], [7, 20], [3, 25], [9, 50], [2, 5]] as const);
        return find(`${frac(p, q)} = %?`, (p * 100) / q, "toPercent", [p * q, (p * 10) / q, (p * 100) / q + 5]);
      }
      const q = one(r, [3, 4, 5, 6, 8]);
      const whole = between(r, 1, 5);
      const p = between(r, 1, q - 1);
      return find(`${mixed(whole, p, q)} = ?/${q}`, whole * q + p, "mixedToImproper", [whole + p, whole * p + q, whole * q]);
    },
    pairs(d, r) {
      const sets: [string, string][][] = [
        [["1/2", "0,5"], ["1/10", "0,1"], ["3/10", "0,3"], ["7/10", "0,7"], ["1/5", "0,2"], ["2/5", "0,4"], ["4/5", "0,8"], ["9/10", "0,9"]],
        [["1/4", "%25"], ["3/4", "%75"], ["1/20", "%5"], ["7/100", "0,07"], ["13/100", "0,13"], ["3/5", "%60"], ["9/20", "%45"], ["1/25", "%4"]],
        [["7/4", "1,75"], ["2 1/4", "2,25"], ["5/2", "2,5"], ["1 3/5", "1,6"], ["11/10", "1,1"], ["3 1/2", "3,5"], ["6/5", "1,2"]],
      ];
      return r.shuffle(sets[d]).slice(0, 3);
    },
  },
  // İşlem önceliği, kare ve küp.
  {
    scan(d, r) {
      if (d === 0) return numberScan("squares", undefined, [...new Set(numbers(r, 24, () => between(r, 2, 100)).concat([4, 9, 16, 25, 36, 49, 64, 81, 100]))], (n) => Number.isInteger(Math.sqrt(n)));
      if (d === 1) return numberScan("squares", undefined, numbers(r, 34, () => between(r, 101, 400)).concat([121, 144, 169, 196, 225, 256, 289, 324, 361, 400]), (n) => Number.isInteger(Math.sqrt(n)));
      return numberScan("cubes", undefined, [...new Set(numbers(r, 24, () => between(r, 2, 1000)).concat([8, 27, 64, 125, 216, 343, 512, 729, 1000]))], (n) => Math.round(Math.cbrt(n)) ** 3 === n);
    },
    bridge(d, r) {
      return exprTokens(() => {
        const a = between(r, 2, d === 0 ? 10 : 15);
        if (d === 0) {
          const x = between(r, 4, 100);
          return r.next() < 0.5 ? [pow(a, 2), a * a] : [n$(x), x];
        }
        if (d === 1) return r.next() < 0.5 ? [pow(a, 2), a * a] : [pow(Math.min(a, 10), 3), Math.min(a, 10) ** 3];
        const b = between(r, 2, 9);
        const c = between(r, 2, 9);
        return one(r, [
          [`${a} + ${b} × ${c}`, a + b * c],
          [`(${a} + ${b}) × ${c}`, (a + b) * c],
          [`${pow(b + 2, 2)} − ${c}`, (b + 2) ** 2 - c],
        ] as [string, number][]);
      });
    },
    ex(d, r) {
      const a = between(r, 2, 12);
      const b = between(r, 2, 9);
      const c = between(r, 2, 9);
      if (d === 0) return calc(`${a} + ${b} × ${c}`, a + b * c, "order", [(a + b) * c, a + b + c, a * b + c]);
      if (d === 1)
        return r.next() < 0.5
          ? calc(`(${a} + ${b}) × ${c} − ${a}`, (a + b) * c - a, "order", [a + b * c - a, (a + b) * (c - a), (a + b) * c])
          : calc(`${pow(b, 2)} + ${a} × ${c}`, b * b + a * c, "order", [(b * b + a) * c, 2 * b + a * c, b * b + a + c]);
      const k = between(r, 3, 5);
      const m = between(r, 2, 6);
      const n = between(r, 2, Math.min(9, Math.floor((k ** 3 - 1) / m)));
      return r.next() < 0.5
        ? calc(`${pow(k, 3)} − ${m} × ${n}`, k ** 3 - m * n, "order", [(k ** 3 - m) * n, 3 * k + m * n, k ** 3 - m - n])
        : calc(`(${b} + ${c})² ÷ ${b + c}`, b + c, "order", [(b + c) * 2, b * b + c * c, (b + c) ** 2]);
    },
  },
  // Örüntüler.
  {
    scan(d, r) {
      const k = d === 0 ? between(r, 6, 15) : d === 1 ? between(r, 16, 45) : between(r, 101, 250);
      const a = between(r, 5, 99);
      const terms = range(0, 9).map((i) => a + i * k);
      const no = distinct(16, () => one(r, terms) + one(r, [-2, -1, 1, 2, 10, -10, Math.floor(k / 2)]), (x) => x).filter((x) => x > 0 && !terms.includes(x));
      return { key: "patternTerms", vars: { a, k }, yes: terms.slice(1).map(n$), no: no.map(n$) };
    },
    bridge(d, r) {
      const step = d === 0 ? between(r, 6, 15) : d === 1 ? between(r, 25, 75) : between(r, 101, 999);
      const start = between(r, 10, 500);
      return tokens(r.shuffle(range(0, 5)).slice(0, 4).map((i) => start + i * step));
    },
    ex(d, r) {
      if (d === 0) return nextTerm(between(r, 10, 99), between(r, 6, 25));
      if (d === 1) return r.next() < 0.5 ? missingTerm(between(r, 100, 900), between(r, 15, 75)) : nextTerm(between(r, 500, 999), -between(r, 15, 60));
      return nthTerm(between(r, 3, 60), between(r, 4, 25), between(r, 15, 40));
    },
  },
];

// --- Grade 6: factors and primes, divisibility, decimals, percents. ---

const primesTo = (n: number) => range(2, n).filter(isPrime);

const g6: Topic[] = [
  // Çarpanlar, katlar, asal sayılar.
  {
    scan(d, r) {
      if (d === 0) {
        const n = one(r, [24, 30, 36, 40, 48, 60]);
        return numberScan("divisorsOf", { n }, range(2, n), (x) => n % x === 0 && x < n);
      }
      if (d === 1) return numberScan("primes", undefined, range(2, 50), isPrime);
      return numberScan("primes", undefined, range(51, 100).filter((n) => n % 2 === 1 && n % 5 !== 0), isPrime);
    },
    bridge(d, r) {
      // Prime factorisations, by their value: 2 × 3², 2³ × 5.
      return exprTokens(() => {
        const ps = d === 0 ? [2, 3, 5, 7] : [2, 3, 5, 7, 11];
        const e = [between(r, 1, d === 2 ? 3 : 2), between(r, 0, d === 0 ? 1 : 2), between(r, 0, 1)];
        const parts = [2, one(r, ps.slice(1, 3)), one(r, ps.slice(3))].map((p, i) => [p, e[i]] as const).filter(([, k]) => k > 0);
        if (parts.length < 2) return ["2 × 3", 6];
        return [parts.map(([p, k]) => (k === 1 ? String(p) : pow(p, k))).join(" × "), parts.reduce((s, [p, k]) => s * p ** k, 1)];
      });
    },
    ex(d, r) {
      if (d === 0) {
        const n = one(r, [12, 18, 20, 28, 30, 32, 45]);
        const count = divisorsOf(n).length;
        return ask("divisors", { n }, `${n} → ?`, count, "divisors", [count - 1, count + 1, count + 2]);
      }
      if (d === 1) {
        const n = one(r, [42, 66, 78, 70, 102, 110, 130, 154]);
        const big = Math.max(...divisorsOf(n).filter(isPrime));
        return ask("largestPrime", { n }, `${n} → ?`, big, "largestPrime", [n / 2, Math.min(...divisorsOf(n).filter(isPrime)), big + 2]);
      }
      const n = one(r, [72, 84, 90, 96, 100, 120, 144]);
      const count = divisorsOf(n).length;
      return ask("divisors", { n }, `${n} → ?`, count, "divisors", [count - 2, count + 2, count - 1]);
    },
    cipher(d, r) {
      const pool = d === 0 ? range(10, 40) : d === 1 ? range(40, 80) : range(80, 120);
      const prime = one(r, pool.filter(isPrime));
      const others = r.shuffle(pool.filter((n) => !isPrime(n) && n % 2 === 1 && n % 5 !== 0)).slice(0, 3);
      return askText(text("q.whichPrime"), "", n$(prime), "prime", others.map(n$));
    },
    pairs(d, r) {
      return distinct(3, () => {
        const a = one(r, [2, 3, 5]);
        const b = one(r, d === 0 ? [3, 5, 7] : [3, 5, 7, 11, 13]);
        const k = between(r, 1, d === 2 ? 3 : 2);
        return a === b ? (["2 × 3", "6"] as [string, string]) : ([`${k === 1 ? a : pow(a, k)} × ${b}`, n$(a ** k * b)] as [string, string]);
      }, ([, v]) => v);
    },
  },
  // Bölünebilme, EBOB ve EKOK.
  {
    scan(d, r) {
      const k = d === 0 ? one(r, [2, 5, 10]) : d === 1 ? one(r, [3, 9]) : one(r, [4, 6]);
      const lo = d === 0 ? 10 : d === 1 ? 100 : 1000;
      return numberScan("divisibleBy", { k }, numbers(r, 40, () => between(r, lo, lo * 10 - 1)).concat(numbers(r, 6, () => k * between(r, Math.ceil(lo / k), Math.floor((lo * 10 - 1) / k)))), (n) => n % k === 0);
    },
    bridge(d, r) {
      return exprTokens(() => {
        const g = between(r, 2, d === 0 ? 6 : 12);
        const a = g * between(r, 2, 5);
        const b = g * between(r, 2, 7);
        if (a === b) return [`EBOB(${a}, ${b + g})`, gcd(a, b + g)];
        return d === 0 || r.next() < 0.5 ? [`EBOB(${a}, ${b})`, gcd(a, b)] : [`EKOK(${a}, ${b})`, lcm(a, b)];
      });
    },
    ex(d, r) {
      const g = between(r, 2, d === 0 ? 6 : 9);
      let a = g * between(r, 2, 6);
      let b = g * between(r, 2, 7);
      if (a === b) b += g;
      if (d === 0) return ask("gcd", { a, b }, `EBOB(${a}, ${b})`, gcd(a, b), "gcd", [lcm(a, b), gcd(a, b) * 2, Math.min(a, b)]);
      if (d === 1) return ask("lcm", { a, b }, `EKOK(${a}, ${b})`, lcm(a, b), "lcm", [a * b, gcd(a, b), lcm(a, b) * 2]);
      a = between(r, 12, 30);
      b = between(r, 14, 36);
      if (a === b) b += 1;
      return r.next() < 0.5 ? ask("lcm", { a, b }, `EKOK(${a}, ${b})`, lcm(a, b), "lcm", [a * b === lcm(a, b) ? lcm(a, b) * 2 : a * b, gcd(a, b), lcm(a, b) + a]) : ask("gcd", { a, b }, `EBOB(${a}, ${b})`, gcd(a, b), "gcd", [gcd(a, b) + 1, lcm(a, b), gcd(a, b) * 2]);
    },
  },
  // Ondalık gösterimler.
  {
    scan(d, r) {
      const places = d === 0 ? 1 : d === 1 ? 2 : 3;
      const cut = d === 0 ? between(r, 11, 18) / 10 : between(r, 3, 7) / 10;
      const make = d === 0 ? () => between(r, 1, 29) / 10 : () => between(r, 1, 10 ** places - 1) / 10 ** places;
      const { yes, no } = sample(make, (x) => x > cut, n$);
      return { key: "greaterThan", vars: { x: n$(cut) }, yes, no: no.filter((l) => l !== n$(cut)) };
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, 1, 99) / 10));
      if (d === 1) return tokens(numbers(r, 4, () => between(r, 101, 999) / 100));
      // The same digits, other places: 0,305; 0,35; 0,3; 0,053.
      const [x, y] = r.shuffle(range(1, 9)).slice(0, 2);
      return tokens(r.shuffle([x / 10 + y / 1000, x / 10 + y / 100, x / 10, x / 100 + y / 1000, y / 10 + x / 100].map((v) => Math.round(v * 1000) / 1000)).slice(0, 4));
    },
    ex(d, r) {
      if (d === 0) {
        const by = one(r, [10, 100, 1000]);
        const v = between(r, 101, 9999) / by;
        return calc(`${n$(v)} × ${n$(by)}`, Math.round(v * by), "shift", [Math.round(v * by * 10), Math.round(v * by) / 10, Math.round(v * 100)].filter(Number.isInteger));
      }
      if (d === 1) {
        if (r.next() < 0.5) {
          const a = between(r, 2, 9);
          const half = between(r, 1, 9) * 2 + 1;
          return calc(`${n$(half / 2)} × ${a * 2}`, half * a, "decimalMul", [half * a * 10, half * a + a, half * a - 1]);
        }
        const q = between(r, 2, 12);
        const b = between(r, 2, 9) / 10;
        return calc(`${n$(Math.round(q * b * 10) / 10)} ÷ ${n$(b)}`, q, "decimalDiv", [q * 10, q + 1, q - 1]);
      }
      // A whole number by a decimal under 1: 12 ÷ 0,4 = 30.
      const [b, unit] = one(r, [[0.2, 5], [0.25, 4], [0.4, 5], [0.5, 2], [0.75, 4]] as const);
      const q = between(r, 2, 15) * unit;
      const part = Math.round(q * b);
      return r.next() < 0.5
        ? calc(`${part} ÷ ${n$(b)}`, q, "byDecimal", [Math.round(part * b) || part + 1, part * 10, q + 1])
        : calc(`${q} × ${n$(b)}`, part, "byDecimal", [Math.round(q / b), q - part, part * 10]);
    },
    pairs(d, r) {
      const sets: [string, string][][] = [
        [["1/2", "0,5"], ["1/4", "0,25"], ["3/4", "0,75"], ["1/5", "0,2"], ["3/5", "0,6"], ["1/10", "0,1"]],
        [["1/8", "0,125"], ["3/8", "0,375"], ["5/8", "0,625"], ["7/8", "0,875"], ["1/20", "0,05"], ["3/25", "0,12"]],
        [["1/3", "0,333…"], ["2/3", "0,666…"], ["1/6", "0,1666…"], ["5/6", "0,8333…"], ["1/9", "0,111…"], ["4/9", "0,444…"]],
      ];
      return r.shuffle(sets[d]).slice(0, 3);
    },
  },
  // Yüzdeler.
  {
    scan(d, r) {
      const reps: [string, number][] = [
        ["%35", 35], ["%60", 60], ["%45", 45], ["%80", 80], ["%15", 15], ["%72", 72], ["%38", 38], ["%52", 52], ["%8", 8], ["%64", 64], ["%42", 42], ["%57", 57],
        ["1/4", 25], ["3/4", 75], ["2/5", 40], ["3/5", 60], ["7/10", 70], ["9/20", 45], ["1/2", 50], ["1/5", 20], ["4/5", 80], ["3/10", 30], ["11/20", 55], ["13/25", 52], ["9/25", 36], ["1/20", 5],
        ["0,55", 55], ["0,3", 30], ["0,62", 62], ["0,48", 48], ["0,9", 90], ["0,05", 5], ["0,41", 41], ["0,58", 58], ["0,44", 44], ["0,56", 56], ["0,39", 39], ["0,61", 61],
      ];
      const cut = d === 0 ? 50 : d === 1 ? one(r, [40, 60]) : one(r, [45, 55]);
      const pool = reps.filter(([, v]) => Math.round(v) !== cut);
      return { key: "greaterThan", vars: { x: `%${cut}` }, yes: pool.filter(([, v]) => v > cut).map(([l]) => l), no: pool.filter(([, v]) => v < cut).map(([l]) => l) };
    },
    bridge(d, r) {
      return distinct(4, () => one(r, d === 0 ? [10, 20, 25, 50, 75, 90] : d === 1 ? [12, 15, 30, 35, 40, 45, 60] : [32, 35, 37.5, 38, 40, 42])).map((p) => {
        const kind = between(r, 0, d === 0 ? 1 : 2);
        const g = gcd(p * 10, 1000);
        return { label: kind === 0 ? `%${n$(p)}` : kind === 1 ? n$(p / 100) : frac((p * 10) / g, 1000 / g), value: p };
      });
    },
    ex(d, r) {
      if (d === 0) {
        const p = one(r, [10, 50, 25]);
        const w = (100 / p) * between(r, 3, 40);
        return ask("percentOf", { w, p }, `%${p} → ${w}`, (w * p) / 100, "percentOf", [w - (w * p) / 100, (w * p) / 10, (w * p) / 100 + p]);
      }
      if (d === 1) {
        const p = one(r, [20, 40, 75, 15, 35]);
        const w = 20 * between(r, 2, 30);
        return ask("percentOf", { w, p }, `%${p} → ${w}`, (w * p) / 100, "percentOf", [w - (w * p) / 100, (w * p) / 10, (w * (100 - p)) / 100 + 1]);
      }
      const p = one(r, [20, 25, 40, 60, 75]);
      const whole = (100 / gcd(p, 100)) * between(r, 2, 20);
      const part = (whole * p) / 100;
      return ask("wholeFromPercent", { p, x: part }, `%${p} = ${part}`, whole, "wholeFromPercent", [part + p, part * 2, whole + part].filter((x) => x !== whole));
    },
    pairs(d, r) {
      const sets: [string, string][][] = [
        [["%50", "1/2"], ["%25", "1/4"], ["%10", "1/10"], ["%20", "1/5"], ["%75", "3/4"]],
        [["%40", "2/5"], ["%60", "3/5"], ["%5", "1/20"], ["%35", "7/20"], ["%12", "3/25"], ["%80", "4/5"]],
        [["%12,5", "1/8"], ["%37,5", "3/8"], ["%62,5", "5/8"], ["%150", "3/2"], ["%125", "5/4"], ["%2", "1/50"]],
      ];
      return r.shuffle(sets[d]).slice(0, 3);
    },
  },
];

// --- Grade 7: integers, rationals, ratio and equations. ---

const g7: Topic[] = [
  // Tam sayılar.
  {
    scan(d, r) {
      if (d === 0) {
        const n = -between(r, 3, 8);
        return numberScan("less", { n: n$(n) }, range(n - 8, n + 8), (x) => x < n);
      }
      if (d === 1) {
        const n = between(r, 8, 15);
        return sampleScan("absGreater", { n }, () => between(r, -30, 30), (x) => Math.abs(x) > n);
      }
      const n = -between(r, 2, 12);
      const yes = () => {
        const b = between(r, -15, 15) || 3;
        return r.next() < 0.5 ? `${o$(n - b, true, "add")} + ${o$(b, false, "add")}` : `${o$(n + b, true, "subtract")} − ${o$(b, false, "subtract")}`;
      };
      const no = () => {
        const m = n + one(r, [-2, -1, 1, 2, 2 * n]);
        const b = between(r, -15, 15) || 4;
        return r.next() < 0.5 ? `${o$(m - b, true, "add")} + ${o$(b, false, "add")}` : `${o$(m + b, true, "subtract")} − ${o$(b, false, "subtract")}`;
      };
      return resultScan("result", n, yes, no);
    },
    bridge(d, r) {
      if (d === 0) return tokens(numbers(r, 4, () => between(r, -20, 20)));
      if (d === 1) return tokens(numbers(r, 4, () => between(r, -60, -1)));
      return exprTokens(() => {
        const a = between(r, -9, 9) || -2;
        const b = between(r, -9, 9) || 3;
        return one(r, [
          [`${o$(a)} × ${o$(b)}`, a * b],
          [`${o$(a, true, "add")} + ${o$(b, false, "add")}`, a + b],
          [`${o$(a, true, "subtract")} − ${o$(b, false, "subtract")}`, a - b],
        ] as [string, number][]);
      });
    },
    ex(d, r) {
      const a = -between(r, 3, 15);
      const b = between(r, 2, 12) * one(r, [1, -1]);
      if (d === 0) return r.next() < 0.5 ? calc(`${o$(a, true, "add")} + ${o$(b, false, "add")}`, a + b, "intAdd", [-(a + b), a - b, a + b + 1]) : calc(`${o$(a, true, "subtract")} − ${o$(b, false, "subtract")}`, a - b, "intSub", [a + b, -(a - b), a - b - 1]);
      if (d === 1) return r.next() < 0.5 ? calc(`${o$(a)} × ${o$(b)}`, a * b, "intMul", [-(a * b), a + b, a * b + a]) : calc(`${o$(a * b)} ÷ ${o$(b)}`, a, "intDiv", [-a, a * b - b, a + 1]);
      const c = between(r, -9, 9) || 5;
      return calc(`${o$(a)} × ${o$(b)} − ${o$(c, false, "subtract")}`, a * b - c, "intOrder", [a * b + c, a * (b - c), -(a * b - c)]);
    },
  },
  // Rasyonel sayılar.
  {
    scan(d, r) {
      const reps: [string, number][] = [
        ["−1/2", -0.5], ["−3/4", -0.75], ["−0,2", -0.2], ["−1,5", -1.5], ["−5/4", -1.25], ["1/4", 0.25], ["0,6", 0.6], ["−2", -2], ["−0,9", -0.9],
        ["−7/8", -0.875], ["−1/3", -1 / 3], ["−2/3", -2 / 3], ["−0,25", -0.25], ["−1,1", -1.1], ["3/2", 1.5], ["−9/10", -0.9], ["−0,05", -0.05], ["−4/3", -4 / 3],
      ];
      if (d === 0) return { key: "betweenValues", vars: { lo: "−1", hi: "0" }, yes: reps.filter(([, v]) => v > -1 && v < 0).map(([l]) => l), no: reps.filter(([, v]) => v <= -1 || v >= 0).map(([l]) => l) } as Scan;
      const cut = d === 1 ? -0.5 : -0.75;
      return { key: "greaterThan", vars: { x: n$(cut) }, yes: reps.filter(([, v]) => v > cut).map(([l]) => l), no: reps.filter(([, v]) => v < cut).map(([l]) => l) };
    },
    bridge(d, r) {
      const pools: [string, number][][] = [
        [["−1/2", -0.5], ["−3/2", -1.5], ["1/4", 0.25], ["−1", -1], ["3/4", 0.75], ["−1/4", -0.25], ["5/4", 1.25], ["−2", -2]],
        [["−0,6", -0.6], ["−3/4", -0.75], ["−1,2", -1.2], ["−2/5", -0.4], ["0,3", 0.3], ["−0,1", -0.1], ["−5/4", -1.25], ["1/5", 0.2]],
        [["−2/3", -2 / 3], ["−0,6", -0.6], ["−0,7", -0.7], ["−3/4", -0.75], ["−5/8", -0.625], ["−0,65", -0.65], ["−7/10", -0.7]],
      ];
      return distinct(4, () => one(r, pools[d]), ([, v]) => v).map(([label, value]) => ({ label, value }));
    },
    ex(d, r) {
      const k = between(r, 2, 12);
      if (d === 0) {
        const q = one(r, [2, 4]);
        return calc(`(−1/${q}) × ${q * k}`, -k, "ratMul", [k, -q * k, -k - 1]);
      }
      if (d === 1) return calc(`(−2,5) × ${2 * k}`, -5 * k, "ratMul", [5 * k, -25 * k, -5 * k + 1]);
      return calc(`(−3/4) + (−1/4) + ${k}`, k - 1, "ratAdd", [k + 1, -k - 1, k - 2]);
    },
    pairs(d, r) {
      const sets: [string, string][][] = [
        [["−1/2", "−0,5"], ["−1/4", "−0,25"], ["−3/4", "−0,75"], ["−1/5", "−0,2"], ["−3/2", "−1,5"], ["1/4", "0,25"]],
        [["−1/8", "−0,125"], ["−7/4", "−1,75"], ["−6/5", "−1,2"], ["−9/20", "−0,45"], ["−11/10", "−1,1"], ["−3/8", "−0,375"]],
        [["−1/3", "−0,333…"], ["−2/3", "−0,666…"], ["−1/6", "−0,1666…"], ["−5/9", "−0,555…"], ["−4/3", "−1,333…"], ["−7/9", "−0,777…"]],
      ];
      return r.shuffle(sets[d]).slice(0, 3);
    },
  },
  // İşaret kuralları ve rasyonel sayılarla işlemler.
  {
    scan(d, r) {
      const n = -between(r, 2, 9);
      const yes = () => {
        const k = between(r, 2, 6);
        return one(r, [`(−1/2) × ${-2 * n}`, `${o$(n * k)} ÷ ${k}`, `${o$(2 * n)} × 0,5`, `${o$(n - 0.5, true, "add")} + 0,5`]);
      };
      const no = () => {
        const m = n + one(r, [-1, 1, -n * 2]);
        const k = between(r, 2, 6);
        return one(r, [`(−1/2) × ${o$(-2 * m)}`, `${o$(m * k)} ÷ ${k}`, `${o$(2 * m)} × 0,5`, `${o$(m - 0.5, true, "add")} + 0,5`]);
      };
      return resultScan("result", n, yes, no);
    },
    bridge(d, r) {
      return exprTokens(() => {
        const a = (between(r, -20, 20) || 3) / (d === 0 ? 2 : 4);
        const b = between(r, 2, 6) * one(r, [1, -1]);
        return r.next() < 0.5 ? [`${o$(a)} × ${o$(b)}`, a * b] : [`${o$(a, true, "add")} + ${o$(b / 2, false, "add")}`, a + b / 2];
      });
    },
    ex(d, r) {
      const k = between(r, 2, 9);
      if (d === 0) return calc(`(−0,5) + (−${n$(k - 0.5)})`, -k, "ratAdd", [k, -k + 1, 1 - k * 2]);
      if (d === 1) return calc(`(−1,2) × ${5 * k}`, -6 * k, "ratMul", [6 * k, -12 * k, -6 * k + 1]);
      return calc(`(−3/4) ÷ (−1/${4 * k})`.replace(`1/${4 * k}`, `1/${4 * k}`), 3 * k, "ratDiv", [-3 * k, 3 / k > 1 ? 3 * k + 1 : 3 * k - 1, 12 * k]);
    },
    cipher(d, r) {
      const k = between(r, 2, 9);
      const options = ["positive", "negative", "zero", "unknown"];
      if (d === 0) {
        const both = r.next() < 0.5;
        return askText(text("q.sign", { e: both ? `(−3) × (−${k})` : `(−3) × ${k}` }), "", both ? "positive" : "negative", "sign", options.filter((s) => s !== (both ? "positive" : "negative")));
      }
      if (d === 1) {
        const negatives = between(r, 1, 3);
        const e = [...Array(negatives).fill(`(−${k})`), ...Array(3 - negatives).fill(String(k + 1))].join(" × ");
        const answer = negatives % 2 === 1 ? "negative" : "positive";
        return askText(text("q.sign", { e }), "", answer, "signMany", options.filter((s) => s !== answer));
      }
      const e = one(r, [`(−${k})⁴`, `(−${k})³`, `−${k}²`, `(−${k})² × (−1)`]);
      const answer = e.endsWith("⁴") ? "positive" : "negative";
      return askText(text("q.sign", { e }), "", answer, "signPower", options.filter((s) => s !== answer));
    },
  },
  // Oran-orantı ve denklemler.
  {
    scan(d, r) {
      const [a, b] = one(r, [[2, 3], [3, 4], [2, 5], [3, 5], [4, 7]] as const);
      const yes = range(2, 7).map((k) => `${a * k} : ${b * k}`);
      const no = distinct(12, () => {
        const k = between(r, 2, 7);
        const shift = one(r, [-1, 1, 2]);
        return r.next() < 0.5 ? `${a * k + shift} : ${b * k}` : `${b * k} : ${a * k}`;
      });
      return { key: "equivalentRatio", vars: { e: `${a} : ${b}` }, yes, no: no.filter((s) => !yes.includes(s)) };
    },
    bridge(d, r) {
      // Equations, by their solution.
      return distinct(4, () => between(r, -9, 12), (x) => x).map((x) => {
        const a = between(r, 2, 5);
        const b = between(r, 1, 9) * one(r, [1, -1]);
        const sign = b < 0 ? "−" : "+";
        const label = d === 0 ? `x ${sign} ${Math.abs(b)} = ${n$(x + b)}` : d === 1 ? `${a}x ${sign} ${Math.abs(b)} = ${n$(a * x + b)}` : `${a}(x ${b < 0 ? "+" : "−"} ${Math.abs(b)}) = ${n$(a * (x - b))}`;
        return { label, value: x };
      });
    },
    ex(d, r) {
      if (d === 0) {
        const [a, b] = one(r, [[2, 3], [3, 4], [3, 5], [2, 5], [5, 8]] as const);
        const k = between(r, 2, 9);
        return ask("solve", { e: `${a}/${b} = x/${b * k}` }, `${a}/${b} = x/${b * k}`, a * k, "proportion", [b * k - a, a + k, a * k + 1]);
      }
      const x = between(r, -6, 12) || 4;
      const a = between(r, 2, 6);
      const b = between(r, 1, 15);
      if (d === 1) return ask("solve", { e: `${a}x + ${b} = ${n$(a * x + b)}` }, `${a}x + ${b} = ${n$(a * x + b)}`, x, "equation", [x + 1, -x, x - 1]);
      return ask("solve", { e: `${a}(x − ${b}) = ${n$(a * (x - b))}` }, `${a}(x − ${b}) = ${n$(a * (x - b))}`, x, "equation", [x - b, x + 1, -x].map(Math.round));
    },
    pairs(d, r) {
      return distinct(3, () => {
        const [a, b] = one<readonly [number, number]>(r, d === 0 ? [[1, 2], [2, 3], [1, 3], [3, 4]] : [[2, 5], [3, 7], [4, 9], [5, 6], [3, 8]]);
        const k = between(r, 2, d === 2 ? 12 : 6);
        return [`${a} : ${b}`, `${a * k} : ${b * k}`] as [string, string];
      }, ([x]) => x);
    },
  },
];

// --- Grade 8: powers, roots, scientific notation, real numbers. ---

const g8: Topic[] = [
  // Üslü ifadeler.
  {
    scan(d, r) {
      if (d === 0) {
        const b = one(r, [2, 3]);
        const powers = range(1, b === 2 ? 10 : 6).map((e) => b ** e);
        return numberScan("powersOf", { b }, [...new Set(powers.concat(numbers(r, 14, () => between(r, 2, b === 2 ? 600 : 400))))], (n) => powers.includes(n));
      }
      if (d === 1) {
        const make = () => {
          const b = between(r, 2, 5);
          const e = between(r, 2, 5);
          return one(r, [`(−${b})${sup(e)}`, `−${b}${sup(e)}`, `${b}${sup(e)}`, `(−${b})${sup(e)} × (−1)`]);
        };
        const positive = (s: string) => {
          const e = SUP.indexOf(s.match(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/)![0]);
          if (s.startsWith("(−") && !s.includes("× (−1)")) return e % 2 === 0;
          if (s.includes("× (−1)")) return e % 2 === 1;
          if (s.startsWith("−")) return false;
          return true;
        };
        return { key: "positive", ...sample(make, positive, (s) => s) };
      }
      const make = () => {
        const b = between(r, 2, 6);
        const e = between(r, 1, 4);
        return one(r, [`${b}${sup(-e)}`, `${b}${sup(e)}`, `${b}⁰`, `(1/${b})${sup(-e)}`, `(1/${b})${sup(e)}`]);
      };
      const less = (s: string) => (s.startsWith("(1/") ? !s.includes("⁻") : s.includes("⁻"));
      return { key: "lessThanOne", ...sample(make, less, (s) => s) };
    },
    bridge(d, r) {
      return exprTokens(() => {
        const b = between(r, 2, 6);
        const e = between(r, 2, b === 2 ? 7 : 4);
        if (d === 0) return [pow(b, e), b ** e];
        if (d === 1) return r.next() < 0.5 ? [`(−${b})${sup(e)}`, (-b) ** e] : [pow(b, e), b ** e];
        const k = between(r, 1, 3);
        return r.next() < 0.5 ? [`${b}${sup(-k)}`, b ** -k] : [`(1/${b})${sup(-k)}`, b ** k];
      });
    },
    ex(d, r) {
      const b = between(r, 2, 5);
      const e = between(r, 2, b === 2 ? 6 : 4);
      if (d === 0) return r.next() < 0.5 ? calc(pow(b, e), b ** e, "power", [b * e, b ** (e - 1), b ** e + b]) : calc(`(−${b})${sup(3)}`, -(b ** 3), "power", [b ** 3, -3 * b, -(b ** 2)]);
      const m = between(r, 2, 6);
      const k = between(r, 2, 5);
      if (d === 1) return ask("exponent", { e: `${pow(b, m)} × ${pow(b, k)} = ${b}ⁿ` }, `${pow(b, m)} × ${pow(b, k)} = ${b}ⁿ`, m + k, "powerRule", [m * k, m + k + 1, Math.abs(m - k)]);
      return ask("exponent", { e: `(${pow(b, m)})${sup(k)} ÷ ${pow(b, m)} = ${b}ⁿ` }, `(${pow(b, m)})${sup(k)} ÷ ${pow(b, m)} = ${b}ⁿ`, m * k - m, "powerRule", [m * k, k, m * k + m]);
    },
    cipher(d, r) {
      const [base, exponent] = one(r, [[2, 3], [3, 2], [4, 2], [2, 4], [5, 2], [10, 3]] as const);
      const result = base ** exponent;
      if (d < 2) {
        const answer = frac(1, result);
        return askText(text("q.equalsFraction", { e: `${base}${sup(-exponent)}` }), "", answer, "negPower", [`−${result}`, String(result), `−1/${result}`]);
      }
      const answer = n$(result);
      return askText(text("q.value", { e: `(1/${base})${sup(-exponent)}` }), "", answer, "negPower", [frac(1, result), `−${result}`, n$(base * exponent)]);
    },
  },
  // Kareköklü ifadeler.
  {
    scan(d, r) {
      if (d === 0) return numberScan("squares", undefined, [...new Set(range(1, 15).map((x) => x * x).concat(numbers(r, 20, () => between(r, 2, 225))))], (n) => Number.isInteger(Math.sqrt(n)));
      const a = between(r, 4, 9);
      if (d === 1) return numberScan("sqrtBetween", { a, b: a + 1 }, range(a * a - 8, (a + 1) * (a + 1) + 8).filter((n) => n !== a * a && n !== (a + 1) ** 2), (n) => n > a * a && n < (a + 1) ** 2);
      // Roots: which are between a and a+1.
      const roots = range((a - 2) ** 2 + 1, (a + 2) ** 2 - 1).filter((n) => !Number.isInteger(Math.sqrt(n)));
      return { key: "rootBetween", vars: { a, b: a + 1 }, ...sample(() => one(r, roots), (n) => n > a * a && n < (a + 1) ** 2, (n) => `√${n}`) };
    },
    bridge(d, r) {
      if (d === 0)
        return exprTokens(() => {
          const x = between(r, 2, 15);
          return r.next() < 0.5 ? [`√${x * x}`, x] : [n$(x), x];
        });
      if (d === 1)
        return exprTokens(() => {
          const n = between(r, 10, 120);
          return Number.isInteger(Math.sqrt(n)) ? [n$(Math.sqrt(n)), Math.sqrt(n)] : r.next() < 0.6 ? [`√${n}`, Math.sqrt(n)] : [n$(Math.round(Math.sqrt(n))), Math.round(Math.sqrt(n))];
        });
      return exprTokens(() => {
        const a = between(r, 2, 5);
        const b = one(r, [2, 3, 5]);
        const s = one(r, [-1, 1]);
        return r.next() < 0.5 ? [`${a}√${b}`, a * Math.sqrt(b)] : [`√${a * a * b + s}`, Math.sqrt(a * a * b + s)];
      });
    },
    ex(d, r) {
      const a = between(r, 2, 15);
      const b = between(r, 2, 12);
      if (d === 0) return calc(`√${a * a} + √${b * b}`, a + b, "root", [Math.round(Math.sqrt(a * a + b * b)), a * b, a + b + 1]);
      const k = one(r, [2, 3, 5, 6, 7]);
      const m = between(r, 2, 6);
      if (d === 1) return find(`√${m * m * k} = ?√${k}`, m, "rootSimplify", [m * m, m * k, m + 1]);
      return calc(`${m}√${k} × √${k}`, m * k, "rootMul", [m * k * k, m + k, m * m * k]);
    },
    pairs(d, r) {
      return distinct(3, () => {
        const m = between(r, 2, d === 0 ? 4 : 7);
        const k = one(r, d === 0 ? [2, 3] : [2, 3, 5, 6, 7]);
        return [`√${m * m * k}`, `${m}√${k}`] as [string, string];
      }, ([x]) => x);
    },
  },
  // Bilimsel gösterim.
  {
    scan(d, r) {
      const make = () => {
        const a = between(r, 1, 99) / 10;
        const e = between(r, d === 2 ? -6 : 2, 8);
        return `${n$(one(r, [a, a * 10, a / 10].map((x) => Math.round(x * 100) / 100)))} × 10${sup(e)}`;
      };
      const ok = (s: string) => {
        const a = Number(s.split(" × ")[0].replace(",", "."));
        return a >= 1 && a < 10;
      };
      return { key: "scientific", ...sample(make, ok, (s) => s) };
    },
    bridge(d, r) {
      return distinct(4, () => {
        const a = between(r, 11, 99) / 10;
        const e = d === 0 ? between(r, 2, 6) : d === 1 ? between(r, 3, 4) : between(r, -4, -1);
        return [a, e] as const;
      }, ([a, e]) => a * 10 ** e).map(([a, e]) => ({ label: `${n$(a)} × 10${sup(e)}`, value: a * 10 ** e }));
    },
    ex(d, r) {
      const a = between(r, 11, 99) / 10;
      if (d === 0) {
        const e = between(r, 2, 5);
        return calc(`${n$(a)} × 10${sup(e)}`, Math.round(a * 10 ** e), "sci", [Math.round(a * 10 ** (e - 1)), Math.round(a * 10 ** (e + 1)), Math.round(a * 10 ** e) + 1]);
      }
      if (d === 1) {
        const e = between(r, 3, 7);
        const label = `${n$(Math.round(a * 10 ** e))} = ${n$(a)} × 10ⁿ`;
        return ask("exponent", { e: label }, label, e, "sciExponent", [e + 1, e - 1, e + 2]);
      }
      const e = -between(r, 2, 5);
      const label = `${n$(a * 10 ** e)} = ${n$(a)} × 10ⁿ`;
      return ask("exponent", { e: label }, label, e, "sciExponent", [-e, e - 1, e + 1]);
    },
    dial(d, r) {
      const a = between(r, 11, 99) / 10;
      const e = d === 2 ? -between(r, 2, 5) : between(r, 3, 7);
      const label = `${n$(a * 10 ** e)} = ${n$(a)} × 10ⁿ`;
      return ask("exponent", { e: label }, label, e, "sciExponent");
    },
    pairs(d, r) {
      return distinct(3, () => {
        const a = between(r, 1, 9);
        const e = d === 2 ? -between(r, 1, 5) : between(r, 2, 6);
        return [n$(a * 10 ** e), `${a} × 10${sup(e)}`] as [string, string];
      }, ([x]) => x);
    },
  },
  // Gerçek sayılar.
  {
    scan(d, r) {
      const irrational = ["√2", "√3", "√5", "√7", "√10", "√11", "π", "√15", "√20", "2√3"];
      const rational = ["√4", "√9", "0,5", "3/4", "−2", "0,333…", "√16", "√25", "1,25", "−7/3", "√49", "0"];
      if (d === 0) return { key: "irrational", yes: irrational, no: rational };
      if (d === 1) return { key: "rational", yes: rational, no: irrational };
      const a = between(r, 2, 4);
      const pool: [string, number][] = [
        ["√2", Math.SQRT2], ["√3", Math.sqrt(3)], ["√5", Math.sqrt(5)], ["√7", Math.sqrt(7)], ["√10", Math.sqrt(10)], ["√12", Math.sqrt(12)], ["π", Math.PI], ["√17", Math.sqrt(17)],
        ["5/2", 2.5], ["7/2", 3.5], ["1,8", 1.8], ["3,2", 3.2], ["4,5", 4.5], ["√20", Math.sqrt(20)], ["√24", Math.sqrt(24)], ["2,9", 2.9], ["√8", Math.sqrt(8)],
      ];
      return { key: "betweenValues", vars: { lo: a, hi: a + 1 }, yes: pool.filter(([, v]) => v > a && v < a + 1).map(([l]) => l), no: pool.filter(([, v]) => v < a || v > a + 1).map(([l]) => l) };
    },
    bridge(d, r) {
      const pools: [string, number][][] = [
        [["√2", Math.SQRT2], ["1,5", 1.5], ["√3", Math.sqrt(3)], ["2", 2], ["1", 1], ["√5", Math.sqrt(5)], ["2,5", 2.5]],
        [["π", Math.PI], ["3,2", 3.2], ["√10", Math.sqrt(10)], ["3", 3], ["22/7", 22 / 7], ["√8", Math.sqrt(8)]],
        [["√50", Math.sqrt(50)], ["7,1", 7.1], ["5√2", 5 * Math.SQRT2], ["7", 7], ["√48", Math.sqrt(48)], ["2√13", 2 * Math.sqrt(13)]],
      ];
      return distinct(4, () => one(r, pools[d]), ([, v]) => v.toFixed(6)).map(([label, value]) => ({ label, value }));
    },
    ex(d, r) {
      const n = d === 0 ? between(r, 5, 50) : d === 1 ? between(r, 51, 150) : between(r, 151, 400);
      const v = Number.isInteger(Math.sqrt(n)) ? n + 1 : n;
      const floor = Math.floor(Math.sqrt(v));
      return ask("sqrtFloor", { n: v }, `√${v}`, floor, "sqrtFloor", [floor + 1, floor - 1, Math.round(v / 2)]);
    },
    cipher(d, r) {
      const irrational = one(r, d === 0 ? ["√2", "√3", "√5", "π"] : d === 1 ? ["√12", "√18", "2√5", "√0,2"] : ["√50", "√0,9", "π − 1", "√45"]);
      const rational = d === 0 ? ["√4", "0,5", "3/4", "−2"] : d === 1 ? ["√36", "√0,25", "0,121212…", "√(9/4)"] : ["√0,09", "√1,44", "√(25/16)", "0,(6)"];
      return askText(text("q.whichIrrational"), "", irrational, "irrational", r.shuffle(rational).slice(0, 3));
    },
  },
];

export const TOPICS: Record<number, Topic[]> = { 1: g1, 2: g2, 3: g3, 4: g4, 5: g5, 6: g6, 7: g7, 8: g8 };

import type { Random } from "../random";
import type { Operation } from "../space/engine";

/**
 * Dört İşlem's questions, cell by cell: every grade (1-8) × level (Temel, Orta, Zor, Çok Zor, Uzman) × operation has
 * its own recipe, after the MEB programme (Türkiye Yüzyılı Maarif Modeli, ilkokul and ortaokul matematik, tymm.meb.gov.tr;
 * checked against the programme text 8 December 2026). It replaces the Kotlin app's one number ceiling per cell, under
 * which a 6th grader's Orta division was still 6 ÷ 3.
 *
 * The rules every recipe keeps:
 * - A floor as well as a ceiling: a harder cell never deals the easiest questions (no 2 × 3 at Uzman, no ×1).
 * - Temel is the grade's own work, not an earlier grade's: the year's first step, where the year before ended.
 * - Never past the grade's programme: the levels step through its topics (digits, carrying and borrowing, the
 *   shortcuts, then its new kind of number: remainders from grade 3, decimals from grade 6, negatives from grade 7).
 *
 * By grade, as the programme bounds it:
 * 1. Two numbers under 20, sums up to 20, without carrying or breaking a ten.
 * 2. Up to 100 with carrying and borrowing; 1-5 × up to 10; exact division of up to 20 by 2-5.
 * 3. Sums under 1000; the tables to 10; two digits × one and two, three digits × one; × 10, × 100; two digits ÷ one
 *    with and without a remainder; ÷ 10.
 * 4. Four digits; three digits × up to two; × and ÷ 10, 100, 1000 (and multiples), × 5, 25, 50; up to 1000 ÷ one
 *    digit with and without a remainder, four digits ÷ one at the top.
 * 5. Whole numbers of at most five digits; three digits × three; four digits ÷ two.
 * 6. Decimals in all four operations, × and ÷ 10, 100, 1000, a whole number × and ÷ a decimal under 1.
 * 7. Integers, then rational numbers in decimal form: every sign pattern, subtracting a negative.
 * 8. No new operations in the programme (it takes grade 7's rational numbers as known): grade 7's work with bigger
 *    numbers and more places.
 */

export interface Problem {
  op: Operation;
  a: number;
  b: number;
  /** The number asked for: the result, or for a remainder question the remainder. */
  answer: number;
  /** A remainder question (grade 3 on): `a ÷ b = quotient, kalan ?`. Absent for every other question. */
  quotient?: number;
}

export type Recipe = (r: Random) => Problem;

// Numbers.

/** Rounds away floating-point dust: every number here has at most a few decimal places. */
export const fix = (x: number) => Math.round(x * 1e6) / 1e6 + 0;

/** An integer from lo to hi, both included. */
export const between = (r: Random, lo: number, hi: number) => r.int(lo, hi + 1);

/** A number of exactly `d` digits. */
const digits = (r: Random, d: number) => between(r, 10 ** (d - 1), 10 ** d - 1);

/** A decimal with an integer part from lo to hi and exactly `places` decimal places (the last one never 0). */
function decimal(r: Random, lo: number, hi: number, places: number): number {
  let frac = between(r, 1, 10 ** places - 1);
  if (frac % 10 === 0) frac += 1;
  return fix(between(r, lo, hi) + frac / 10 ** places);
}

export const pickOne = <T>(r: Random, items: readonly T[]): T => items[r.int(0, items.length)];

/** How many decimal places a number shows. */
export function places(x: number): number {
  const s = String(fix(Math.abs(x)));
  const dot = s.indexOf(".");
  return dot < 0 ? 0 : s.length - dot - 1;
}

/** Carries in a column addition of two non-negative numbers (decimals lined up at the comma). */
export function carries(a: number, b: number): number {
  const p = Math.max(places(a), places(b));
  let x = Math.round(a * 10 ** p);
  let y = Math.round(b * 10 ** p);
  let count = 0;
  let carry = 0;
  while (x > 0 || y > 0) {
    carry = (x % 10) + (y % 10) + carry >= 10 ? 1 : 0;
    count += carry;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return count;
}

/** Borrows in a column subtraction a − b, a ≥ b ≥ 0 (decimals lined up at the comma). */
export function borrows(a: number, b: number): number {
  const p = Math.max(places(a), places(b));
  let x = Math.round(a * 10 ** p);
  let y = Math.round(b * 10 ** p);
  let count = 0;
  let borrow = 0;
  while (y > 0 || borrow > 0) {
    borrow = (x % 10) - borrow - (y % 10) < 0 ? 1 : 0;
    count += borrow;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
    if (x === 0) break;
  }
  return count;
}

/** Whether a × one digit is worked without carrying (23 × 3). */
const noCarryTimes = (a: number, b: number) => [...String(a)].every((d) => Number(d) * b < 10);

/** Draws until `ok`; the recipes are built so that a few tries do. */
export function until<P extends Problem>(make: () => P, ok: (p: P) => boolean): P {
  for (let i = 0; i < 500; i++) {
    const p = make();
    if (ok(p)) return p;
  }
  return make();
}

// Questions.

export const add = (a: number, b: number): Problem => ({ op: "add", a, b, answer: fix(a + b) });
export const sub = (a: number, b: number): Problem => ({ op: "subtract", a, b, answer: fix(a - b) });
export const mul = (a: number, b: number): Problem => ({ op: "multiply", a, b, answer: fix(a * b) });
/** Exact division: divisor × quotient ÷ divisor. */
export const div = (divisor: number, quotient: number): Problem => ({ op: "divide", a: fix(divisor * quotient), b: divisor, answer: quotient });
/** The remainder of a ÷ b is asked; the quotient is shown. */
const rem = (a: number, b: number): Problem => ({ op: "divide", a, b, answer: a % b, quotient: Math.floor(a / b) });

/** Either order, for + and ×. */
export const either = (r: Random, p: Problem): Problem => (r.next() < 0.5 ? p : { ...p, a: p.b, b: p.a });

/** A times-table question with one of `factors` and the other from lo to hi. */
const table = (r: Random, factors: readonly number[], lo = 2, hi = 10) => either(r, mul(pickOne(r, factors), between(r, lo, hi)));

/** Signs for two magnitudes: at least one negative (a 7th grader's integers always carry one). */
export function signed(r: Random, a: number, b: number, patterns: readonly (readonly [number, number])[] = SIGNS): [number, number] {
  const [sa, sb] = pickOne(r, patterns);
  return [fix(sa * a), fix(sb * b)];
}
export const SIGNS = [
  [-1, 1],
  [1, -1],
  [-1, -1],
] as const;
/** Subtraction's patterns: a negative subtracted (6 − (−8)) as often as the others. */
export const SUB_SIGNS = [
  [-1, 1],
  [1, -1],
  [-1, -1],
  [1, -1],
] as const;
/** A small positive minus a bigger one: 5 − 9. */
export const UNDER_ZERO = [[1, 1]] as const;

/** The powers of ten a 6th grader multiplies and divides by on sight. */
const SHIFTS = [10, 100, 1000, 0.1, 0.01, 0.001] as const;

// The recipes: PLAN[grade][operation][level].

type Plan = Partial<Record<Operation, readonly [Recipe, Recipe, Recipe, Recipe, Recipe]>>;

const PLAN: Record<number, Plan> = {
  // MEB: two numbers under 20, sums up to 20, never carrying a ten nor breaking one (8 + 5 and 13 − 5 are grade 2's).
  1: {
    add: [
      (r) => {
        const a = between(r, 1, 8);
        return either(r, add(a, between(r, 1, 9 - a)));
      },
      (r) => {
        const a = between(r, 2, 7);
        return either(r, add(a, between(r, Math.max(2, 6 - a), 9 - a)));
      },
      // A teen and a digit, within the ten: 13 + 5; or ten and a digit.
      (r) => until(() => add(between(r, 10, 17), between(r, 2, 8)), (p) => carries(p.a, p.b) === 0),
      // The digit first: 4 + 13, counting on from the bigger number.
      (r) => until(() => add(between(r, 2, 8), between(r, 11, 17)), (p) => carries(p.a, p.b) === 0 && p.answer >= 15),
      (r) =>
        r.next() < 0.1 ? add(10, 10) : until(() => either(r, add(between(r, 10, 14), between(r, 5, 9))), (p) => carries(p.a, p.b) === 0 && p.answer >= 17),
    ],
    subtract: [
      (r) => {
        const a = between(r, 3, 9);
        return sub(a, between(r, 1, a - 1));
      },
      (r) => {
        const a = between(r, 6, 9);
        return sub(a, between(r, 2, a - 2));
      },
      // A digit off a teen, within the ten: 17 − 4.
      (r) => until(() => sub(between(r, 12, 19), between(r, 2, 6)), (p) => borrows(p.a, p.b) === 0),
      (r) => until(() => sub(between(r, 15, 19), between(r, 4, 9)), (p) => borrows(p.a, p.b) === 0),
      // A teen off a teen: 18 − 13; or 20 − 10.
      (r) => (r.next() < 0.1 ? sub(20, 10) : until(() => sub(between(r, 13, 19), between(r, 11, 18)), (p) => p.answer > 0 && borrows(p.a, p.b) === 0)),
    ],
  },
  2: {
    add: [
      (r) => until(() => either(r, add(digits(r, 2), between(r, 1, 9))), (p) => carries(p.a, p.b) === 0 && p.answer <= 99),
      (r) => until(() => add(digits(r, 2), digits(r, 2)), (p) => carries(p.a, p.b) === 0 && p.answer <= 99),
      (r) => until(() => either(r, add(digits(r, 2), between(r, 2, 9))), (p) => carries(p.a, p.b) === 1 && p.answer <= 99),
      (r) => until(() => add(digits(r, 2), digits(r, 2)), (p) => carries(p.a, p.b) === 1 && p.answer <= 99),
      (r) => until(() => add(digits(r, 2), digits(r, 2)), (p) => carries(p.a, p.b) >= 1 && p.answer >= 80 && p.answer <= 100),
    ],
    subtract: [
      (r) => until(() => sub(digits(r, 2), between(r, 1, 9)), (p) => borrows(p.a, p.b) === 0),
      (r) => until(() => sub(digits(r, 2), digits(r, 2)), (p) => p.answer > 0 && borrows(p.a, p.b) === 0),
      (r) => until(() => sub(between(r, 20, 99), between(r, 2, 9)), (p) => borrows(p.a, p.b) === 1),
      (r) => until(() => sub(digits(r, 2), digits(r, 2)), (p) => p.answer > 0 && borrows(p.a, p.b) === 1),
      // From a whole ten: 80 − 46, 100 − 37.
      (r) => {
        const a = pickOne(r, [50, 60, 70, 80, 90, 100]);
        return until(() => sub(a, between(r, 11, a - 11)), (p) => p.b % 10 !== 0);
      },
    ],
    // MEB: the tables of 2, 5, 10, 3, 4 (a factor up to 5 by up to 10), in that order; never × 1.
    multiply: [
      (r) => (r.next() < 0.6 ? table(r, [2]) : table(r, [10], 2, 5)),
      (r) => table(r, [5]),
      (r) => table(r, [3]),
      (r) => table(r, [4]),
      (r) => table(r, [3, 4, 5], 6, 10),
    ],
    // MEB: exact division of numbers up to 20.
    divide: [
      (r) => div(2, between(r, 2, 10)),
      (r) => {
        const d = pickOne(r, [2, 3]);
        return div(d, between(r, 2, Math.floor(20 / d)));
      },
      (r) => {
        const d = pickOne(r, [2, 3, 4]);
        return div(d, between(r, 2, Math.floor(20 / d)));
      },
      (r) => {
        const d = pickOne(r, [2, 3, 4, 5]);
        return div(d, between(r, 2, Math.floor(20 / d)));
      },
      (r) => {
        const d = pickOne(r, [3, 4, 5]);
        return div(d, between(r, 2, Math.floor(20 / d)));
      },
    ],
  },
  3: {
    add: [
      (r) => until(() => either(r, add(digits(r, 3), digits(r, 2))), (p) => carries(p.a, p.b) === 0 && p.answer <= 999),
      (r) => until(() => either(r, add(digits(r, 3), digits(r, 2))), (p) => carries(p.a, p.b) >= 1 && p.answer <= 999),
      (r) => until(() => add(digits(r, 3), digits(r, 3)), (p) => carries(p.a, p.b) === 0 && p.answer <= 999),
      (r) => until(() => add(digits(r, 3), digits(r, 3)), (p) => carries(p.a, p.b) === 1 && p.answer <= 999),
      (r) => until(() => add(digits(r, 3), digits(r, 3)), (p) => carries(p.a, p.b) >= 2 && p.answer <= 999),
    ],
    subtract: [
      (r) => until(() => sub(digits(r, 3), digits(r, 2)), (p) => borrows(p.a, p.b) === 0),
      (r) => until(() => sub(digits(r, 3), digits(r, 2)), (p) => borrows(p.a, p.b) >= 1 && p.answer >= 100),
      (r) => until(() => sub(digits(r, 3), digits(r, 3)), (p) => p.answer >= 100 && borrows(p.a, p.b) === 0),
      (r) => until(() => sub(digits(r, 3), digits(r, 3)), (p) => p.answer >= 100 && borrows(p.a, p.b) === 1),
      (r) => until(() => sub(digits(r, 3), digits(r, 3)), (p) => p.answer >= 100 && borrows(p.a, p.b) >= 2),
    ],
    // MEB: the tables to 10; two digits × one and two digits, three digits × one; by 10 and 100.
    multiply: [
      // The tables new this year (6 to 9), then their hard corner: 7 × 8.
      (r) => table(r, [6, 7, 8, 9]),
      (r) => table(r, [6, 7, 8, 9], 6, 9),
      (r) =>
        r.next() < 0.6
          ? until(() => mul(digits(r, 2), between(r, 2, 4)), (p) => noCarryTimes(p.a, p.b))
          : r.next() < 0.6
            ? either(r, mul(between(r, 11, 99), 10))
            : either(r, mul(between(r, 2, 9), 100)),
      (r) =>
        r.next() < 0.5
          ? until(() => mul(digits(r, 2), between(r, 3, 9)), (p) => !noCarryTimes(p.a, p.b))
          : until(() => mul(digits(r, 3), between(r, 2, 9)), (p) => p.answer <= 999 && !noCarryTimes(p.a, p.b)),
      (r) => until(() => either(r, mul(digits(r, 2), between(r, 11, 39))), (p) => p.answer <= 999),
    ],
    // MEB: two digits ÷ one, with and without a remainder; by 10.
    divide: [
      // Division by the whole table, past grade 2's 20: 42 ÷ 6; then the hard corner: 63 ÷ 9.
      (r) => until(() => div(between(r, 3, 9), between(r, 3, 10)), (p) => p.a > 20),
      (r) => div(between(r, 6, 9), between(r, 6, 10)),
      // Two digits ÷ one, past the tables: 84 ÷ 4; or 70 ÷ 10.
      (r) => {
        if (r.next() < 0.2) return div(10, between(r, 2, 9));
        const d = between(r, 2, 8);
        return div(d, between(r, 11, Math.floor(99 / d)));
      },
      (r) => until(() => rem(digits(r, 2), between(r, 4, 9)), (p) => p.answer >= 1 && p.quotient! >= 2),
      (r) =>
        r.next() < 0.5
          ? (() => {
              const d = between(r, 3, 8);
              return div(d, between(r, 11, Math.floor(99 / d)));
            })()
          : until(() => rem(digits(r, 2), between(r, 4, 9)), (p) => p.answer >= 1 && p.quotient! >= 10),
    ],
  },
  4: {
    add: [
      (r) => until(() => add(digits(r, 3), digits(r, 3)), (p) => carries(p.a, p.b) >= 2 && p.answer >= 1000),
      (r) => until(() => either(r, add(digits(r, 4), digits(r, 3))), (p) => carries(p.a, p.b) >= 1 && p.answer <= 9999),
      (r) => until(() => add(digits(r, 4), digits(r, 4)), (p) => carries(p.a, p.b) === 1 && p.answer <= 9999),
      (r) => until(() => add(digits(r, 4), digits(r, 4)), (p) => carries(p.a, p.b) === 2 && p.answer <= 9999),
      (r) => until(() => add(digits(r, 4), digits(r, 4)), (p) => carries(p.a, p.b) >= 3 && p.answer <= 9999),
    ],
    subtract: [
      // Across a hundred into a thousand's worth: 1000 − 3 digits, then four digits.
      (r) => until(() => sub(digits(r, 4), digits(r, 3)), (p) => p.answer < 1000 && borrows(p.a, p.b) >= 2),
      (r) => until(() => sub(digits(r, 4), digits(r, 3)), (p) => p.answer >= 1000 && borrows(p.a, p.b) >= 1),
      (r) => until(() => sub(digits(r, 4), digits(r, 4)), (p) => p.answer >= 100 && borrows(p.a, p.b) === 1),
      (r) => until(() => sub(digits(r, 4), digits(r, 4)), (p) => p.answer >= 100 && borrows(p.a, p.b) >= 2),
      // Borrowing across zeros: 7004 − 3586.
      (r) =>
        until(
          () => sub(between(r, 2, 9) * 1000 + (r.next() < 0.5 ? between(r, 0, 9) : 0), digits(r, 4)),
          (p) => p.answer > 0 && borrows(p.a, p.b) >= 3,
        ),
    ],
    multiply: [
      (r) => until(() => mul(digits(r, 3), between(r, 3, 9)), (p) => p.answer >= 1000),
      // On sight: 345 × 200, 46 × 25 (MEB: by 10, 100, 1000 and their multiples up to 9; by 5, 25, 50).
      (r) =>
        r.next() < 0.65
          ? until(() => either(r, mul(r.next() < 0.5 ? digits(r, 3) : digits(r, 2), between(r, 1, 9) * pickOne(r, [10, 100, 1000]))), (p) => p.answer <= 999999)
          : either(r, mul(between(r, 12, 99), pickOne(r, [5, 25, 50]))),
      (r) => either(r, mul(between(r, 21, 99), between(r, 11, 19))),
      (r) => mul(between(r, 21, 99), between(r, 21, 99)),
      (r) => until(() => mul(digits(r, 3), between(r, 11, 99)), (p) => p.b % 10 !== 0),
    ],
    // MEB: worked with numbers up to 1000; four digits ÷ one at the top level.
    divide: [
      (r) => {
        const d = between(r, 3, 9);
        return div(d, between(r, Math.max(12, Math.ceil(100 / d)), Math.floor(999 / d)));
      },
      (r) => {
        const d = between(r, 2, 9);
        return div(d, between(r, 100, Math.floor(999 / d)));
      },
      (r) => until(() => rem(digits(r, 3), between(r, 4, 9)), (p) => p.answer >= 1),
      // On sight: 46000 ÷ 100; or a zero in the quotient: 624 ÷ 3 = 208.
      (r) =>
        r.next() < 0.5
          ? (() => {
              const by = pickOne(r, [10, 100, 1000]);
              return div(by, (between(r, 2, 99) * 1000) / by);
            })()
          : until(
              () => {
                const d = between(r, 2, 9);
                return div(d, between(r, 100, Math.floor(999 / d)));
              },
              (p) => String(p.answer).slice(1).includes("0"),
            ),
      (r) =>
        r.next() < 0.5
          ? (() => {
              const d = between(r, 3, 9);
              return div(d, between(r, Math.ceil(1000 / d), Math.floor(9999 / d)));
            })()
          : until(() => rem(digits(r, 4), between(r, 4, 9)), (p) => p.answer >= 1),
    ],
  },
  5: {
    // Whole numbers only, at most five digits (MEB: decimals are worked from grade 6).
    add: [
      (r) => until(() => add(digits(r, 4), digits(r, 4)), (p) => p.answer >= 10000),
      (r) => until(() => either(r, add(digits(r, 5), digits(r, 4))), (p) => carries(p.a, p.b) >= 2 && p.answer <= 99999),
      (r) => until(() => add(digits(r, 5), digits(r, 5)), (p) => carries(p.a, p.b) === 2 && p.answer <= 99999),
      (r) => until(() => add(digits(r, 5), digits(r, 5)), (p) => carries(p.a, p.b) === 3 && p.answer <= 99999),
      (r) => until(() => add(digits(r, 5), digits(r, 5)), (p) => carries(p.a, p.b) >= 4 && p.answer <= 99999),
    ],
    subtract: [
      (r) => until(() => sub(digits(r, 5), digits(r, 4)), (p) => borrows(p.a, p.b) === 1),
      (r) => until(() => sub(digits(r, 5), digits(r, 4)), (p) => borrows(p.a, p.b) >= 2),
      (r) => until(() => sub(digits(r, 5), digits(r, 5)), (p) => p.answer >= 1000 && borrows(p.a, p.b) >= 2),
      // Borrowing across zeros: 60000 − 23748, 40050 − 17386.
      (r) =>
        until(
          () => sub(between(r, 2, 9) * 10000 + (r.next() < 0.5 ? between(r, 1, 9) * 10 : 0), r.next() < 0.5 ? digits(r, 4) : digits(r, 5)),
          (p) => p.answer > 0 && borrows(p.a, p.b) >= 4,
        ),
      (r) => until(() => sub(digits(r, 5), digits(r, 5)), (p) => p.answer >= 1000 && borrows(p.a, p.b) >= 4),
    ],
    multiply: [
      (r) => until(() => mul(digits(r, 3), between(r, 41, 99)), (p) => p.answer >= 20000),
      (r) => until(() => mul(digits(r, 3), between(r, 61, 99)), (p) => p.answer >= 50000 && p.b % 10 !== 0),
      (r) => until(() => mul(digits(r, 3), between(r, 101, 199)), (p) => p.b % 10 !== 0),
      (r) => until(() => mul(digits(r, 3), between(r, 201, 599)), (p) => p.b % 10 !== 0),
      (r) => until(() => mul(digits(r, 3), between(r, 601, 999)), (p) => p.a % 10 !== 0 && p.b % 10 !== 0),
    ],
    divide: [
      (r) => {
        const d = between(r, 11, 19);
        return div(d, between(r, Math.max(6, Math.ceil(100 / d)), Math.floor(999 / d)));
      },
      (r) => {
        const d = between(r, 21, 99);
        return div(d, between(r, Math.max(2, Math.ceil(100 / d)), Math.floor(999 / d)));
      },
      (r) => {
        const d = between(r, 11, 99);
        return div(d, between(r, Math.ceil(1000 / d), 99));
      },
      (r) => {
        const d = between(r, 11, 99);
        return div(d, between(r, 100, Math.floor(9999 / d)));
      },
      (r) =>
        r.next() < 0.5
          ? until(() => rem(digits(r, 4), between(r, 11, 99)), (p) => p.answer >= 1)
          : until(
              () => {
                const d = between(r, 11, 49);
                return div(d, between(r, 101, Math.floor(9999 / d)));
              },
              (p) => String(p.answer).slice(1).includes("0"),
            ),
    ],
  },
  6: {
    add: [
      (r) => until(() => either(r, add(decimal(r, 100, 999, 2), decimal(r, 10, 99, 1))), (p) => carries(p.a, p.b) >= 2),
      (r) => until(() => either(r, add(decimal(r, 1, 99, 3), decimal(r, 1, 99, 2))), (p) => carries(p.a, p.b) >= 2),
      // A whole number and a decimal: 125 + 3,875.
      (r) => until(() => either(r, add(between(r, 10, 999), decimal(r, 1, 99, 3))), (p) => carries(p.a, p.b) >= 1),
      (r) => until(() => either(r, add(decimal(r, 100, 999, 3), decimal(r, 10, 999, 1))), (p) => carries(p.a, p.b) >= 3),
      (r) => until(() => either(r, add(decimal(r, 1000, 9999, 2), decimal(r, 100, 999, 3))), (p) => carries(p.a, p.b) >= 3),
    ],
    subtract: [
      (r) => until(() => sub(decimal(r, 100, 999, 2), decimal(r, 10, 99, 1)), (p) => borrows(p.a, p.b) >= 1),
      (r) => until(() => sub(decimal(r, 10, 99, 2), decimal(r, 1, 99, 3)), (p) => p.answer > 0 && borrows(p.a, p.b) >= 2),
      (r) => until(() => sub(decimal(r, 10, 99, 1), decimal(r, 1, 99, 3)), (p) => p.answer > 0 && borrows(p.a, p.b) >= 3),
      // 100 − 37,625.
      (r) => until(() => sub(pickOne(r, [10, 50, 100, 200, 500]), decimal(r, 1, 99, 3)), (p) => p.answer > 0),
      (r) => until(() => sub(decimal(r, 1000, 9999, 2), decimal(r, 100, 999, 3)), (p) => borrows(p.a, p.b) >= 3),
    ],
    multiply: [
      (r) => either(r, mul(decimal(r, 1, 99, 1), between(r, 2, 9))),
      // On sight: 4,35 × 100; 72 × 0,01.
      (r) => until(() => mul(r.next() < 0.5 ? decimal(r, 1, 999, 2) : between(r, 11, 999), pickOne(r, SHIFTS)), (p) => !Number.isInteger(p.a) || p.b < 1),
      (r) => either(r, mul(decimal(r, 1, 99, 2), between(r, 11, 99))),
      (r) => mul(decimal(r, 1, 99, 1), decimal(r, 1, 9, 1)),
      (r) => mul(decimal(r, 1, 99, 2), decimal(r, 0, 9, 2)),
    ],
    divide: [
      (r) => div(between(r, 2, 9), decimal(r, 1, 99, 1)),
      (r) => {
        const by = pickOne(r, SHIFTS);
        return until(
          () => div(by, fix((r.next() < 0.5 ? decimal(r, 1, 999, 2) : between(r, 11, 999)) / by)),
          (p) => !Number.isInteger(p.a) || !Number.isInteger(p.answer),
        );
      },
      // A whole number that doesn't go: 9 ÷ 4 = 2,25.
      (r) => {
        const d = pickOne(r, [4, 5, 8, 20, 25, 40, 50]);
        return until(() => div(d, fix(between(r, 3, 999) / d)), (p) => !Number.isInteger(p.answer) && places(p.answer) <= 3);
      },
      (r) => div(decimal(r, 0, 9, 1), between(r, 2, 99)),
      (r) => div(decimal(r, 0, 9, 2), r.next() < 0.6 ? between(r, 2, 99) : decimal(r, 1, 9, 1)),
    ],
  },
  7: {
    add: [
      (r) => add(...signed(r, between(r, 1, 9), between(r, 1, 9))),
      (r) => add(...signed(r, between(r, 10, 99), between(r, 10, 99))),
      (r) => either(r, add(...signed(r, digits(r, 3), digits(r, 2)))),
      (r) => add(...signed(r, digits(r, 3), digits(r, 3))),
      (r) => either(r, add(...signed(r, decimal(r, 1, 99, 1), decimal(r, 1, 99, 2)))),
    ],
    subtract: [
      // Below zero: 5 − 9, −3 − 4.
      (r) => until(() => sub(...signed(r, between(r, 1, 9), between(r, 2, 9), [...UNDER_ZERO, [-1, 1]])), (p) => p.answer < 0),
      // A negative subtracted: 6 − (−8), −7 − (−3).
      (r) => sub(...signed(r, between(r, 1, 20), between(r, 1, 20), [[1, -1], [-1, -1]])),
      (r) => sub(...signed(r, between(r, 10, 99), between(r, 10, 99), SUB_SIGNS)),
      (r) => sub(...signed(r, digits(r, 3), digits(r, 3), SUB_SIGNS)),
      (r) => sub(...signed(r, decimal(r, 1, 99, 1), decimal(r, 1, 99, 2), SUB_SIGNS)),
    ],
    multiply: [
      (r) => mul(...signed(r, between(r, 2, 9), between(r, 2, 9), [[-1, 1], [1, -1]])),
      (r) => mul(...signed(r, between(r, 3, 9), between(r, 3, 9))),
      (r) => either(r, mul(...signed(r, between(r, 11, 99), between(r, 2, 9)))),
      (r) => mul(...signed(r, between(r, 11, 30), between(r, 11, 30))),
      (r) => mul(...signed(r, decimal(r, 0, 9, 1), r.next() < 0.5 ? decimal(r, 0, 9, 1) : between(r, 2, 19))),
    ],
    divide: [
      (r) => {
        const [d, q] = signed(r, between(r, 2, 9), between(r, 2, 9), [[-1, 1], [1, -1]]);
        return div(d, q);
      },
      (r) => {
        const [d, q] = signed(r, between(r, 3, 9), between(r, 3, 12));
        return div(d, q);
      },
      (r) => {
        const [d, q] = signed(r, between(r, 2, 9), between(r, 11, 99));
        return div(d, q);
      },
      (r) => {
        const [d, q] = signed(r, between(r, 11, 30), between(r, 2, 30));
        return div(d, q);
      },
      (r) => {
        const [d, q] = signed(r, decimal(r, 0, 9, 1), r.next() < 0.6 ? between(r, 2, 30) : decimal(r, 1, 9, 1));
        return div(d, q);
      },
    ],
  },
  8: {
    add: [
      (r) => add(...signed(r, decimal(r, 1, 99, 1), decimal(r, 1, 99, 1))),
      (r) => either(r, add(...signed(r, decimal(r, 1, 999, 2), decimal(r, 1, 99, 1)))),
      (r) => add(...signed(r, digits(r, 4), digits(r, 4))),
      (r) => either(r, add(...signed(r, decimal(r, 10, 999, 2), decimal(r, 10, 999, 3)))),
      (r) => either(r, add(...signed(r, decimal(r, 100, 9999, 2), decimal(r, 10, 999, 3)))),
    ],
    subtract: [
      (r) => sub(...signed(r, decimal(r, 1, 99, 1), decimal(r, 1, 99, 1), SUB_SIGNS)),
      (r) => sub(...signed(r, decimal(r, 1, 999, 2), decimal(r, 1, 99, 1), SUB_SIGNS)),
      (r) => sub(...signed(r, digits(r, 4), digits(r, 4), SUB_SIGNS)),
      (r) => sub(...signed(r, decimal(r, 10, 999, 2), decimal(r, 10, 999, 3), SUB_SIGNS)),
      (r) => sub(...signed(r, decimal(r, 100, 9999, 2), decimal(r, 10, 999, 3), SUB_SIGNS)),
    ],
    multiply: [
      (r) => either(r, mul(...signed(r, decimal(r, 1, 99, 1), between(r, 2, 19)))),
      (r) => mul(...signed(r, decimal(r, 1, 999, 2), pickOne(r, SHIFTS))),
      (r) => either(r, mul(...signed(r, digits(r, 3), between(r, 11, 99)))),
      (r) => mul(...signed(r, decimal(r, 1, 99, 1), decimal(r, 1, 99, 1))),
      (r) => mul(...signed(r, decimal(r, 0, 99, 2), decimal(r, 0, 9, 2))),
    ],
    divide: [
      (r) => {
        const [d, q] = signed(r, between(r, 2, 9), decimal(r, 1, 99, 1));
        return div(d, q);
      },
      (r) => {
        const by = pickOne(r, SHIFTS);
        const [d, q] = signed(r, by, fix(decimal(r, 1, 999, 2) / by));
        return div(d, q);
      },
      (r) => {
        const [d, q] = signed(r, between(r, 11, 99), between(r, 11, 99));
        return div(d, q);
      },
      (r) => {
        const [d, q] = signed(r, decimal(r, 0, 9, 1), between(r, 2, 99));
        return div(d, q);
      },
      (r) => {
        const [d, q] = signed(r, decimal(r, 0, 9, 2), r.next() < 0.6 ? between(r, 2, 99) : decimal(r, 1, 9, 1));
        return div(d, q);
      },
    ],
  },
};

/** The grade an operation opens at: multiplication and division from grade 2. */
export const MIN_GRADE: Record<Operation, number> = { add: 1, subtract: 1, multiply: 2, divide: 2 };

/** A question for a grade, operation and level (0 Temel … 4 Uzman). */
export function problem(grade: number, op: Operation, level: number, r: Random): Problem {
  const g = Math.min(8, Math.max(MIN_GRADE[op], Math.round(grade)));
  const l = Math.min(4, Math.max(0, Math.round(level)));
  const recipe = PLAN[g][op]![l];
  return until(() => recipe(r), (p) => !giveaway(p));
}

/** Never in any cell: a 0, × 1 or ÷ 1, an answer of 0 (−13 − (−13), 5 + (−5)). */
export function giveaway(p: Problem): boolean {
  if (p.a === 0 || p.b === 0) return true;
  if (p.op === "multiply" || p.op === "divide") return Math.abs(p.a) === 1 || Math.abs(p.b) === 1;
  return p.answer === 0;
}

// Wrong choices.

/**
 * Three wrong answers a child could really get, never a giveaway:
 * - small sums: counting slips (±1, ±2) and the ten (±10);
 * - bigger numbers: a carry or a borrow forgotten or made twice (±10, ±100, ±1000: the last digit stays right, so it
 *   can't be found from the last digit alone);
 * - × and ÷: the neighbours in the table; a comma one place off (×10, ÷10); a zero dropped from the quotient;
 * - signs: the sign flipped, a negative subtracted as if it were added;
 * - remainders: the quotient, and the remainders next to it (always smaller than the divisor).
 */
export function wrongAnswers(p: Problem, r: Random): number[] {
  const { a, b, answer } = p;
  const unit = 10 ** -Math.max(places(a), places(b), places(answer));
  const isSigned = a < 0 || b < 0 || answer < 0;
  const size = Math.abs(answer);
  const first: number[] = [];
  const rest: number[] = [];

  if (p.quotient !== undefined) {
    rest.push(p.quotient, answer + 1, answer - 1, 0, b - 1, answer + 2, answer - 2);
  } else {
    if (isSigned && answer !== 0) first.push(-answer);
    if (p.op === "add" || p.op === "subtract") {
      if (isSigned) rest.push(p.op === "add" ? a - b : a + b);
      if (size < 20 && unit === 1) rest.push(answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10);
      else {
        for (let step = unit * 10; step <= size; step *= 10) rest.push(answer + step, answer - step);
        // Below 100 there is one carry to get wrong; a near miss fills in.
        if (size < 100 * unit) rest.push(answer + unit * 11, answer - unit * 11);
      }
    } else if (p.op === "multiply") {
      const [x, y] = [Math.abs(a), Math.abs(b)];
      const sign = Math.sign(answer) || 1;
      if (unit === 1 && x <= 12 && y <= 12) rest.push(sign * x * (y + 1), sign * x * (y - 1), sign * (x + 1) * y, sign * (x - 1) * y);
      else {
        if (unit < 1) rest.push(answer * 10, answer / 10);
        else if (size >= 100) rest.push(answer * 10);
        for (let step = unit * 10; step <= size; step *= 10) rest.push(answer + sign * step, answer - sign * step);
      }
    } else {
      const sign = Math.sign(answer) || 1;
      // Near misses in the quotient's own last place (−38 next to −39, not −38,99).
      const own = 10 ** -places(answer);
      rest.push(answer + sign * own, answer - sign * own, answer * 10);
      if (unit < 1) rest.push(answer / 10);
      const dropped = Number(String(Math.abs(answer)).replace(/0/g, ""));
      if (Number.isInteger(answer) && dropped && dropped !== size) rest.push(sign * dropped);
      if (size <= 12 && unit === 1) rest.push(answer + 2, Math.abs(b));
    }
  }

  const ok = (c: number) =>
    Number.isFinite(c) &&
    c !== answer &&
    (isSigned || c >= 0) &&
    // Whole-number work gets whole-number choices; none an obvious stray (7,06 next to 107,06).
    (unit < 1 || Number.isInteger(c)) &&
    (isSigned || size < 20 || c >= size / 3) &&
    // A remainder is smaller than the divisor: a choice that isn't would give the answer away.
    (p.quotient === undefined || (c >= 0 && c < Math.abs(b))) &&
    places(c) <= Math.max(places(answer), 1) + 1;
  const chosen = new Set<number>();
  for (const c of [...first, ...r.shuffle(rest)].map(fix)) if (chosen.size < 3 && ok(c)) chosen.add(c);
  // Never short of three: neighbours in the answer's own last place.
  const lastPlace = 10 ** -places(answer);
  for (let k = 1; chosen.size < 3 && k < 1000; k++) for (const c of [answer + k * lastPlace, answer - k * lastPlace].map(fix)) if (chosen.size < 3 && ok(c)) chosen.add(c);
  return [...chosen];
}

// On screen.

/** A number as a Turkish child reads it: a decimal comma, a real minus sign, thousands grouped from 10.000 on. */
export function formatNumber(n: number): string {
  const v = fix(n);
  const text = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 6, useGrouping: Math.abs(v) >= 10000 }).format(Math.abs(v));
  return v < 0 ? `−${text}` : text;
}

/** An operand: a negative one in brackets, except the first of a sum or a difference (−7 + 4, 6 − (−8), (−6) × 7). */
export function formatOperand(n: number, first: boolean, op: Operation): string {
  const text = formatNumber(n);
  return n < 0 && !(first && (op === "add" || op === "subtract")) ? `(${text})` : text;
}

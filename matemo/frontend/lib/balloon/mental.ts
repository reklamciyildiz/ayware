import type { Random } from "../random";
import type { Operation } from "../space/engine";
import {
  add,
  between,
  borrows,
  carries,
  div,
  either,
  fix,
  giveaway,
  MIN_GRADE,
  mul,
  pickOne,
  places,
  signed,
  sub,
  SUB_SIGNS,
  until,
  wrongAnswers,
  type Problem,
} from "../operations/curriculum";

/**
 * Balon Patlatma's questions: mental arithmetic (zihinden işlem), grade × operation × difficulty. The MEB programme
 * (Türkiye Yüzyılı Maarif Modeli) asks for it in every primary grade by name (MAT.1.2.2, MAT.2.2.2 and 2.2.5, MAT.3.2.1
 * and 3.2.3, MAT.4.2.1 and 4.2.4; 5th grade "zihinden işlem yapma"), with its strategies: start from the bigger number,
 * make ten, count back (1); add tens, bridge a ten (2); round numbers (3); split numbers, × and ÷ 10/100/1000, × 5, 25, 50
 * (4); round and adjust (5). From 6th grade the year's new numbers are worked in the head the same way: decimals (6),
 * integers and rational numbers (7), the same with more places (8).
 *
 * Dört İşlem (lib/operations/curriculum.ts) is the written work; a balloon question is one a child can do in the head
 * while it rises: no two-carry column sums, no long division. Every question names the strategy (`way`) that does it,
 * shown as its hint and, once solved, under the answer.
 */

export type Way =
  | "countOn"
  | "makeTen"
  | "tenAnd"
  | "onesOnly"
  | "countBack"
  | "onesBack"
  | "placeOnly"
  | "bridgeTen"
  | "bridgeDown"
  | "split"
  | "complement"
  | "compensate"
  | "compensateSub"
  | "repeat"
  | "table"
  | "share"
  | "tenShift"
  | "tenDrop"
  | "roundTimes"
  | "roundShare"
  | "times5"
  | "splitTimes"
  | "splitShare"
  | "nineEleven"
  | "friendly"
  | "bigShare"
  | "decimalAdd"
  | "decimalSub"
  | "decimalShift"
  | "decimalTimes"
  | "decimalShare"
  | "byDecimal"
  | "signAdd"
  | "signSub"
  | "signTimes";

export interface Mental extends Problem {
  way: Way;
}

type Cell = (r: Random) => Mental;
type Cells = readonly [Cell, Cell, Cell];

const as = (way: Way, p: Problem): Mental => ({ ...p, way });
const round = (n: number, to: number) => n % to === 0;
/** A decimal from lo/10^p to hi/10^p with exactly `p` places (its last digit never 0). */
function dec(r: Random, lo: number, hi: number, p: number): number {
  const n = between(r, lo, hi);
  return fix((n % 10 === 0 ? n + 1 : n) / 10 ** p);
}
/** Either cell, half the time each. */
const or = (r: Random, x: () => Mental, y: () => Mental) => (r.next() < 0.5 ? x() : y());

// The cells: PLAN[grade][operation][difficulty]. Each says what it asks in its first line.

const g1: Partial<Record<Operation, Cells>> = {
  add: [
    // 4 + 3: two small numbers, sums under 10, from the bigger one.
    (r) => as("countOn", until(() => add(between(r, 2, 7), between(r, 2, 7)), (p) => p.answer <= 9)),
    // 6 + 4, 10 + 7: the tens facts.
    (r) => or(r, () => { const a = between(r, 2, 8); return as("makeTen", add(a, 10 - a)); }, () => as("tenAnd", either(r, add(10, between(r, 2, 9))))),
    // 13 + 5: a teen and ones, no carrying (MEB 1st grade: eldesiz, up to 20).
    (r) => as("onesOnly", either(r, until(() => add(between(r, 11, 17), between(r, 2, 8)), (p) => carries(p.a, p.b) === 0))),
  ],
  subtract: [
    // 8 − 3: counting back a little.
    (r) => { const b = between(r, 2, 4); return as("countBack", sub(between(r, b + 2, 9), b)); },
    // 17 − 4: a teen less its ones, no breaking the ten.
    (r) => as("onesBack", until(() => sub(between(r, 12, 19), between(r, 2, 8)), (p) => borrows(p.a, p.b) === 0 && p.answer >= 10)),
    // 18 − 12, 20 − 10: a teen less a teen.
    (r) => as("split", until(() => sub(between(r, 13, 20), between(r, 10, 17)), (p) => p.b < p.a - 1 && borrows(p.a, p.b) === 0)),
  ],
};

const g2: Partial<Record<Operation, Cells>> = {
  add: [
    // 34 + 20: tens on a two-digit number.
    (r) => as("placeOnly", until(() => add(between(r, 12, 89), 10 * between(r, 1, 7)), (p) => !round(p.a, 10) && p.answer <= 99)),
    // 47 + 6: over the next ten.
    (r) => as("bridgeTen", until(() => add(between(r, 15, 88), between(r, 3, 9)), (p) => carries(p.a, p.b) === 1 && p.answer <= 99)),
    // 38 + 45: two two-digit numbers, carrying, up to 100.
    (r) => as("split", until(() => add(between(r, 15, 79), between(r, 15, 79)), (p) => carries(p.a, p.b) >= 1 && p.answer <= 100 && !round(p.a, 10) && !round(p.b, 10))),
  ],
  subtract: [
    // 76 − 30
    (r) => as("placeOnly", until(() => sub(between(r, 31, 99), 10 * between(r, 1, 8)), (p) => !round(p.a, 10) && p.answer >= 10)),
    // 52 − 7: down past a ten.
    (r) => as("bridgeDown", until(() => sub(between(r, 21, 95), between(r, 3, 9)), (p) => borrows(p.a, p.b) === 1)),
    // 83 − 47
    (r) => as("split", until(() => sub(between(r, 41, 99), between(r, 12, 88)), (p) => borrows(p.a, p.b) === 1 && p.answer >= 10 && !round(p.b, 10))),
  ],
  // MEB 2nd grade: the 1-5 tables (repeated addition), exact division up to 20 by 2-5.
  multiply: [
    // 3 × 4: both up to 5.
    (r) => as("repeat", either(r, mul(between(r, 2, 5), between(r, 2, 5)))),
    // 5 × 8, 2 × 9: the 2s and 5s past 5.
    (r) => as("repeat", either(r, mul(pickOne(r, [2, 5]), between(r, 6, 10)))),
    // 4 × 7, 3 × 9: the 3s and 4s past 5, the year's hardest facts.
    (r) => as("table", either(r, mul(pickOne(r, [3, 4]), between(r, 6, 10)))),
  ],
  divide: [
    (r) => as("share", div(2, between(r, 2, 10))),
    (r) => or(r, () => as("share", div(5, between(r, 2, 4))), () => as("share", div(3, between(r, 2, 6)))),
    (r) => as("share", until(() => div(between(r, 3, 5), between(r, 3, 6)), (p) => p.a <= 20)),
  ],
};

const g3: Partial<Record<Operation, Cells>> = {
  add: [
    // 345 + 200, 345 + 40
    (r) => as("placeOnly", until(() => add(between(r, 101, 899), r.next() < 0.5 ? 10 * between(r, 2, 9) : 100 * between(r, 1, 8)), (p) => !round(p.a, 10) && carries(p.a, p.b) === 0 && p.answer < 1000)),
    // 67 + 58, 285 + 30
    (r) =>
      or(
        r,
        () => as("split", until(() => add(between(r, 35, 89), between(r, 35, 89)), (p) => carries(p.a, p.b) >= 1 && p.answer >= 100 && !round(p.a, 10) && !round(p.b, 10))),
        () => as("bridgeTen", until(() => add(between(r, 111, 889), 10 * between(r, 2, 9)), (p) => !round(p.a, 10) && carries(p.a, p.b) === 1 && p.answer < 1000)),
      ),
    // 250 + 380: round tens past a hundred.
    (r) => as("split", until(() => add(10 * between(r, 12, 79), 10 * between(r, 12, 79)), (p) => carries(p.a, p.b) >= 1 && p.answer < 1000 && !round(p.a, 100) && !round(p.b, 100))),
  ],
  subtract: [
    // 785 − 300
    (r) => as("placeOnly", until(() => sub(between(r, 201, 999), r.next() < 0.5 ? 100 * between(r, 1, 8) : 10 * between(r, 2, 9)), (p) => !round(p.a, 10) && borrows(p.a, p.b) === 0 && p.answer >= 100)),
    // 100 − 37, 92 − 48
    (r) =>
      or(
        r,
        () => as("complement", until(() => sub(100, between(r, 12, 88)), (p) => !round(p.b, 10))),
        () => as("split", until(() => sub(between(r, 52, 99), between(r, 13, 48)), (p) => borrows(p.a, p.b) === 1 && !round(p.b, 10))),
      ),
    // 720 − 380, 1000 − 460
    (r) => as("split", until(() => sub(10 * between(r, 30, 100), 10 * between(r, 12, 95)), (p) => borrows(p.a, p.b) >= 1 && p.answer >= 20)),
  ],
  // MEB 3rd grade: the tables to 10 (6-9 are new: 2nd grade had 1-5); × 10 and × 100; two digits × one.
  multiply: [
    (r) => as("table", either(r, mul(between(r, 6, 9), between(r, 6, 10)))),
    (r) => or(r, () => as("tenShift", either(r, r.next() < 0.5 ? mul(between(r, 11, 99), 10) : mul(between(r, 2, 9), 100))), () => as("splitTimes", either(r, mul(between(r, 12, 25), between(r, 2, 4))))),
    (r) => as("splitTimes", either(r, until(() => mul(between(r, 26, 49), between(r, 3, 9)), (p) => !round(p.a, 10) && p.answer <= 999))),
  ],
  // The tables backwards; ÷ 10; two digits ÷ one past the tables.
  divide: [
    (r) => as("share", div(between(r, 3, 5), between(r, 6, 10))),
    (r) => as("share", div(between(r, 6, 9), between(r, 3, 9))),
    (r) => or(r, () => as("tenDrop", div(10, between(r, 12, 99))), () => as("splitShare", until(() => div(between(r, 2, 7), between(r, 11, 24)), (p) => p.a <= 99))),
  ],
};

const g4: Partial<Record<Operation, Cells>> = {
  add: [
    // 3420 + 500
    (r) => as("placeOnly", until(() => add(between(r, 1001, 8999), 100 * between(r, 1, 8)), (p) => !round(p.a, 100) && carries(p.a, p.b) === 0)),
    // 2700 + 1600
    (r) => as("split", until(() => add(100 * between(r, 12, 69), 100 * between(r, 12, 49)), (p) => carries(p.a, p.b) >= 1 && p.answer < 10000 && !round(p.a, 1000) && !round(p.b, 1000))),
    // 2450 + 1370 (MEB 4.2.1: split the numbers into their places)
    (r) => as("split", until(() => add(10 * between(r, 105, 499), 10 * between(r, 105, 499)), (p) => carries(p.a, p.b) >= 1 && !round(p.a, 100) && !round(p.b, 100))),
  ],
  subtract: [
    // 5840 − 300
    (r) => as("placeOnly", until(() => sub(between(r, 2001, 9999), r.next() < 0.5 ? 100 * between(r, 1, 9) : 1000 * between(r, 1, 8)), (p) => !round(p.a, 100) && borrows(p.a, p.b) === 0 && p.answer >= 1000)),
    // 1000 − 370, 6200 − 1500
    (r) =>
      or(
        r,
        () => as("complement", until(() => sub(1000, 10 * between(r, 12, 88)), (p) => !round(p.b, 100))),
        () => as("split", until(() => sub(100 * between(r, 30, 95), 100 * between(r, 12, 60)), (p) => borrows(p.a, p.b) >= 1 && p.answer >= 500)),
      ),
    // 5200 − 2750: adding on (MEB 4.2.1: "üzerine ekleme").
    (r) => as("complement", until(() => sub(100 * between(r, 20, 90), 10 * between(r, 105, 600)), (p) => borrows(p.a, p.b) >= 1 && !round(p.b, 100) && p.answer >= 200)),
  ],
  // MEB 4.2.4: the shortcuts. × 10, 100, 1000; their multiples; × 5, 25, 50.
  multiply: [
    (r) => as("tenShift", either(r, r.next() < 0.5 ? mul(between(r, 12, 99), pickOne(r, [100, 1000])) : mul(between(r, 101, 999), 10))),
    (r) => as("roundTimes", either(r, pickOne(r, [() => mul(10 * between(r, 2, 9), 10 * between(r, 2, 9)), () => mul(100 * between(r, 2, 9), between(r, 2, 9)), () => mul(1000 * between(r, 2, 9), between(r, 2, 9))])())),
    (r) => as("times5", pickOne(r, [() => mul(2 * between(r, 6, 49), 5), () => mul(4 * between(r, 3, 24), 25), () => mul(2 * between(r, 6, 30), 50)])()),
  ],
  divide: [
    // 4560 ÷ 10, 7900 ÷ 100, 33.000 ÷ 1000 (3rd grade had two-digit ÷ 10)
    (r) => { const k = pickOne(r, [10, 100, 1000]); return as("tenDrop", div(k, k === 10 ? between(r, 101, 999) : between(r, 12, 99))); },
    (r) => as("roundShare", r.next() < 0.5 ? div(between(r, 2, 9), 100 * between(r, 2, 9)) : div(10 * between(r, 2, 9), 10 * between(r, 2, 9))),
    // 168 ÷ 4 = 160 ÷ 4 + 8 ÷ 4
    (r) => as("splitShare", until(() => div(between(r, 3, 8), between(r, 21, 60)), (p) => p.a <= 999)),
  ],
};

const g5: Partial<Record<Operation, Cells>> = {
  add: [
    // 398 + 245: round and adjust.
    (r) => as("compensate", either(r, until(() => add(100 * between(r, 2, 8) - between(r, 1, 3), between(r, 123, 689)), (p) => !round(p.b, 10)))),
    // 1998 + 2346
    (r) => as("compensate", either(r, until(() => add(1000 * between(r, 1, 6) - between(r, 1, 3), between(r, 1201, 4899)), (p) => !round(p.b, 10)))),
    // 24.500 + 37.800
    (r) => as("split", until(() => add(100 * between(r, 105, 499), 100 * between(r, 105, 499)), (p) => carries(p.a, p.b) >= 1 && !round(p.a, 1000) && !round(p.b, 1000))),
  ],
  subtract: [
    // 1000 − 368
    (r) => as("complement", until(() => sub(1000, between(r, 123, 899)), (p) => !round(p.b, 10))),
    // 725 − 298
    (r) => as("compensateSub", until(() => sub(between(r, 400, 1999), 100 * between(r, 2, 9) - between(r, 1, 3)), (p) => p.answer > 50 && !round(p.a, 10))),
    // 10.000 − 3750, 50.000 − 23.500
    (r) =>
      as(
        "complement",
        r.next() < 0.5
          ? until(() => sub(10000, 10 * between(r, 105, 899)), (p) => !round(p.b, 100))
          : until(() => sub(1000 * between(r, 20, 90), 100 * between(r, 105, 499)), (p) => p.answer > 0 && borrows(p.a, p.b) >= 1 && !round(p.b, 1000)),
      ),
  ],
  multiply: [
    // 34 × 6 = 30 × 6 + 4 × 6
    (r) => as("splitTimes", either(r, until(() => mul(between(r, 23, 98), between(r, 3, 9)), (p) => !round(p.a, 10)))),
    // 47 × 9, 36 × 11
    (r) => as("nineEleven", until(() => mul(between(r, 12, 99), pickOne(r, [9, 11])), (p) => !round(p.a, 10))),
    // 25 × 36 = 25 × 4 × 9, 15 × 14, 12 × 15, 125 × 16
    (r) => as("friendly", either(r, pickOne(r, [() => mul(25, 4 * between(r, 3, 12)), () => mul(15, 2 * between(r, 6, 15)), () => mul(12, between(r, 12, 19)), () => mul(125, 8 * between(r, 2, 9))])())),
  ],
  divide: [
    // 144 ÷ 12, 225 ÷ 25
    (r) => as("share", div(pickOne(r, [11, 12, 15, 25]), between(r, 3, 12))),
    // 576 ÷ 6 = 540 ÷ 6 + 36 ÷ 6
    (r) => as("splitShare", until(() => div(between(r, 6, 9), between(r, 45, 99)), (p) => p.a >= 400 && p.a <= 999)),
    // 4800 ÷ 16 = 1200 ÷ 4
    (r) => as("bigShare", until(() => div(pickOne(r, [12, 15, 16, 24, 25, 45, 48]), r.next() < 0.5 ? 10 * between(r, 2, 9) : 100 * between(r, 2, 5)), (p) => p.a >= 1000 && p.a <= 9999)),
  ],
};

/** A decimal under 1 that a whole number is multiplied or divided by on sight (MEB 6th grade). */
const UNDER_ONE = [0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 0.25, 0.75, 0.05, 0.02] as const;

const g6: Partial<Record<Operation, Cells>> = {
  add: [
    // 0,4 + 0,7
    (r) => as("decimalAdd", add(dec(r, 1, 49, 1), dec(r, 1, 49, 1))),
    // 1,25 + 0,5
    (r) => as("decimalAdd", either(r, add(dec(r, 101, 499, 2), dec(r, 1, 49, 1)))),
    // 2,75 + 1,48
    (r) => as("decimalAdd", until(() => add(dec(r, 105, 795, 2), dec(r, 105, 795, 2)), (p) => carries(p.a, p.b) >= 1)),
  ],
  subtract: [
    // 1 − 0,3, 2,5 − 0,7
    (r) => as("decimalSub", r.next() < 0.5 ? sub(1, dec(r, 1, 9, 1)) : until(() => sub(dec(r, 11, 59, 1), dec(r, 2, 9, 1)), (p) => borrows(p.a, p.b) >= 1)),
    // 5 − 1,25
    (r) => as("decimalSub", until(() => sub(between(r, 2, 9), dec(r, 11, 899, 2)), (p) => p.answer > 0)),
    // 4,05 − 1,8
    (r) => as("decimalSub", until(() => sub(dec(r, 201, 999, 2), dec(r, 5, 49, 1)), (p) => borrows(p.a, p.b) >= 1 && p.answer > 0)),
  ],
  multiply: [
    // 3,45 × 100
    (r) => as("decimalShift", either(r, mul(dec(r, 1, 9999, pickOne(r, [1, 2, 3])), pickOne(r, [10, 100, 1000])))),
    // 0,3 × 4, 2,5 × 4
    (r) => as("decimalTimes", either(r, until(() => mul(dec(r, 2, 35, 1), between(r, 2, 9)), (p) => p.answer <= 50))),
    // 40 × 0,3, 60 × 0,05
    (r) => as("decimalTimes", either(r, mul(between(r, 2, 9) * pickOne(r, [1, 10]), pickOne(r, UNDER_ONE)))),
  ],
  divide: [
    // 45,6 ÷ 10, 7 ÷ 100
    (r) => {
      const k = pickOne(r, [10, 100, 1000]);
      // At most three places in the answer: 76,5 ÷ 100, 765 ÷ 1000.
      return as("decimalShift", until(() => div(k, fix(between(r, 11, 9999) / (k === 1000 ? 1 : 10) / k)), (p) => !Number.isInteger(p.answer) && places(p.answer) <= 3));
    },
    // 4,8 ÷ 4
    (r) => as("decimalShare", div(between(r, 2, 9), dec(r, 2, 19, 1))),
    // 3 ÷ 0,5, 12 ÷ 0,25: a whole number ÷ a decimal under 1.
    (r) => as("byDecimal", until(() => div(pickOne(r, [0.2, 0.25, 0.4, 0.5, 0.05, 0.1]), between(r, 2, 40)), (p) => Number.isInteger(p.a) && p.a >= 2 && p.answer <= 100)),
  ],
};

/** Signs for two magnitudes, at least one negative; a subtraction may also be a small positive less a bigger one. */
const signs = (r: Random, x: number, y: number) => signed(r, x, y);
const subSigns = (r: Random, x: number, y: number): [number, number] => (r.next() < 0.2 ? [Math.min(x, y), Math.max(x, y) + 1] : signed(r, x, y, SUB_SIGNS));
const signAdd = (r: Random, m: () => number) => as("signAdd", add(...signs(r, m(), m())));
const signSub = (r: Random, m: () => number) => as("signSub", sub(...subSigns(r, m(), m())));
const signMul = (r: Random, x: number, y: number) => as("signTimes", either(r, mul(...signs(r, x, y))));
const signDiv = (r: Random, divisor: number, quotient: number) => {
  const [d, q] = signs(r, divisor, quotient);
  return as("signTimes", div(d, q));
};
/** Tenths and quarters: 0,5, 1,25, 2,75, 3,4. */
const rational = (r: Random) => (r.next() < 0.5 ? dec(r, 1, 39, 1) : fix(pickOne(r, [1, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]) / 4));

const g7: Partial<Record<Operation, Cells>> = {
  add: [(r) => signAdd(r, () => between(r, 2, 20)), (r) => signAdd(r, () => between(r, 12, 60)), (r) => signAdd(r, () => rational(r))],
  subtract: [(r) => signSub(r, () => between(r, 2, 20)), (r) => signSub(r, () => between(r, 12, 60)), (r) => signSub(r, () => rational(r))],
  multiply: [
    (r) => signMul(r, between(r, 2, 9), between(r, 2, 9)),
    (r) => signMul(r, between(r, 11, 25), between(r, 2, 9)),
    (r) => signMul(r, dec(r, 1, 25, 1), between(r, 2, 9)),
  ],
  divide: [
    (r) => signDiv(r, between(r, 2, 9), between(r, 2, 9)),
    (r) => signDiv(r, between(r, 11, 25), between(r, 2, 9)),
    (r) => signDiv(r, pickOne(r, [0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.2, 1.5, 2.5]), between(r, 2, 9)),
  ],
};

/** Quarters and hundredths (3,75, 0,45); eighths (0,125, 1,375). */
const hundredths = (r: Random) => (r.next() < 0.5 ? fix(between(r, 5, 40) / 4) : dec(r, 11, 599, 2));
const eighths = (r: Random) => fix(pickOne(r, [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23]) / 8);

const g8: Partial<Record<Operation, Cells>> = {
  add: [(r) => signAdd(r, () => 5 * between(r, 20, 100)), (r) => signAdd(r, () => hundredths(r)), (r) => signAdd(r, () => eighths(r))],
  subtract: [(r) => signSub(r, () => 5 * between(r, 20, 100)), (r) => signSub(r, () => hundredths(r)), (r) => signSub(r, () => eighths(r))],
  multiply: [
    (r) => { const [x, y] = pickOne(r, [() => [25, between(r, 4, 40)], () => [125, between(r, 2, 16)], () => [15, between(r, 4, 30)], () => [12, between(r, 11, 25)]])(); return signMul(r, x, y); },
    (r) => signMul(r, pickOne(r, [0.25, 0.5, 0.75, 1.2, 1.5, 2.5, 0.04, 0.05]), between(r, 4, 40)),
    (r) => signMul(r, pickOne(r, [0.2, 0.3, 0.4, 0.6, 1.2, 1.5, 2.5]), pickOne(r, [0.2, 0.4, 0.5, 0.6, 0.8, 1.2, 1.5])),
  ],
  divide: [
    (r) => signDiv(r, pickOne(r, [12, 15, 16, 24, 25, 50, 125]), between(r, 10, 30)),
    (r) => signDiv(r, pickOne(r, [0.4, 0.5, 0.6, 1.2, 1.5, 2.5]), between(r, 2, 15)),
    (r) => signDiv(r, pickOne(r, [0.04, 0.05, 0.12, 0.15, 0.24, 0.25, 0.75]), between(r, 2, 15)),
  ],
};

const PLAN: Record<number, Partial<Record<Operation, Cells>>> = { 1: g1, 2: g2, 3: g3, 4: g4, 5: g5, 6: g6, 7: g7, 8: g8 };

export const clampGrade = (grade: number) => Math.min(8, Math.max(1, Math.round(grade)));

/** Whether a grade has the operation: × and ÷ from 2nd grade (as Dört İşlem). */
export const hasOperation = (grade: number, op: Operation) => clampGrade(grade) >= MIN_GRADE[op];

/** A mental question for a grade, operation and difficulty (0 Temel, 1 Orta, 2 Zor). */
export function mental(grade: number, op: Operation, tier: number, r: Random): Mental {
  const g = Math.max(MIN_GRADE[op], clampGrade(grade));
  const cell = PLAN[g][op]![Math.min(2, Math.max(0, tier))];
  return until(() => cell(r), (p) => !giveaway(p));
}

/** The largest number a grade has met (MEB): 20 in 1st grade, 100 in 2nd, 1000 in 3rd. No wrong balloon goes past it. */
const CEILING: Record<number, number> = { 1: 20, 2: 100, 3: 1000 };

/** Three wrong balloons: Dört İşlem's real slips (a ten, a carry, a comma, a sign), within the grade's numbers. */
export function wrongBalloons(p: Mental, grade: number, r: Random): number[] {
  const ceiling = CEILING[clampGrade(grade)] ?? Infinity;
  const signed = p.a < 0 || p.b < 0 || p.answer < 0;
  const fits = (c: number) => c !== p.answer && c <= ceiling && (signed || c > 0);
  const out = wrongAnswers(p, r).filter(fits);
  const step = 10 ** -places(p.answer);
  for (let k = 1; out.length < 3; k++) for (const c of [p.answer + k * step, p.answer - k * step].map(fix)) if (out.length < 3 && fits(c) && !out.includes(c)) out.push(c);
  return out;
}

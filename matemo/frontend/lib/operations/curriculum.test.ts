import { describe, expect, test } from "bun:test";
import { createRandom } from "../random";
import type { Operation } from "../space/engine";
import { borrows, carries, fix, formatNumber, formatOperand, MIN_GRADE, places, problem, wrongAnswers, type Problem } from "./curriculum";

const OPS: Operation[] = ["add", "subtract", "multiply", "divide"];
const N = 300;

function cell(grade: number, op: Operation, level: number, n = N): Problem[] {
  const r = createRandom(grade * 1000 + level * 10 + op.length);
  return Array.from({ length: n }, () => problem(grade, op, level, r));
}

const each = (fn: (grade: number, op: Operation, level: number) => void) => {
  for (let grade = 1; grade <= 8; grade++) for (const op of OPS) if (grade >= MIN_GRADE[op]) for (let level = 0; level < 5; level++) fn(grade, op, level);
};

describe("Dört İşlem curriculum: every grade × level × operation", () => {
  test("the answers are right", () => {
    each((grade, op, level) => {
      for (const p of cell(grade, op, level)) {
        if (p.quotient !== undefined) {
          expect(p.a).toBe(p.b * p.quotient + p.answer);
          expect(p.answer).toBeGreaterThan(0);
          expect(p.answer).toBeLessThan(p.b);
        } else if (op === "add") expect(p.answer).toBe(fix(p.a + p.b));
        else if (op === "subtract") expect(p.answer).toBe(fix(p.a - p.b));
        else if (op === "multiply") expect(p.answer).toBe(fix(p.a * p.b));
        else expect(p.a).toBe(fix(p.b * p.answer));
      }
    });
  });

  test("the kind of number is the grade's: negatives from 7, decimals from 6, remainders from 3", () => {
    each((grade, op, level) => {
      const ps = cell(grade, op, level);
      const negative = (p: Problem) => p.a < 0 || p.b < 0 || p.answer < 0;
      const decimal = (p: Problem) => places(p.a) + places(p.b) + places(p.answer) > 0;
      if (grade < 7) expect(ps.some(negative)).toBe(false);
      // A 7th or 8th grader's questions always carry a sign.
      else expect(ps.every(negative)).toBe(true);
      if (grade < 6) expect(ps.some(decimal)).toBe(false);
      if (grade < 3) expect(ps.some((p) => p.quotient !== undefined)).toBe(false);
    });
  });

  test("never a giveaway: no 0, no × 1, no ÷ 1, no x − x", () => {
    each((grade, op, level) => {
      for (const p of cell(grade, op, level)) {
        expect(p.a).not.toBe(0);
        expect(p.b).not.toBe(0);
        if (op === "multiply" || op === "divide") expect(Math.abs(p.b) === 1 || Math.abs(p.a) === 1).toBe(false);
        if (op === "subtract") expect(p.answer).not.toBe(0);
      }
    });
  });

  test("each grade's own work, by the MEB programme", () => {
    // Grade 1: numbers under 20, sums up to 20, never carrying or breaking a ten.
    for (let level = 0; level < 5; level++) {
      expect(cell(1, "add", level).every((p) => p.answer <= 20 && carries(p.a, p.b) === 0)).toBe(true);
      expect(cell(1, "subtract", level).every((p) => p.a <= 20 && p.answer > 0 && borrows(p.a, p.b) === 0)).toBe(true);
    }
    expect(cell(1, "add", 0).every((p) => p.answer <= 9)).toBe(true);
    expect(cell(1, "add", 4).every((p) => p.answer >= 17)).toBe(true);
    // Grade 2: up to 100, carrying only from Zor; tables up to 5 × 10; division up to 20.
    expect(cell(2, "add", 1).every((p) => carries(p.a, p.b) === 0 && p.answer <= 99)).toBe(true);
    expect(cell(2, "add", 3).every((p) => carries(p.a, p.b) === 1)).toBe(true);
    expect(cell(2, "multiply", 4).every((p) => Math.min(p.a, p.b) <= 5 && Math.max(p.a, p.b) <= 10)).toBe(true);
    expect(cell(2, "divide", 4).every((p) => p.a <= 20)).toBe(true);
    // Grade 3: sums under 1000, at Uzman two carries; the 6-9 tables; two digits × two; ÷ one digit up to 100.
    expect(cell(3, "add", 4).every((p) => carries(p.a, p.b) >= 2 && p.answer <= 999)).toBe(true);
    expect(cell(3, "subtract", 4).every((p) => borrows(p.a, p.b) >= 2)).toBe(true);
    expect(cell(3, "multiply", 1).every((p) => Math.min(p.a, p.b) >= 6)).toBe(true);
    expect(cell(3, "multiply", 4).every((p) => Math.min(p.a, p.b) >= 10 && Math.max(p.a, p.b) <= 99 && p.answer <= 999)).toBe(true);
    for (let level = 0; level < 5; level++) {
      expect(cell(3, "multiply", level).every((p) => p.answer <= 999)).toBe(true);
      expect(cell(3, "divide", level).every((p) => p.a <= 99 && p.b <= 10)).toBe(true);
    }
    expect(cell(3, "divide", 3).every((p) => p.quotient !== undefined)).toBe(true);
    // Grade 4: four digits, borrowing across zeros; three digits × up to two; ÷ one digit up to 1000, four digits at Uzman.
    expect(cell(4, "add", 0).every((p) => p.answer >= 1000)).toBe(true);
    for (let level = 0; level < 5; level++) expect(cell(4, "add", level).every((p) => p.answer <= 9999)).toBe(true);
    expect(cell(4, "subtract", 4).every((p) => borrows(p.a, p.b) >= 3)).toBe(true);
    expect(cell(4, "multiply", 4).every((p) => p.a >= 100 && p.b >= 11 && p.b <= 99)).toBe(true);
    for (const level of [0, 1, 2]) expect(cell(4, "divide", level).every((p) => p.a <= 999 && p.b <= 9)).toBe(true);
    expect(cell(4, "divide", 4).every((p) => p.a >= 1000 && p.a <= 9999 && p.b <= 9)).toBe(true);
    // Grade 5: whole numbers of at most five digits; three digits × three; four digits ÷ two.
    for (let level = 0; level < 5; level++)
      for (const op of OPS) expect(cell(5, op, level).every((p) => Number.isInteger(p.a) && Number.isInteger(p.b) && p.a <= 99999 && p.answer <= 999999)).toBe(true);
    expect(cell(5, "add", 2).every((p) => p.a >= 10000 && p.b >= 10000)).toBe(true);
    expect(cell(5, "subtract", 4).every((p) => borrows(p.a, p.b) >= 4)).toBe(true);
    expect(cell(5, "multiply", 4).every((p) => p.a >= 100 && p.b >= 601 && p.b <= 999)).toBe(true);
    for (let level = 0; level < 5; level++) expect(cell(5, "divide", level).every((p) => p.b >= 11 && p.b <= 99 && p.a <= 9999)).toBe(true);
    // Grade 6: × and ÷ with decimals, by 10, 100, 1000 and 0,1, 0,01, 0,001.
    expect(cell(6, "multiply", 3).every((p) => places(p.a) > 0 && places(p.b) > 0)).toBe(true);
    expect(cell(6, "multiply", 1).every((p) => [10, 100, 1000, 0.1, 0.01, 0.001].includes(p.b))).toBe(true);
    expect(cell(6, "divide", 2).every((p) => Number.isInteger(p.a) && !Number.isInteger(p.answer))).toBe(true);
    // Grade 7: a negative subtracted at Orta; signed decimals at Uzman.
    expect(cell(7, "subtract", 1).every((p) => p.b < 0)).toBe(true);
    expect(cell(7, "multiply", 4).every((p) => places(p.a) > 0)).toBe(true);
    // Grade 8: decimals from Temel, four-digit signed numbers at Zor.
    expect(cell(8, "add", 0).every((p) => places(p.a) > 0 && places(p.b) > 0)).toBe(true);
    expect(cell(8, "add", 2).every((p) => Math.abs(p.a) >= 1000 && Math.abs(p.b) >= 1000)).toBe(true);
  });

  test("a 3rd grader's Orta division is not a 6th grader's", () => {
    const third = cell(3, "divide", 1);
    const sixth = cell(6, "divide", 1);
    expect(third.every((p) => Number.isInteger(p.a) && p.a <= 90 && p.answer <= 10)).toBe(true);
    expect(sixth.every((p) => !Number.isInteger(p.a) || !Number.isInteger(p.answer) || [0.1, 0.01, 0.001].includes(p.b))).toBe(true);
  });

  test("a grade's Temel and Orta are its own: mostly not the questions of a grade below", () => {
    for (const op of OPS) {
      const key = (p: Problem) => `${p.a},${p.b},${p.quotient ?? ""}`;
      const pools = new Map<string, Set<string>>();
      for (let grade = MIN_GRADE[op]; grade <= 8; grade++)
        for (let level = 0; level < 5; level++) pools.set(`${grade}:${level}`, new Set(cell(grade, op, level, 2000).map(key)));
      for (let grade = MIN_GRADE[op] + 1; grade <= 8; grade++)
        for (const level of [0, 1]) {
          const own = [...pools.get(`${grade}:${level}`)!];
          for (let below = MIN_GRADE[op]; below < grade; below++)
            for (let l = 0; l < 5; l++) {
              const lower = pools.get(`${below}:${l}`)!;
              const shared = own.filter((k) => lower.has(k)).length / own.length;
              expect({ cell: `${op} ${grade}:${level} in ${below}:${l}`, shared: shared < 0.5 }).toEqual({ cell: `${op} ${grade}:${level} in ${below}:${l}`, shared: true });
            }
        }
    }
  });

  test("the levels climb: a harder level's answers are not smaller on the whole", () => {
    // Up to grade 4 the numbers only grow; from grade 5 the harder levels bring decimals instead.
    for (let grade = 1; grade <= 4; grade++)
      for (const op of ["add", "multiply"] as const) {
        if (grade < MIN_GRADE[op]) continue;
        const median = (level: number) => cell(grade, op, level).map((p) => p.answer).sort((x, y) => x - y)[N / 2];
        expect(median(4)).toBeGreaterThan(median(0));
      }
  });
});

describe("wrong choices", () => {
  test("three, different, believable: the grade's kind of number, remainders smaller than the divisor", () => {
    each((grade, op, level) => {
      const r = createRandom(grade * 31 + level + op.length);
      for (const p of cell(grade, op, level, 120)) {
        const wrong = wrongAnswers(p, r);
        expect(wrong.length).toBe(3);
        expect(new Set([p.answer, ...wrong]).size).toBe(4);
        const signed = p.a < 0 || p.b < 0 || p.answer < 0;
        const decimals = places(p.a) + places(p.b) + places(p.answer) > 0;
        for (const c of wrong) {
          if (!signed) expect(c).toBeGreaterThanOrEqual(0);
          if (!decimals) expect(Number.isInteger(c)).toBe(true);
          if (p.quotient !== undefined) expect(c).toBeLessThan(p.b);
        }
      }
    });
  });

  test("a big sum can't be told from its last digit alone", () => {
    const r = createRandom(3);
    for (const p of [...cell(4, "add", 3), ...cell(5, "subtract", 1)]) {
      const last = (n: number) => Math.abs(n) % 10;
      expect(wrongAnswers(p, r).every((c) => last(c) === last(p.answer))).toBe(true);
    }
  });

  test("signed questions offer the sign slip", () => {
    const r = createRandom(5);
    for (const p of cell(7, "add", 1)) if (p.answer !== 0) expect(wrongAnswers(p, r)).toContain(-p.answer);
  });
});

describe("numbers on screen", () => {
  test("Turkish: decimal comma, real minus, thousands grouped from 10.000", () => {
    expect(formatNumber(12.5)).toBe("12,5");
    expect(formatNumber(0.1 + 0.2)).toBe("0,3");
    expect(formatNumber(-7)).toBe("−7");
    expect(formatNumber(9999)).toBe("9999");
    expect(formatNumber(10000)).toBe("10.000");
    expect(formatNumber(-1234.567)).toBe("−1234,567");
    expect(formatNumber(-0)).toBe("0");
  });

  test("a negative operand in brackets, except the first of + and −", () => {
    expect(formatOperand(-7, true, "add")).toBe("−7");
    expect(formatOperand(-8, false, "subtract")).toBe("(−8)");
    expect(formatOperand(-6, true, "multiply")).toBe("(−6)");
    expect(formatOperand(4.5, false, "divide")).toBe("4,5");
  });
});

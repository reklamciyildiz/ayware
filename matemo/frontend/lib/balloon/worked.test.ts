import { describe, expect, test } from "bun:test";
import { formatNumber } from "../operations/curriculum";
import { begin, openRealms, question, QUESTIONS, TIERS, type BalloonRun } from "./engine";
import { worked } from "./worked";

/** "1.250,5 − (−3) × 4" → its value: grouping dots out, the comma a point, the signs JavaScript's. */
const value = (expression: string) =>
  Function(`return (${expression.replaceAll(".", "").replaceAll(",", ".").replaceAll("−", "-").replaceAll("×", "*").replaceAll("÷", "/")});`)() as number;

function* everyQuestion(seeds: number) {
  for (let grade = 1; grade <= 8; grade++)
    for (const realm of openRealms(grade))
      for (const tier of TIERS)
        for (let s = 1; s <= seeds; s++) {
          const run: BalloonRun = begin(s * 7919 + grade, realm.id, tier, "challenge", grade);
          for (let index = 0; index < QUESTIONS; index++) yield { grade, realm: realm.id, q: question({ ...run, index }) };
        }
}

describe("a solved balloon is worked out with its own numbers", () => {
  test("every step of every question's chain is worth its answer, and the text shows the answer", () => {
    let count = 0;
    for (const { grade, realm, q } of everyQuestion(6)) {
      const w = worked(q);
      expect(w).not.toBeNull();
      const where = `${grade}. sınıf ${realm} ${q.way}: ${w!.text}`;
      expect(w!.chain.length, where).toBeGreaterThanOrEqual(2);
      for (const side of w!.chain) expect(Math.abs(value(side) - q.answer), `${where} [${side}]`).toBeLessThan(1e-9);
      expect(w!.text, where).toContain(formatNumber(q.answer));
      expect(w!.text, where).not.toMatch(/[{}]|undefined|NaN/);
      count++;
    }
    expect(count).toBeGreaterThan(4000);
  }, 60_000);

  test("the ad's questions read as a child would work them", () => {
    expect(worked({ a: 651, b: 80, operation: "add", answer: 731, way: "bridgeTen" })!.text).toBe("Önce 701 sayısına tamamla: 651 + 80 = 651 + 50 + 30 = 701 + 30 = 731.");
    expect(worked({ a: 77, b: 19, operation: "subtract", answer: 58, way: "split" })!.text).toBe("Basamaklara ayır: 77 − 19 = 77 − 10 − 9 = 67 − 9 = 58.");
    expect(worked({ a: 4, b: 17, operation: "multiply", answer: 68, way: "splitTimes" })!.text).toBe("Sayıyı parçala: 4 × 17 = 4 × 10 + 4 × 7 = 40 + 28 = 68.");
    expect(worked({ a: 48, b: 8, operation: "divide", answer: 6, way: "share" })!.text).toBe("Çarpmayla düşün: 8 × 6 = 48.");
    expect(worked({ a: 100, b: 23, operation: "subtract", answer: 77, way: "complement" })!.text).toBe("23 sayısından 30 sayısına, oradan 100 sayısına say: 100 − 23 = 7 + 70 = 77.");
  });
});

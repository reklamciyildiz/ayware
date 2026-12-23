import { describe, expect, test } from "bun:test";
import { begin, choose, next, question } from "./engine";
import { worked } from "./worked";

/**
 * The ad `video/videolar/002-balon-dort-islem` was recorded with these four questions, their balloons in this order, and
 * these worked answers on screen. A change to the game that alters them silently breaks the ad (the finger follows
 * other balloons): re-record it (ayware/video/README.md) and update this list with it.
 */
const KAYIT = [
  { a: 651, b: 80, islem: "add", cevap: 731, balonlar: [741, 631, 731, 721], cozum: "Önce 701 sayısına tamamla: 651 + 80 = 651 + 50 + 30 = 701 + 30 = 731." },
  { a: 77, b: 19, islem: "subtract", cevap: 58, balonlar: [68, 58, 69, 47], cozum: "Basamaklara ayır: 77 − 19 = 77 − 10 − 9 = 67 − 9 = 58." },
  { a: 4, b: 17, islem: "multiply", cevap: 68, balonlar: [68, 58, 78, 69], cozum: "Sayıyı parçala: 4 × 17 = 4 × 10 + 4 × 7 = 40 + 28 = 68." },
  { a: 48, b: 8, islem: "divide", cevap: 6, balonlar: [7, 8, 6, 5], cozum: "Çarpmayla düşün: 8 × 6 = 48." },
];

describe("Balon Patlatma reklamı", () => {
  test("the recorded questions and balloons still come from the scenario's seed", async () => {
    const yol = "../../../../video/videolar/002-balon-dort-islem/senaryo.mjs";
    const { sorular, duraklar } = await import(yol);
    expect(sorular).toEqual(KAYIT.map(({ cozum: _, ...q }) => q));
    duraklar.forEach((d: number[], i: number) => {
      expect(KAYIT[i].balonlar[d.at(-1)!]).toBe(KAYIT[i].cevap);
      expect(new Set(d).size).toBe(3);
    });
  });

  test("the worked answers the ad shows", () => {
    let run = begin(3, "rainbow", 1, "relaxed", 3);
    for (const k of KAYIT) {
      const q = question(run);
      expect(worked(q)?.text).toBe(k.cozum);
      run = next(choose(run, q.answer));
    }
  });
});

import { describe, expect, test } from "bun:test";
import { begin, choose, next, question } from "./engine";
import { worked } from "./worked";

/**
 * The ad `video/videolar/005-balon-kacmadan` was recorded with these four questions, their balloons in this order, and
 * these worked answers on screen; its trap (78 in 92 − 24) is the classic borrow slip. A change to the game that alters
 * them silently breaks the ad: re-record it (ayware/video/README.md) and update this list with it.
 */
const KAYIT = [
  { a: 81, b: 76, islem: "add", cevap: 157, balonlar: [157, 257, 167, 57], cozum: "Basamaklara ayır: 81 + 76 = (80 + 70) + (1 + 6) = 150 + 7 = 157." },
  { a: 92, b: 24, islem: "subtract", cevap: 68, balonlar: [79, 68, 78, 58], cozum: "Basamaklara ayır: 92 − 24 = 92 − 20 − 4 = 72 − 4 = 68." },
  { a: 10, b: 46, islem: "multiply", cevap: 460, balonlar: [360, 450, 470, 460], cozum: "Sona bir sıfır gelir: 10 × 46 = 460." },
  { a: 36, b: 6, islem: "divide", cevap: 6, balonlar: [7, 6, 60, 5], cozum: "Çarpmayla düşün: 6 × 6 = 36." },
];

describe("Balon Patlatma reklamı: kaçmadan yakala", () => {
  test("the recorded questions, balloons and taps still come from the scenario's seed", async () => {
    const yol = "../../../../video/videolar/005-balon-kacmadan/senaryo.mjs";
    const { sorular, dokunuslar, TUZAK } = await import(yol);
    expect(sorular).toEqual(KAYIT.map(({ cozum: _, ...q }) => q));
    dokunuslar.forEach((d: { k: number }[], i: number) => expect(KAYIT[i].balonlar[d.at(-1)!.k]).toBe(KAYIT[i].cevap));
    expect(KAYIT[TUZAK.soru].balonlar[dokunuslar[TUZAK.soru][0].k]).toBe(78);
  });

  test("the worked answers the ad shows", () => {
    let run = begin(51, "rainbow", 1, "relaxed", 3);
    for (const k of KAYIT) {
      const q = question(run);
      expect(worked(q)?.text).toBe(k.cozum);
      run = next(choose(run, q.answer));
    }
  });
});

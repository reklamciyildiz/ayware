import { describe, expect, test } from "bun:test";

/**
 * The ad `video/videolar/003-zaman-ceyrek` was recorded with these four clocks and choices, in this order. A change to the
 * game that alters them silently breaks the ad (the finger would point at other choices): re-record it
 * (ayware/video/README.md) and update this list with it.
 */
const KAYIT = [
  { saat: 375, siklar: ["Saat yediyi çeyrek geçiyor", "Saat yediye çeyrek var", "Saat beşi çeyrek geçiyor", "Saat altıyı çeyrek geçiyor"], dogru: 3 },
  { saat: 465, siklar: ["Saat dokuza çeyrek var", "Saat yediyi çeyrek geçiyor", "Saat sekize çeyrek var", "Saat yediye çeyrek var"], dogru: 2 },
  { saat: 15, siklar: ["Saat bire çeyrek var", "Saat on biri çeyrek geçiyor", "Saat on ikiyi çeyrek geçiyor", "Saat biri çeyrek geçiyor"], dogru: 2 },
  { saat: 45, siklar: ["Saat on ikiyi çeyrek geçiyor", "Saat bire çeyrek var", "Saat ikiye çeyrek var", "Saat on ikiye çeyrek var"], dogru: 1 },
];

describe("Zaman Kulesi reklamı", () => {
  test("the recorded clocks and choices still come from the scenario's seed", async () => {
    const yol = "../../../../video/videolar/003-zaman-ceyrek/senaryo.mjs";
    const { sorular, duraklar } = await import(yol);
    expect(sorular).toEqual(KAYIT);
    // The finger's last stop is the right choice, the two before it are traps.
    duraklar.forEach((d: number[], i: number) => {
      expect(d.at(-1)).toBe(KAYIT[i].dogru);
      expect(new Set(d).size).toBe(3);
    });
  });
});

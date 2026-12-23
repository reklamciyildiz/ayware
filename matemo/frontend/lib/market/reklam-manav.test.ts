import { describe, expect, test } from "bun:test";

/**
 * The ad `video/videolar/008-manav-para-ustu` was recorded on this shop (Güneşli Manav, 2nd grade, Orta, seed 1); its
 * hooks and summary lines name these numbers and its finger taps these buttons. A change to the game that alters them
 * silently breaks the ad: re-record it (ayware/video/README.md) and update this with it.
 */
const KAYIT = {
  liste: [
    { urun: "potato", kg: 1, fiyat: 11 },
    { urun: "lemon", kg: 1, fiyat: 20 },
    { urun: "orange", kg: 2, fiyat: 14 },
  ],
  toplam: 59,
  toplamSik: [57, 31, 59, 45],
  verilen: 100,
  ustu: 41,
  ustuSik: [42, 159, 41, 40],
};

describe("Güneşli Manav reklamı", () => {
  test("the recorded shop still comes from the scenario's seed", async () => {
    const yol = "../../../../video/videolar/008-manav-para-ustu/senaryo.mjs";
    const { ALISVERIS } = await import(yol);
    expect(ALISVERIS).toEqual(KAYIT);
  });
});

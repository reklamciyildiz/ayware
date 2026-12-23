import { describe, expect, test } from "bun:test";

/**
 * The ad `video/videolar/006-okul-kacta-biter` turns the hands of these two tasks; a change to the game that alters them
 * silently breaks it (the hook and the summary line name these numbers): re-record it (ayware/video/README.md) and
 * update this list with it.
 */
const KAYIT = [
  { soru: "45 dakika ders, 20 dakika teneffüs, 40 dakika ders. Hepsi bittiğinde saat kaç olur? Saati kur.", baslangic: "Başlangıç: 12:30", cevap: 14 * 60 + 15, ilk: 13 * 60 + 5 },
  { soru: "35 dakika ders, 10 dakika teneffüs, 30 dakika ders. Hepsi bittiğinde saat kaç olur? Saati kur.", baslangic: "Başlangıç: 14:40", cevap: 15 * 60 + 55, ilk: 14 * 60 + 45 },
];

describe("Zaman Kulesi reklamı: okul kaçta biter", () => {
  test("the recorded tasks still come from the scenario's seed", async () => {
    const yol = "../../../../video/videolar/006-okul-kacta-biter/senaryo.mjs";
    const { sorular } = await import(yol);
    expect(sorular.map(({ aciklama: _, ...s }: { aciklama: string }) => s)).toEqual(KAYIT);
  });
});

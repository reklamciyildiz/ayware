import { describe, expect, test } from "bun:test";

/**
 * The ad `video/videolar/009-labirent-carpim` was recorded on this maze (Köprüler Vadisi, 3rd grade, seed 25); its hooks
 * name these gates and its finger walks this route. A change to the game that alters them silently breaks the ad:
 * re-record it (ayware/video/README.md) and update this with it.
 */
describe("Labirent reklamı", () => {
  test("the recorded maze still comes from the scenario's seed", async () => {
    const yol = "../../../../video/videolar/009-labirent-carpim/senaryo.mjs";
    const { YOL, kapilar, YANLIS } = await import(yol);
    expect(YOL).toBe(31);
    expect(kapilar.map((k: { cevap: string }) => k.cevap)).toEqual(["12", "30", "45", "56"]);
    expect(kapilar[3].secenekler).toContain(YANLIS);
  });
});

import { describe, expect, test } from "bun:test";
import { begin, currentTask, isValid } from "./engine";
import { advance, emptyFrame, fire, targets } from "./physics";

/**
 * The ad `video/videolar/004-uzay-tahmin` was recorded with these four questions (the screen's own, from the run the
 * scenario stores) and its edit (`kurgu.mjs`) finds each explosion with this physics. A change to the game that alters
 * them silently breaks the ad: re-record it (ayware/video/README.md) and update this list with it.
 */
const KAYIT = [
  { ask: "Yaklaşık sonucu vur", show: "88 × 98 ≈ ?", options: ["90.000", "9000", "10.800"], right: 1 },
  { ask: "Yaklaşık sonucu vur", show: "69 × 38 ≈ ?", options: ["2800", "1400", "28.000"], right: 0 },
  { ask: "Yaklaşık sonucu vur", show: "68 × 72 ≈ ?", options: ["49.000", "4900", "3500"], right: 1 },
  { ask: "Yaklaşık sonucu vur", show: "78 × 82 ≈ ?", options: ["8000", "64.000", "6400"], right: 2 },
];
const yol = "../../../../video/videolar/004-uzay-tahmin/senaryo.mjs";

describe("Uzay Macerası reklamı", () => {
  test("the recorded questions still come from the scenario's run, as the screen shows them", async () => {
    const { sorular, depo, TOHUM } = await import(yol);
    expect(sorular).toEqual(KAYIT);
    // The page plays the stored run as it is: a run it would refuse sends it back to the map.
    const run = depo["mm.space.run"];
    expect(isValid(run)).toBe(true);
    expect(run).toEqual(begin(TOHUM, "pyra", 1, 4));
    expect(currentTask(run).show).toBe(KAYIT[0].show);
  });

  test("the ship's place in the scenario is under the answer's meteor, and its laser hits that meteor", async () => {
    const { gemiler, sorular } = await import(yol);
    sorular.forEach((q: (typeof KAYIT)[number], i: number) => {
      const list = targets(q.options.length);
      expect(list[q.right].baseX).toBeCloseTo(gemiler[i], 9);
      // Whenever the laser leaves in the three seconds of a question, it climbs into the answer's meteor (kurgu.mjs).
      for (let at = 1.5; at <= 3.6; at += 0.05) {
        let frame = fire({ ...emptyFrame(), elapsed: at }, gemiler[i]);
        let hit: number | null = null;
        for (let k = 0; k < 240 && hit === null; k++) {
          const r = advance(frame, 1 / 120, list, 1);
          frame = r.frame;
          if (r.impact) hit = r.impact.value;
        }
        expect(hit).toBe(q.right);
      }
    });
  });
});

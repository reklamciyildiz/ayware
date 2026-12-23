import { describe, expect, test } from "bun:test";
import { currentTask, isValid } from "./engine";
import { advance, emptyFrame, fire, targets } from "./physics";

/**
 * The ad `video/videolar/001-uzay-dort-islem` was recorded with these four questions: an old (Kotlin) run, chosen by
 * hand so each question has its job (warm-up, the 56 trap, speed, left to the viewer). A change to the old questions,
 * or to the page's handling of a saved old run, silently breaks the ad: re-record it (ayware/video/README.md) and
 * update this list with it.
 */
const KAYIT = [
  { show: "258 − 150 = ?", options: ["108", "101", "110"], right: 0 },
  { show: "6 × 9 = ?", options: ["56", "54", "49"], right: 1 },
  { show: "72 ÷ 9 = ?", options: ["8", "11", "6"], right: 0 },
  { show: "107 + 235 = ?", options: ["339", "346", "342"], right: 2 },
];
const yol = "../../../../video/videolar/001-uzay-dort-islem/senaryo.mjs";

describe("Uzay Macerası dört işlem reklamı", () => {
  test("the recorded questions still come from the stored old run, as the screen shows them", async () => {
    const { sorular, depo, tuzak } = await import(yol);
    expect(sorular).toEqual(KAYIT);
    expect(KAYIT[1].options[tuzak]).toBe("56");
    // The page plays the stored run as it is: a run it would refuse sends it back to the map.
    const run = depo["mm.space.run"];
    expect(isValid(run)).toBe(true);
    expect(run.v).toBeUndefined();
    expect(currentTask(run).show).toBe(KAYIT[0].show);
  });

  test("each shot leaves from under the meteor it means to hit, and its laser hits that meteor", async () => {
    const { gemiler, plan, sorular, tuzak, RUN } = await import(yol);
    plan.forEach((vuruslar: { ates: boolean }[], i: number) =>
      vuruslar.forEach((s, k) => {
        if (!s.ates) return;
        const q = sorular[i] as (typeof KAYIT)[number];
        const hedef = i === 1 && k === 0 ? tuzak : q.right;
        const list = targets(q.options.length);
        expect(list[hedef].baseX).toBeCloseTo(gemiler[i][k], 9);
        for (let at = 0.5; at <= 6; at += 0.05) {
          let frame = fire({ ...emptyFrame(), elapsed: at }, gemiler[i][k]);
          let hit: number | null = null;
          for (let n = 0; n < 240 && hit === null; n++) {
            const r = advance(frame, 1 / 120, list, RUN.tier);
            frame = r.frame;
            if (r.impact) hit = r.impact.value;
          }
          expect(hit).toBe(hedef);
        }
      }),
    );
  });
});

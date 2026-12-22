import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import {
  answerRoot,
  begin,
  beginEndless,
  clearSpan,
  finish,
  forestOf,
  generate,
  generateFor,
  isValid,
  jump,
  lay,
  score,
  showHint,
  stageOf,
  STAGE_STEPS,
  STAGES,
  stars,
  tapLeaf,
  type Forest,
  type ForestRun,
  type Text,
} from "./engine";

/** The logs (their places) that fill a span exactly, fewest first. */
function plan(target: number, logs: number[]): number[] {
  const best: (number[] | null)[] = Array(target + 1).fill(null);
  best[0] = [];
  for (let x = 1; x <= target; x++)
    logs.forEach((l, i) => {
      const before = x >= l ? best[x - l] : null;
      if (before && (!best[x] || best[x]!.length > before.length + 1)) best[x] = [...before, i];
    });
  if (!best[target]) throw new Error(`no plan for ${target} from ${logs}`);
  return best[target]!;
}

function solveStage(run: ForestRun): ForestRun {
  const f = forestOf(run);
  let r = run;
  const stage = stageOf(r);
  if (stage === "bridge") while (stageOf(r) === "bridge") for (const i of plan(f.bridge.targets[r.span], f.bridge.logs)) r = lay(r, i);
  if (stage === "leaves") while (stageOf(r) === "leaves") r = tapLeaf(r, f.leaves[r.round].wrong);
  if (stage === "trail") while (stageOf(r) === "trail") r = jump(r, f.trail.steps[r.round].target);
  if (stage === "roots") {
    while (!r.solved) r = answerRoot(r, f.roots[r.round].answer);
    r = finish(r);
  }
  return r;
}

const say = (x: Text) => {
  const text = (tr as Record<string, string>)[x.key];
  if (text === undefined) throw new Error(`no text ${x.key}`);
  return text.replace(/\{(\w+)\}/g, (all, k) => (x.vars && k in x.vars ? String(x.vars[k]) : all));
};
/** Everything a child reads in a forest. */
const texts = (f: Forest) => [
  say(f.bridge.hint),
  ...f.bridge.logLabels,
  ...f.bridge.targets.map(f.bridge.show),
  ...f.leaves.flatMap((l) => [...l.values, l.right, say(l.rule)]),
  f.trail.op,
  say(f.trail.hint),
  ...f.trail.steps.flatMap((s) => [s.from, s.to, ...s.choices]),
  ...f.roots.flatMap((q) => [say(q.prompt), say(q.hint), say(q.reason), ...q.options]),
];
/** The visible values of a forest (not the texts). */
const values = (f: Forest) => [
  ...f.bridge.logLabels,
  ...f.bridge.targets.map(f.bridge.show),
  ...f.leaves.flatMap((l) => l.values),
  ...f.trail.steps.flatMap((s) => [s.from, ...s.choices]),
  ...f.roots.flatMap((q) => q.options),
];
const num = (s: string) => Number(s.replace(/\./g, "").replace(",", ".").replace("−", "-"));
const LEVELS = [0, 1, 2] as const;
const GRADES = [1, 2, 3, 4, 5, 6, 7, 8];

describe("Orman Keşfi (Kotlin forest)", () => {
  test("every level: Kotlin's leaves, jumps and questions, every text in the locale", () => {
    for (const d of LEVELS) {
      for (let seed = 1; seed <= 60; seed++) {
        const f = generate(seed * 7919, d);
        expect(f.bridge.targets).toEqual([4, 4, 4]);
        expect(f.bridge.logs).toEqual([1, 2, 3]);
        for (const l of f.leaves) {
          const v = l.values.map(Number);
          expect(v.filter((_, i) => i !== l.wrong).every((x, i, all) => i === 0 || x > all[i - 1])).toBe(true);
          expect(v[0] % 4).toBe(0);
          expect(Math.abs(v[l.wrong] - Number(l.right))).toBeLessThanOrEqual(2);
        }
        for (const s of f.trail.steps) {
          const from = Number(s.from);
          expect(s.choices.map(Number).sort((a, b) => a - b)).toEqual([from + 2, from + 4, from + 6]);
          expect(Number(s.to)).toBe(from + 4);
        }
        for (const q of f.roots) for (const x of [q.prompt, q.hint, q.reason]) expect(x.key in tr).toBe(true);
      }
    }
  });

  test("a round is one stage: it starts there and is over when the stage is", () => {
    STAGES.forEach((stage, part) => {
      const r = begin(77, 2, part);
      expect(r.v).toBeUndefined();
      expect(stageOf(r)).toBe(stage);
      expect(isValid(r)).toBe(true);
      const done = solveStage(r);
      expect(done.completed).toBe(true);
      expect(stageOf(done)).toBeNull();
      expect(stars(done)).toBe(3);
      expect(score(done)).toBe(100);
      expect(isValid(done)).toBe(true);
    });
    expect(STAGE_STEPS).toEqual([3, 3, 4, 3]);
  });

  test("bridge: logs add up to the span; past it is a wrong move that stays off", () => {
    // Logs 1, 2, 3 are at places 0, 1, 2.
    let r = lay(begin(3, 0, 0), 2);
    expect(r.fill).toBe(3);
    r = lay(r, 1);
    expect([r.fill, r.errors[0]]).toEqual([3, 1]);
    r = clearSpan(r);
    expect(r.fill).toBe(0);
    r = lay(lay(r, 1), 1);
    expect([r.span, r.fill]).toEqual([1, 0]);
    r = lay(lay(lay(lay(r, 0), 2), 1), 1);
    expect(r.completed).toBe(true);
    // One slip still three stars.
    expect(stars(r)).toBe(3);
    // A place that is no log is no move.
    const fresh = begin(3, 0, 0);
    expect(lay(fresh, 3)).toBe(fresh);
    expect(lay(fresh, -1)).toBe(fresh);
  });

  test("slips cost stars: one still three, up to three two, more one", () => {
    const f = generate(19, 1);
    const wrong = (r: ForestRun) => tapLeaf(r, (f.leaves[r.round].wrong + 1) % 5);
    let r = wrong(wrong(begin(19, 1, 1)));
    expect([r.round, r.errors[1]]).toEqual([0, 2]);
    expect(stars(solveStage(r))).toBe(2);
    r = showHint(r);
    expect(showHint(r)).toBe(r);
    r = wrong(wrong(r));
    r = solveStage(r);
    expect(stars(r)).toBe(1);
    expect(score(r)).toBeLessThan(100);
  });

  test("a saved round is checked: its stage, or over; an old whole-forest round is let go", () => {
    const r = begin(5, 0, 2);
    expect(isValid({ ...r, stage: 1 })).toBe(false);
    expect(isValid({ ...r, part: undefined })).toBe(false);
    expect(isValid({ ...r, part: 4 })).toBe(false);
    expect(isValid({ ...beginEndless(5, 0), part: 0 })).toBe(false);
    // A Kotlin span holds less than 4.
    expect(isValid({ ...begin(5, 0, 0), fill: 4 })).toBe(false);
  });
});

describe("endless round", () => {
  test("goes on into a new forest after the roots; every step done is a right answer", () => {
    let run = beginEndless(42, 1);
    for (let i = 0; i < 4; i++) run = solveStage(run);
    expect(run.completed).toBe(false);
    expect(run.lap).toBe(1);
    expect(run.stage).toBe(0);
    expect(run.right).toBe(3 + 3 + 4 + 3);
    expect(isValid(run)).toBe(true);
    expect(forestOf(run)).not.toEqual(generate(42, 1));
    run = solveStage(run);
    expect(run.right).toBe(16);
  });

  test("three wrong moves end it; no stars, the score is the right answers", () => {
    let run = beginEndless(7, 0);
    run = solveStage(run);
    const leaf = forestOf(run).leaves[0];
    const wrongLeaf = (r: ForestRun) => tapLeaf(r, leaf.wrong === 2 ? 3 : 2);
    run = wrongLeaf(wrongLeaf(run));
    expect(run.completed).toBe(false);
    run = wrongLeaf(run);
    expect(run.completed).toBe(true);
    expect(stageOf(run)).toBeNull();
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(3);
  });

  test("a normal run never ends on wrong moves", () => {
    let run = begin(7, 0, 0);
    for (let i = 0; i < 5; i++) run = lay(lay(run, 2), 2);
    expect(run.completed).toBe(false);
  });

  test("an endless run of the grade keeps its grade lap after lap", () => {
    let run = beginEndless(42, 2, 6);
    for (let i = 0; i < 4; i++) run = solveStage(run);
    expect([run.lap, run.grade, run.v]).toEqual([1, 6, 2]);
    expect(forestOf(run)).not.toEqual(generateFor(42, 2, 6));
    expect(isValid(run)).toBe(true);
  });
});

describe("forest by grade (Maarif 2024)", () => {
  test("every grade and level: a sound forest, every text written out, nothing left blank", () => {
    for (const g of GRADES)
      for (const d of LEVELS)
        for (let seed = 1; seed <= 120; seed++) {
          const f = generateFor(seed * 104_729 + g, d, g);
          for (const s of texts(f)) {
            expect(s).not.toMatch(/\{|NaN|undefined|Infinity|null/);
            expect(s.trim().length).toBeGreaterThan(0);
          }
          // Each span is filled by two logs or more, and no log is a span by itself.
          for (const target of f.bridge.targets) {
            expect(f.bridge.logs).not.toContain(target);
            expect(plan(target, f.bridge.logs).length).toBeGreaterThanOrEqual(2);
          }
          for (const l of f.leaves) expect(l.values).not.toContain(l.right);
          for (const s of f.trail.steps) expect(s.choices.filter((c) => c === s.to)).toHaveLength(1);
          // The trail is one walk: each stone is where the next jump starts.
          f.trail.steps.slice(1).forEach((s, i) => expect(s.from).toBe(f.trail.steps[i].to));
        }
  }, 60_000);

  test("every grade solves to three stars in each stage, and in the endless round", () => {
    for (const g of GRADES)
      for (const d of LEVELS) {
        STAGES.forEach((_, part) => {
          const r = begin(1000 + g * 31 + d, d, part, g);
          expect([r.v, r.grade]).toEqual([2, g]);
          expect(isValid(r)).toBe(true);
          const done = solveStage(r);
          expect([done.completed, stars(done), score(done)]).toEqual([true, 3, 100]);
          expect(isValid(done)).toBe(true);
        });
        let run = beginEndless(500 + g, d, g);
        for (let i = 0; i < 4; i++) {
          run = solveStage(run);
          expect(isValid(run)).toBe(true);
        }
        expect(run.right).toBe(13);
      }
  }, 60_000);

  test("the grade's numbers: within 20, 100, 1000; no negative number before grade 7", () => {
    const most = { 1: 20, 2: 100, 3: 1000 } as Record<number, number>;
    for (const g of GRADES)
      for (const d of LEVELS)
        for (let seed = 1; seed <= 80; seed++) {
          const f = generateFor(seed * 31 + 7, d, g);
          const shown = values(f);
          if (g <= 6) for (const v of shown) expect(v.startsWith("−")).toBe(false);
          if (most[g]) {
            // The bridge, the leaves, the trail and the tree's answers stay in the grade's range.
            const own = [
              ...f.bridge.targets.map(f.bridge.show),
              ...f.leaves.flatMap((l) => l.values),
              ...f.trail.steps.flatMap((s) => [s.from, s.to]),
              ...f.roots.map((q) => q.options[q.answer]),
            ].filter((v) => /^[\d.]+$/.test(v));
            for (const v of own) expect(num(v)).toBeLessThanOrEqual(most[g]);
          }
        }
  }, 60_000);

  test("each grade's own ideas: quarters, one denominator, decimals, rationals, negative powers, square roots", () => {
    const many = (g: number, d: 0 | 1 | 2) => Array.from({ length: 40 }, (_, i) => generateFor(i * 977 + 3, d, g));
    // Grade 3: whole, half and quarter.
    for (const f of many(3, 1)) expect(f.bridge.logLabels).toEqual(["1/4", "1/2", "3/4"]);
    // Grade 4: one denominator for every log, as it is (6/8, not 3/4).
    for (const f of many(4, 1)) expect(new Set(f.bridge.logLabels.map((l) => l.split("/")[1])).size).toBe(1);
    // Grade 5: the trail's wrong stone adds tops and bottoms (1/4 + 1/4 = 2/8).
    expect(many(5, 0).some((f) => f.trail.steps.some((s) => s.choices.some((c) => /\/8$/.test(c))))).toBe(true);
    // Grade 6: decimals on the bridge.
    for (const f of [...many(6, 0), ...many(6, 1), ...many(6, 2)]) expect(f.bridge.logLabels.every((l) => l.includes(","))).toBe(true);
    // Grade 7: a bridge with a fraction and a decimal; the trail crosses zero.
    expect(many(7, 0).some((f) => f.bridge.logLabels.some((l) => l.includes("/")) && f.bridge.logLabels.some((l) => l.includes(",")))).toBe(true);
    for (const f of many(7, 0)) expect(f.trail.steps.some((s) => s.to.startsWith("−"))).toBe(true);
    // Grade 8: negative powers on the bridge, square roots at the tree, between two whole numbers.
    for (const f of [...many(8, 0), ...many(8, 1), ...many(8, 2)]) {
      expect(f.bridge.logLabels.every((l) => l.includes("⁻"))).toBe(true);
      const between = f.roots[2];
      const [lo, root] = between.options[between.answer].split(" < √").map((x) => parseInt(x, 10));
      expect(lo * lo).toBeLessThan(root);
      expect((lo + 1) * (lo + 1)).toBeGreaterThan(root);
    }
    for (const f of many(8, 2)) expect(f.leaves.every((l) => l.values.every((v) => v.startsWith("√")))).toBe(true);
  }, 60_000);

  test("the old tree's answers are right", () => {
    for (let i = 0; i < 40; i++) {
      // Grade 2: the nests are a product.
      const g2 = generateFor(i * 13 + 1, 1, 2).roots[0];
      const { k, b } = g2.prompt.vars as { k: number; b: number };
      expect(g2.options[g2.answer]).toBe(String(k * b));
      // Grade 6: the expression.
      const e = generateFor(i * 13 + 1, 0, 6).roots[2];
      const v = e.prompt.vars as { a: number; b: number; n: number };
      expect(e.options[e.answer]).toBe(String(v.a * v.n + v.b));
      // Grade 7: the equation's root.
      const q = generateFor(i * 13 + 1, 1, 7).roots[1];
      const w = q.prompt.vars as { k: number; b: number; t: number };
      expect(num(q.options[q.answer]) * w.k + w.b).toBe(w.t);
      // Grade 8: the side of the square.
      const s = generateFor(i * 13 + 1, 2, 8).roots[1];
      expect(num(s.options[s.answer]) ** 2).toBe((s.prompt.vars as { A: number }).A);
    }
  });

  test("the grade changes the forest; the lobby says what each grade's stages ask", () => {
    const shapes = GRADES.map((g) => JSON.stringify(generateFor(99, 1, g).bridge.logLabels));
    expect(new Set(shapes).size).toBe(GRADES.length);
    for (const g of GRADES) {
      expect(`forest.gradeNote.${g}` in tr).toBe(true);
      for (const s of STAGES) expect(`forest.topic.${g}.${s}` in tr).toBe(true);
    }
  });

  test("a saved run of the grade is checked", () => {
    const r = begin(5, 1, 0, 4);
    expect(isValid(r)).toBe(true);
    expect(isValid({ ...r, grade: 9 })).toBe(false);
    expect(isValid({ ...r, grade: undefined })).toBe(false);
    expect(isValid({ ...r, v: undefined })).toBe(false);
    expect(begin(5, 1, 0, null).grade).toBe(1);
    expect(begin(5, 1, 0, 12).grade).toBe(8);
  });
});

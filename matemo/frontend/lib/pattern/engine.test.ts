import { describe, expect, test } from "bun:test";
import {
  advance,
  begin,
  beginEndless,
  choose,
  classicTask,
  correct,
  currentTask,
  hint,
  isValid,
  lapIndex,
  sameTile,
  score,
  stars,
  STOPS,
  submit,
  task,
  TASKS_PER_WORLD,
  wellFormed,
  WORLDS,
  type PatternRun,
  type Task,
  type Text,
} from "./engine";
import { fits } from "./content";

/** The right move for a task: the stone, rule or row position, or the three stones in order. */
function solve(t: Task): { picked: number; selected: number[] } {
  if (t.mechanic === "complete" || t.mechanic === "place") return { picked: t.options.findIndex((o) => sameTile(o, t.answer[0])), selected: [] };
  if (t.mechanic === "rule") return { picked: t.ruleChoices.length ? t.correctRule : t.options.findIndex((o) => sameTile(o, t.answer[0])), selected: [] };
  if (t.mechanic === "spot") return { picked: t.corruptIndex, selected: [] };
  const used = new Set<number>();
  const selected = t.answer.map((a) => {
    const i = t.options.findIndex((o, k) => sameTile(o, a) && (t.mechanic === "create" || !used.has(k)));
    used.add(i);
    return i;
  });
  return { picked: -1, selected };
}

/** The right answer, checked, and on to the next task. */
function right(r: PatternRun): PatternRun {
  const move = solve(currentTask(r)!);
  const chosen = move.selected.length ? move.selected.reduce((acc, i) => choose(acc, i), r) : choose(r, move.picked);
  return advance(submit(chosen));
}

/** A wrong answer, checked: it stays on the board. */
function wrong(r: PatternRun): PatternRun {
  const t = currentTask(r)!;
  if (t.mechanic === "rule") return submit(choose(r, t.ruleChoices.length ? (t.correctRule + 1) % t.ruleChoices.length : t.options.findIndex((o) => !sameTile(o, t.answer[0]))));
  if (t.mechanic === "spot") return submit(choose(r, t.corruptIndex === 0 ? 1 : 0));
  const good = solve(t);
  if (t.mechanic === "complete" || t.mechanic === "place") {
    const other = t.options.findIndex((o) => !sameTile(o, t.answer[0]));
    return submit(choose(r, other));
  }
  return submit([good.selected[1], good.selected[0], good.selected[2]].reduce((acc, i) => choose(acc, i), r));
}

/** Plays a round to its end, wrong once on the first `mistakes` tasks. */
function play(run: PatternRun, mistakes = 0): PatternRun {
  let r = run;
  while (!r.completed) {
    if (mistakes > 0) {
      r = wrong(r);
      expect(r.solved).toBe(false);
      r = { ...r, picked: -1, selected: [] };
      mistakes--;
    }
    r = right(r);
    expect(isValid(r)).toBe(true);
  }
  return r;
}

describe("pattern forest engine", () => {
  test("every task of every grade and level is solvable and well formed", () => {
    for (let grade = 1; grade <= 8; grade++) {
      for (const difficulty of [0, 1, 2]) {
        for (let seed = 1; seed <= 6; seed++) {
          for (let index = 0; index < STOPS; index++) {
            const t = task(seed * 7919, grade, difficulty, index);
            const move = solve(t);
            expect(correct(t, move.picked, move.selected)).toBe(true);
            expect(wellFormed(t, grade)).toBe(true);
            if (t.mechanic === "rule" && t.ruleChoices.length) expect(new Set(t.ruleChoices.map((c) => JSON.stringify(c))).size).toBe(t.ruleChoices.length);
            if (t.mechanic === "complete" || t.mechanic === "place") expect(t.options.length).toBe(t.answer[0].kind === "size" ? 3 : 4);
            for (const tile of [...t.shown, ...t.options]) if (tile.kind === "number" && grade < 7) expect(tile.value).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
  });

  test("the same seed gives the same forest; worlds and mechanics follow the stop", () => {
    expect(task(42, 4, 1, 13)).toEqual(task(42, 4, 1, 13));
    expect(task(42, 4, 1, 0).world).toBe("colors");
    expect(task(42, 4, 1, 29).world).toBe("rules");
    expect(task(42, 4, 1, 9).mechanic).toBe("rule");
  });

  test("a wrong answer stays to be changed and costs the clean count; a hint does too", () => {
    let r = begin(5, 3, 0, 0);
    const t = currentTask(r)!;
    const wrong = t.options.findIndex((o) => !sameTile(o, t.answer[0]));
    r = submit(choose(r, wrong));
    expect(r.solved).toBe(false);
    expect(r.errors).toBe(1);
    r = advance(submit(choose(r, solve(t).picked)));
    expect(r.clean).toBe(0);
    r = hint(r);
    r = advance(submit(choose(r, solve(currentTask(r)!).picked)));
    expect(r.clean).toBe(0);
    expect(r.hints).toBe(1);
  });

  test("a round is one world's six tasks, the forest's own", () => {
    WORLDS.forEach((world, w) => {
      let r = begin(808, 4, 1, w);
      for (let i = 0; i < TASKS_PER_WORLD; i++) {
        expect(currentTask(r)).toEqual(task(808, 4, 1, w * TASKS_PER_WORLD + i));
        expect(currentTask(r)!.world).toBe(world);
        expect(lapIndex(r)).toBe(w * TASKS_PER_WORLD + i);
        r = right(r);
      }
      expect(r.completed).toBe(true);
      expect(r.index).toBe(TASKS_PER_WORLD);
      expect(currentTask(r)).toBeNull();
    });
  });

  test("six clean tasks are three stars and a full score; one slip still three, more cost them", () => {
    const done = play(begin(77, 6, 2, 0));
    expect(done.completed).toBe(true);
    expect(done.clean).toBe(TASKS_PER_WORLD);
    expect(stars(done)).toBe(3);
    expect(score(done)).toBe(100);
    expect(isValid(done)).toBe(true);
    expect(stars(play(begin(77, 6, 2, 1), 1))).toBe(3);
    expect(stars(play(begin(77, 6, 2, 2), 2))).toBe(2);
    expect(stars(play(begin(77, 3, 0, 4), 3))).toBe(1);
    expect(score(play(begin(77, 3, 0, 3), 3))).toBe(50);
    expect(play(hint(begin(9, 2, 0, 1))).clean).toBe(TASKS_PER_WORLD - 1);
  });

  test("a saved run is checked; a broken one is refused", () => {
    const run = begin(1, 1, 0, 2);
    expect(isValid(run)).toBe(true);
    expect(isValid({ ...run, difficulty: 4 })).toBe(false);
    expect(isValid({ ...run, world: 5 })).toBe(false);
    expect(isValid({ ...run, world: 1.5 })).toBe(false);
    // A round saved before rounds were worlds (the whole forest, no world) is let go.
    expect(isValid({ ...run, world: undefined })).toBe(false);
    expect(isValid({ ...run, index: TASKS_PER_WORLD + 1 })).toBe(false);
    expect(isValid({ ...beginEndless(1, 1, 0), world: 0 })).toBe(false);
    expect(isValid({ ...run, v: 3 })).toBe(false);
    expect(isValid(null)).toBe(false);
  });

  test("a round saved before the patterns followed the grade keeps its own tasks and plays to the end", () => {
    const { v: _, ...old } = begin(4242, 5, 1, 2);
    expect(isValid(old)).toBe(true);
    expect(currentTask(old)).toEqual(classicTask(4242, 5, 1, 2 * TASKS_PER_WORLD));
    const done = play(old as PatternRun);
    expect(done.completed).toBe(true);
    expect(done.v).toBeUndefined();
    expect(isValid(done)).toBe(true);
    expect(begin(4242, 5, 1, 2).v).toBe(2);
  });
});

describe("endless round", () => {
  test("goes past the thirtieth task, each lap with new tasks", () => {
    let run = beginEndless(42, 3, 1);
    for (let i = 0; i < STOPS + 3; i++) run = right(run);
    expect(run.completed).toBe(false);
    expect(run.index).toBe(STOPS + 3);
    expect(isValid(run)).toBe(true);
    expect(currentTask(run)!.world).toBe(task(42, 3, 1, 3).world);
    expect(JSON.stringify(currentTask(run))).not.toBe(JSON.stringify(task(42, 3, 1, 3)));
  });

  test("three wrong checks end it; no stars, the score is the right answers", () => {
    let run = beginEndless(7, 2, 0);
    for (let i = 0; i < 4; i++) run = right(run);
    run = wrong(run);
    run = wrong(run);
    expect(run.completed).toBe(false);
    run = wrong(run);
    expect(run.completed).toBe(true);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(4);
  });

  test("a normal round still never ends on wrong answers", () => {
    let run = begin(7, 2, 0, 0);
    for (let i = 0; i < 5; i++) run = wrong(run);
    expect(run.completed).toBe(false);
  });
});

/** Many tasks of a grade, level and world, every mechanic. */
function sample(grade: number, difficulty: number, world: number, seeds = 40): Task[] {
  const out: Task[] = [];
  for (let s = 1; s <= seeds; s++) for (let m = 0; m < TASKS_PER_WORLD; m++) out.push(task(s * 6007 + grade, grade, difficulty, world * TASKS_PER_WORLD + m));
  return out;
}
const keysOf = (t: Task): string[] => {
  const out: string[] = [];
  const walk = (x: Text) => {
    out.push(x.key);
    for (const v of Object.values(x.vars ?? {})) if (typeof v === "object") walk(v);
  };
  [t.ask, t.rule, ...t.explanation, ...t.ruleChoices].forEach(walk);
  return out;
};
const allTiles = (t: Task) => [...t.shown, ...t.options, ...t.answer];

describe("pattern forest: grade × level follows the MEB programme", () => {
  test("every task of every grade, level and world is well formed and only uses numbers the grade reads", () => {
    for (let g = 1; g <= 8; g++) for (const d of [0, 1, 2]) for (let w = 0; w < WORLDS.length; w++)
      for (const t of sample(g, d, w, 25)) {
        expect(wellFormed(t, g)).toBe(true);
        for (const tile of allTiles(t)) expect(fits(g, tile)).toBe(true);
      }
  }, 60_000);

  test("1st grade: counting to 100 by 1, 2, 5, 10 and back from 20, the first three steps given", () => {
    for (const d of [0, 1, 2]) for (const t of sample(1, d, 2)) {
      for (const tile of allTiles(t)) expect(tile.value).toBeLessThanOrEqual(100);
      if (["complete", "order", "create", "rule"].includes(t.mechanic)) expect(t.shown.length).toBe(3);
      expect([1, 2, 5, 10]).toContain(Math.abs(t.shown[1].value - t.shown[0].value));
      if (t.shown[1].value < t.shown[0].value) expect(t.shown[0].value).toBeLessThanOrEqual(20);
    }
  }, 60_000);

  test("2nd grade counts by 2 to 20, 3 to 30, 4 to 40, 5 and 10 to 100; 3rd by 6–9 to 90 and by 10 and 100 to 1000", () => {
    const limit: Record<number, number> = { 2: 20, 3: 30, 4: 40, 5: 100, 10: 100 };
    for (const d of [0, 1, 2]) for (const t of sample(2, d, 2)) {
      const s = Math.abs(t.shown[1].value - t.shown[0].value);
      expect(Object.keys(limit).map(Number)).toContain(s);
      for (const tile of allTiles(t)) expect(tile.value).toBeLessThanOrEqual(limit[s]);
    }
    for (const t of sample(3, 1, 2)) {
      const s = t.shown[1].value - t.shown[0].value;
      expect([6, 7, 8, 9]).toContain(s);
      for (const tile of allTiles(t)) expect(tile.value).toBeLessThanOrEqual(s * 10);
    }
  }, 60_000);

  test("no negatives or decimals before 7th, no fractions before 8th; degrees from 4th, slanted arrows from 5th", () => {
    for (let g = 1; g <= 8; g++) for (const d of [0, 1, 2]) for (let w = 0; w < WORLDS.length; w++) for (const t of sample(g, d, w, 15)) {
      for (const tile of allTiles(t)) {
        if (tile.kind === "number" && g < 7) expect(Number.isInteger(tile.value) && tile.value >= 0).toBe(true);
        if (tile.kind === "number" && g < 8) expect(tile.label ?? "").not.toContain("/");
        if (tile.kind === "arrow" && g < 5) expect(tile.value % 2).toBe(0);
      }
      const keys = keysOf(t);
      if (g < 4) expect(keys).not.toContain("rule.turnDeg");
    }
  }, 60_000);

  test("the rule grows up: kat in 5th, an expression from 6th, a common multiple from 6th, an equation from 7th", () => {
    const keys = (g: number) => new Set([0, 1, 2].flatMap((d) => [0, 1, 2, 3, 4].flatMap((w) => sample(g, d, w, 15).flatMap(keysOf))));
    for (let g = 1; g <= 8; g++) {
      const k = keys(g);
      expect(k.has("rule.kat") || k.has("rule.katFazla") || k.has("rule.katEksik")).toBe(g === 5);
      if (g < 6) expect(k.has("rule.formula") || k.has("ask.again") || k.has("ask.polygon")).toBe(false);
      if (g < 7) expect(k.has("ask.which") || k.has("ask.whichDots")).toBe(false);
      if (g < 5) expect(k.has("ask.ruleTerm") || k.has("ask.farTile") || k.has("ask.count")).toBe(false);
    }
    const six = keys(6);
    expect(six.has("rule.formula") && six.has("ask.again") && six.has("ask.polygon") && six.has("ask.count")).toBe(true);
    const seven = keys(7);
    expect(seven.has("ask.which") && seven.has("explain.equal")).toBe(true);
    const eight = keys(8);
    expect(eight.has("rule.function") && eight.has("explain.powerDown")).toBe(true);
  }, 60_000);

  test("the three levels of a grade and world are not the same patterns", () => {
    const sig = (t: Task) => JSON.stringify([t.shown.slice(0, 3), t.rule]);
    for (let g = 1; g <= 8; g++) for (let w = 0; w < WORLDS.length; w++) {
      const sets = [0, 1, 2].map((d) => new Set(sample(g, d, w, 30).map(sig)));
      for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) {
        const shared = [...sets[a]].filter((x) => sets[b].has(x)).length;
        expect(shared / sets[a].size).toBeLessThan(0.4);
      }
    }
  }, 60_000);

  test("each grade brings rules the grade below has not", () => {
    const rules = (g: number) => new Set([0, 1, 2].flatMap((d) => [0, 1, 2, 3, 4].flatMap((w) => sample(g, d, w, 12).map((t) => t.rule.key + (t.ask.key.startsWith("ask.") && !["ask.complete", "ask.place", "ask.order", "ask.rule", "ask.spot", "ask.create"].includes(t.ask.key) ? t.ask.key : "")))));
    for (let g = 2; g <= 8; g++) {
      const below = rules(g - 1);
      expect([...rules(g)].filter((x) => !below.has(x)).length).toBeGreaterThanOrEqual(2);
    }
  }, 60_000);
});

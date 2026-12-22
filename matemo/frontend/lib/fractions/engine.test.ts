import { describe, expect, test } from "bun:test";
import { cmp, decimal, seen, sound, task, type Task } from "./content";
import { allParts, advance, answer, begin, beginEndless, build, canonical, compare, currentTask, format, fr, generate, hint, isValid, MODES, placeOf, plus, score, stars, submit, TASKS, TASKS_PER_MODE, toggle, type FractionRun } from "./engine";
import { createRandom } from "../random";

function solve(run: FractionRun): FractionRun {
  const t = currentTask(run)!;
  if (t.mode === "fill") {
    let r = run;
    for (let i = 0; i < t.need; i++) r = toggle(r, i);
    return submit(r);
  }
  if (t.mode === "bridge") {
    let r = run;
    for (let i = 0; i < t.need; i++) r = build(r, 1);
    return submit(r);
  }
  return answer(run, t.answer);
}

function play(run: FractionRun, mistakes = 0): FractionRun {
  let r = run;
  while (!r.completed) {
    const t = currentTask(r)!;
    if (mistakes > 0 && (t.mode === "compare" || t.mode === "portal")) {
      r = answer(r, t.choices.find((c) => c !== t.answer)!);
      mistakes--;
    }
    r = advance(solve(r));
  }
  return r;
}

describe("fraction crystals engine", () => {
  test("exact arithmetic", () => {
    expect(format(canonical(fr(6, 8)))).toBe("3/4");
    expect(compare(fr(1, 2), fr(2, 4))).toBe(0);
    expect(compare(fr(2, 3), fr(3, 5))).toBe(1);
    expect(format(plus(fr(1, 4), fr(2, 4)))).toBe("3/4");
  });

  test("every grade, level and kind: five proper tasks of that kind whose answer is among the choices", () => {
    for (let grade = 1; grade <= 8; grade++) {
      for (const difficulty of [0, 1, 2]) {
        for (const mode of MODES) {
          for (let seed = 1; seed <= 20; seed++) {
            const tasks = generate(seed * 104729, grade, difficulty, mode);
            expect(tasks.length).toBe(TASKS_PER_MODE);
            tasks.forEach((t, i) => {
              expect(t.mode).toBe(mode);
              expect(sound(t)).toBe(true);
              if (t.mode === "compare" || t.mode === "portal") {
                expect(t.choices).toContain(t.answer);
                expect(new Set(t.choices).size).toBe(t.choices.length);
                expect(t.choices.length).toBeGreaterThanOrEqual(2);
              }
              // Never the same task twice in a row.
              if (i > 0) expect(seen(t)).not.toBe(seen(tasks[i - 1]));
            });
          }
        }
      }
    }
  });

  test("no two alike while there are enough fractions", () => {
    const tasks = generate(5, 5, 1, "fill");
    expect(new Set(tasks.map((t) => t.target.label)).size).toBe(TASKS_PER_MODE);
  });

  test("a wrong try stays to be fixed; the bridge goes past the target up to the whole", () => {
    let r = begin(9, 4, 1, 0);
    const fill = currentTask(r)!;
    expect(fill.mode).toBe("fill");
    r = submit(toggle(r, 0));
    if (fill.need !== 1) expect(r.solved).toBe(false);
    r = begin(9, 4, 1, 1);
    const bridge = currentTask(r)!;
    expect(bridge.mode).toBe("bridge");
    for (let i = 0; i < 30; i++) r = build(r, 1);
    expect(r.built).toBe(allParts(bridge));
    expect(isValid(r)).toBe(true);
  });

  test("a round is one kind's five tasks", () => {
    MODES.forEach((mode, place) => {
      let r = begin(77, 5, 1, place);
      const seen: string[] = [];
      while (!r.completed) {
        seen.push(currentTask(r)!.mode);
        r = advance(solve(r));
      }
      expect(seen).toEqual(Array(TASKS_PER_MODE).fill(mode));
      expect(placeOf(r)).toBe(place);
      expect(isValid(r)).toBe(true);
    });
  });

  test("stars and score from clean answers", () => {
    const perfect = play(begin(31, 6, 2, 3));
    expect(perfect.clean).toBe(TASKS_PER_MODE);
    expect(stars(perfect)).toBe(3);
    expect(score(perfect)).toBe(100);
    expect(stars(play(begin(31, 6, 2, 3), 1))).toBe(3);
    expect(stars(play(begin(31, 6, 2, 3), 2))).toBe(2);
    expect(stars(play(begin(31, 6, 2, 3), 3))).toBe(1);
    expect(hint(begin(1, 3, 0, 0)).usedHint).toBe(true);
    expect(isValid(perfect)).toBe(true);
    expect(isValid({ ...begin(1, 3, 0, 0), lit: 1 << 9 })).toBe(false);
    // A round without its kind (one kept from before rounds were kinds) is not taken up again.
    const { place: _, ...old } = begin(1, 3, 0, 0);
    expect(isValid(old)).toBe(false);
  });

  test("a round saved before the curriculum tasks keeps its old tasks and still plays to the end", () => {
    const { v: _, ...old } = begin(12, 4, 1, 2);
    expect(isValid(old)).toBe(true);
    const t = currentTask(old)!;
    expect(t.mode).toBe("compare");
    expect(t.choices).toContain(t.answer);
    const done = play(old);
    expect(done.completed).toBe(true);
    expect(done.v).toBeUndefined();
    expect(isValid(done)).toBe(true);
    expect(isValid({ ...begin(12, 4, 1, 2), v: 3 })).toBe(false);
  });
});

describe("endless round", () => {
  const wrong = (run: FractionRun) => {
    const t = currentTask(run)!;
    return t.mode === "fill" || t.mode === "bridge" ? submit(run) : answer(run, t.choices.find((c) => c !== t.answer)!);
  };

  test("goes through the four kinds, five each, each lap with new tasks", () => {
    let run = beginEndless(42, 5, 1);
    const modes: string[] = [];
    for (let i = 0; i < TASKS * 2 + 1; i++) {
      modes.push(currentTask(run)!.mode);
      run = advance(solve(run));
    }
    expect(modes.slice(0, TASKS)).toEqual(MODES.flatMap((m) => Array(TASKS_PER_MODE).fill(m)));
    expect(run.completed).toBe(false);
    expect(run.index).toBe(TASKS * 2 + 1);
    expect(isValid(run)).toBe(true);
    expect(currentTask(run)!.mode).toBe("fill");
    expect(currentTask(run)).not.toEqual(generate(42, 5, 1, "fill")[1]);
  });

  test("three wrong answers end it; no stars, the score is the right answers", () => {
    let run = beginEndless(7, 4, 0);
    for (let i = 0; i < 5; i++) run = advance(solve(run));
    run = wrong(wrong(run));
    expect(run.completed).toBe(false);
    run = wrong(run);
    expect(run.completed).toBe(true);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(5);
  });
});

/** Many tasks of one grade, level and kind. */
function sample(grade: number, difficulty: number, mode: Task["mode"], n = 400): Task[] {
  const r = createRandom(grade * 1009 + difficulty * 31 + mode.length);
  return Array.from({ length: n }, () => task(grade, mode, difficulty, r));
}
const value = (t: Task) => t.target.value.n / t.target.value.d;
const texts = (t: Task) => [t.target.label, t.rival?.label ?? "", t.piece, ...t.choices, ...Object.values(t.vars).map(String)];

describe("fraction crystals: grade × level follows the MEB programme", () => {
  test("every grade, level and kind is sound: the count, the choices and the answer agree", () => {
    for (let g = 1; g <= 8; g++) for (const d of [0, 1, 2]) for (const m of MODES) for (const t of sample(g, d, m, 200)) expect(sound(t)).toBe(true);
  });

  test("1st and 2nd grade: halves and quarters in words only (MAT.2.1.7), never a fraction bar", () => {
    for (const g of [1, 2]) for (const d of [0, 1, 2]) for (const m of MODES)
      for (const t of sample(g, d, m)) {
        for (const x of texts(t)) expect(x).not.toMatch(/\d\/\d|%|,/);
        expect(t.target.value.d === 1 || t.target.value.d === 2 || t.target.value.d === 4).toBe(true);
      }
  });

  test("3rd grade: unit and proper fractions only (MAT.3.1.9–11)", () => {
    for (const d of [0, 1, 2]) for (const m of MODES) for (const t of sample(3, d, m)) {
      expect(value(t)).toBeLessThanOrEqual(1);
      for (const x of texts(t)) expect(x).not.toMatch(/%|,|−|÷|×/);
    }
  });

  test("no decimals or percents before 5th grade, no negatives before 7th, no powers or roots before 8th", () => {
    for (let g = 2; g <= 8; g++) for (const d of [0, 1, 2]) for (const m of MODES) for (const t of sample(g, d, m, 200)) {
      const all = texts(t).join(" ");
      if (g < 5) expect(all).not.toMatch(/\d,\d|%/);
      if (g < 7) {
        expect(t.target.value.n).toBeGreaterThanOrEqual(0);
        expect(all).not.toMatch(/−\d|\(−/);
      }
      if (g < 8) expect(all).not.toMatch(/[²³⁻√]/);
    }
  });

  test("4th grade brings improper and mixed fractions; 5th decimals and percents; 6th operations; 7th negatives; 8th powers and roots", () => {
    const any = (g: number, re: RegExp) => [0, 1, 2].some((d) => MODES.some((m) => sample(g, d, m, 200).some((t) => re.test(texts(t).join(" ")))));
    expect([0, 1, 2].some((d) => sample(4, d, "fill", 200).some((t) => value(t) > 1))).toBe(true);
    expect(any(4, /\d \d+\/\d/)).toBe(true);
    expect(any(5, /\d,\d/)).toBe(true);
    expect(any(5, /%/)).toBe(true);
    expect(any(6, /×|÷/)).toBe(true);
    expect(any(6, /…/)).toBe(true);
    expect(any(7, /−\d/)).toBe(true);
    expect(any(8, /[²⁻√]/)).toBe(true);
  });

  test("the three levels of a grade ask different things", () => {
    for (let g = 2; g <= 8; g++) for (const m of MODES) {
      const sig = [0, 1, 2].map((d) => new Set(sample(g, d, m, 200).map(seen)));
      for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) {
        const shared = [...sig[a]].filter((x) => sig[b].has(x)).length;
        expect(shared / sig[a].size).toBeLessThan(0.35);
      }
    }
  });

  test("a grade's tasks are not the grade below's: each grade has ways of its own", () => {
    const ways = (g: number) => new Set([0, 1, 2].flatMap((d) => MODES.flatMap((m) => sample(g, d, m, 200).map((t) => t.way))));
    for (let g = 3; g <= 8; g++) {
      const below = ways(g - 1);
      expect([...ways(g)].filter((w) => !below.has(w)).length).toBeGreaterThanOrEqual(2);
    }
  });

  test("a comparison's answer follows the values; a repeating decimal is marked", () => {
    for (let g = 2; g <= 8; g++) for (const d of [0, 1, 2]) for (const t of sample(g, d, "compare", 200)) {
      const c = cmp(t.target.value, t.rival!.value);
      expect(t.answer).toBe(c > 0 ? "left" : c < 0 ? "right" : "equal");
    }
    expect(decimal({ n: 1, d: 3 })).toMatch(/…$/);
    expect(decimal({ n: 3, d: 4 })).toBe("0,75");
  });

  test("fill and bridge fit the screen: at most three wholes and the parts fit a run's bit set", () => {
    for (let g = 1; g <= 8; g++) for (const d of [0, 1, 2]) for (const m of ["fill", "bridge"] as const) for (const t of sample(g, d, m, 200)) {
      expect(t.wholes).toBeLessThanOrEqual(3);
      expect(allParts(t)).toBeLessThanOrEqual(30);
      expect(t.need).toBeGreaterThanOrEqual(1);
      expect(t.need).toBeLessThanOrEqual(allParts(t));
    }
  });
});

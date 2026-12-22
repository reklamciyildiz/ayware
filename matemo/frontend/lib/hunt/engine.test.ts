import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import {
  advance,
  begin,
  beginEndless,
  choose,
  currentTask,
  generate,
  hint,
  isValid,
  match,
  MECHANICS,
  pickStone,
  score,
  stars,
  TASKS,
  TASKS_PER_CHAPTER,
  turn,
  unlock,
  worldOf,
  type HuntRun,
  type Text,
} from "./engine";

function solve(run: HuntRun): HuntRun {
  const t = currentTask(run)!;
  let r = run;
  if (t.mechanic === "scan") for (const i of t.targets) r = pickStone(r, i);
  if (t.mechanic === "bridge") for (const tok of [...t.tokens].sort((a, b) => a.value - b.value)) r = pickStone(r, t.tokens.indexOf(tok));
  if (t.mechanic === "pairs") for (const p of t.pairs) r = match(r, p.id, p.id);
  if (t.mechanic === "dial") r = unlock(turn(r, t.target));
  if (t.mechanic === "cipher") r = choose(r, t.answer);
  if (t.mechanic === "trail") for (const p of t.checkpoints) r = choose(r, p.answer);
  return r;
}

/** A wrong move on any kind of task. */
const slip = (run: HuntRun): HuntRun => {
  const t = currentTask(run)!;
  if (t.mechanic === "scan") return pickStone(run, t.options.findIndex((_, i) => !t.targets.includes(i)));
  if (t.mechanic === "bridge") {
    const smallest = Math.min(...t.tokens.map((x) => x.value));
    return pickStone(run, t.tokens.findIndex((x) => x.value !== smallest));
  }
  if (t.mechanic === "pairs") return match(run, t.pairs[0].id, t.pairs[1].id);
  if (t.mechanic === "dial") return unlock(run);
  if (t.mechanic === "cipher") return choose(run, t.choices.find((c) => c !== t.answer)!);
  const portal = t.checkpoints[run.steps.length];
  return choose(run, portal.choices.find((c) => c !== portal.answer)!);
};

/** Plays a round to its end, slipping once on each of the first `slips` tasks. */
const play = (run: HuntRun, slips = 0) => {
  let r = run;
  while (!r.completed) {
    if (slips > 0) {
      r = slip(r);
      slips--;
    }
    r = advance(solve(r));
  }
  return r;
};

const texts = (t: ReturnType<typeof generate>[number]): Text[] => [
  t.prompt,
  t.hint,
  t.explanation,
  ...(t.mechanic === "trail" ? t.checkpoints.map((p) => p.prompt) : []),
];

describe("number hunt engine", () => {
  test("every grade and level: 24 tasks, all six kinds in each chapter, every text in the locale", () => {
    for (let grade = 1; grade <= 8; grade++) {
      for (const d of [0, 1, 2] as const) {
        for (let seed = 1; seed <= 15; seed++) {
          const tasks = generate(seed * 7919, grade, d);
          expect(tasks.length).toBe(TASKS);
          for (let c = 0; c < 4; c++) expect(tasks.slice(c * 6, c * 6 + 6).map((t) => t.mechanic).sort()).toEqual([...MECHANICS].sort());
          for (const t of tasks) for (const x of texts(t)) expect(`hunt.${x.key}` in tr).toBe(true);
        }
      }
    }
  }, 60_000);

  test("the worlds by grade", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(worldOf)).toEqual(["beach", "beach", "temple", "temple", "crystals", "crystals", "universe", "universe"]);
  });

  test("wrong moves stay to be fixed; a bridge must be laid in order", () => {
    let r = begin(5, 3, 1, 0);
    while (currentTask(r)!.mechanic !== "bridge") r = advance(solve(r));
    const t = currentTask(r)!;
    if (t.mechanic !== "bridge") throw new Error();
    const largest = t.tokens.indexOf([...t.tokens].sort((a, b) => b.value - a.value)[0]);
    r = pickStone(r, largest);
    expect(r.errors).toBe(1);
    expect(r.steps).toEqual([]);
    expect(isValid(r)).toBe(true);
    r = solve(r);
    expect(r.solved).toBe(true);
  });

  test("a round is one chapter: its six tasks, then it ends", () => {
    for (let c = 0; c < 4; c++) {
      const chapter = c as 0 | 1 | 2 | 3;
      const all = generate(31, 4, 1);
      let r = begin(31, 4, 1, chapter);
      const seen = [];
      while (!r.completed) {
        seen.push(currentTask(r)!);
        r = advance(solve(r));
      }
      expect(seen).toEqual(all.slice(c * TASKS_PER_CHAPTER, (c + 1) * TASKS_PER_CHAPTER));
      expect(seen.every((t) => t.chapter === c)).toBe(true);
      expect(r.index).toBe(TASKS_PER_CHAPTER);
      expect(isValid(r)).toBe(true);
    }
  });

  test("stars and score", () => {
    const perfect = play(begin(77, 6, 2, 1));
    expect(perfect.clean).toBe(TASKS_PER_CHAPTER);
    expect(stars(perfect)).toBe(3);
    expect(score(perfect)).toBe(100);
    expect(stars(play(begin(77, 6, 2, 1), 1))).toBe(3);
    expect(stars(play(begin(77, 6, 2, 1), 2))).toBe(2);
    expect(stars(play(begin(77, 6, 2, 1), 3))).toBe(1);
    expect(hint(begin(1, 2, 0, 0)).usedHint).toBe(true);
    expect(isValid(perfect)).toBe(true);
    expect(isValid({ ...begin(1, 2, 0, 0), steps: [1, 1] })).toBe(false);
  });

  test("a round without a chapter (saved before rounds were chapters) is not valid", () => {
    const { chapter: _, ...old } = begin(1, 2, 0, 0);
    expect(isValid(old)).toBe(false);
    expect(isValid({ ...begin(1, 2, 0, 0), chapter: 4 })).toBe(false);
    expect(isValid({ ...beginEndless(1, 2, 0), chapter: 0 })).toBe(false);
  });
});

describe("endless round", () => {
  test("goes past the 24th task, each lap with new tasks", () => {
    let run = beginEndless(42, 5, 1);
    for (let i = 0; i < TASKS + 2; i++) run = advance(solve(run));
    expect(run.completed).toBe(false);
    expect(run.index).toBe(TASKS + 2);
    expect(isValid(run)).toBe(true);
    expect(currentTask(run)).not.toEqual(generate(42, 5, 1)[2]);
  });

  test("three wrong moves end it; no stars, the score is the right answers", () => {
    for (let k = 0; k < 6; k++) {
      let run = beginEndless(100 + k, 3, 0);
      for (let i = 0; i < k; i++) run = advance(solve(run));
      run = slip(slip(run));
      expect(run.completed).toBe(false);
      run = slip(run);
      expect(run.completed).toBe(true);
      expect(isValid(run)).toBe(true);
      expect(stars(run)).toBe(0);
      expect(score(run)).toBe(k);
    }
  });
});

/** Every number a child sees or gives in a task. */
const shown = (t: ReturnType<typeof generate>[number]): string[] =>
  t.mechanic === "scan" ? t.options
  : t.mechanic === "bridge" ? t.tokens.map((x) => x.label)
  : t.mechanic === "dial" ? [String(t.target)]
  : t.mechanic === "pairs" ? t.pairs.flatMap((p) => [p.left, p.right])
  : t.mechanic === "cipher" ? t.choices
  : t.checkpoints.flatMap((p) => [...p.choices, ...Object.values(p.prompt.vars ?? {}).map(String)]);
const runs = (grade: number, d: 0 | 1 | 2, seeds = 40) => Array.from({ length: seeds }, (_, i) => generate((i + 1) * 104729, grade, d)).flat();
const numbersIn = (s: string) => [...s.replace(/\./g, "").matchAll(/\d+/g)].map((m) => Number(m[0]));

describe("number hunt: grade × level follows the MEB programme", () => {
  test("every grade has its own four missions", () => {
    for (let g = 1; g <= 8; g++) for (let c = 0; c < 4; c++) expect(`hunt.mission.${g}.${c}` in tr).toBe(true);
  }, 60_000);

  test("no negative numbers before grade 7 (tam sayılar are 7th grade)", () => {
    for (let g = 1; g <= 6; g++)
      for (const d of [0, 1, 2] as const)
        for (const t of runs(g, d)) {
          if (t.mechanic === "dial") expect(t.lower).toBeGreaterThanOrEqual(0);
          for (const s of shown(t)) expect(s.startsWith("−") || s.startsWith("-")).toBe(false);
        }
  }, 60_000);

  test("grade 1 stays within 100, and its sums and differences within 20", () => {
    for (const d of [0, 1, 2] as const)
      for (const t of runs(1, d)) {
        for (const s of shown(t)) for (const n of numbersIn(s)) expect(n).toBeLessThanOrEqual(100);
        if (t.chapter >= 2) for (const s of shown(t)) for (const n of numbersIn(s)) expect(n).toBeLessThanOrEqual(20);
      }
  }, 60_000);

  test("grade 2 stays within 100; grade 3 within 1000", () => {
    for (const d of [0, 1, 2] as const) {
      for (const t of runs(2, d)) for (const s of shown(t)) for (const n of numbersIn(s)) expect(n).toBeLessThanOrEqual(100);
      for (const t of runs(3, d)) for (const s of shown(t)) for (const n of numbersIn(s)) expect(n).toBeLessThanOrEqual(1000);
    }
  }, 60_000);

  test("each notation waits for its grade: decimals and % from 5, roots and negative powers in 8", () => {
    for (let g = 1; g <= 8; g++)
      for (const d of [0, 1, 2] as const)
        for (const t of runs(g, d, 20))
          for (const s of shown(t)) {
            if (g < 5) expect(/\d,\d|%/.test(s)).toBe(false);
            if (g < 8) expect(/[√⁻]/.test(s)).toBe(false);
          }
  }, 60_000);

  test("levels differ: a Zor round shares little with a Temel round of the same grade", () => {
    const key = (t: ReturnType<typeof generate>[number]) => `${t.chapter}:${JSON.stringify(t.prompt)}:${shown(t).slice().sort().join("|")}`;
    for (let g = 1; g <= 8; g++) {
      const easy = new Set(runs(g, 0).map(key));
      const hard = runs(g, 2).map(key);
      expect(hard.filter((k) => easy.has(k)).length / hard.length).toBeLessThan(0.1);
    }
  }, 60_000);

  test("grades differ: no grade replays the one below it", () => {
    const key = (t: ReturnType<typeof generate>[number]) => JSON.stringify(t.prompt) + shown(t).slice().sort().join("|");
    for (let g = 2; g <= 8; g++)
      for (const d of [0, 1, 2] as const) {
        const below = new Set(runs(g - 1, d).map(key));
        const here = runs(g, d).map(key);
        expect(here.filter((k) => below.has(k)).length).toBe(0);
      }
  }, 60_000);
});

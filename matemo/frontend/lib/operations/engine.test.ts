import { describe, expect, test } from "bun:test";
import { ENDLESS_LIVES } from "../board";
import { createRandom } from "../random";
import { allowed, begin, beginEndless, effectiveLevel, generate, isValid, MIXED_ROUNDS, next, options, pick, questionKey, score, secondsFor, stars, timedOut, TIMEOUT, type OpsRun } from "./engine";

function play(run: OpsRun, wrongEvery = 0): OpsRun {
  let r = run;
  let i = 0;
  while (!r.completed) {
    const q = r.question!;
    const wrong = wrongEvery > 0 && i % wrongEvery === 0;
    r = next(pick(r, wrong ? q.choices.find((c) => c !== q.answer)! : q.answer));
    i++;
  }
  return r;
}

describe("operations engine", () => {
  test("every question has four different choices, the answer among them (curriculum.test.ts checks the questions)", () => {
    for (let grade = 1; grade <= 8; grade++) {
      for (let level = 0; level < 5; level++) {
        for (const op of ["add", "subtract", "multiply", "divide"] as const) {
          if (!allowed(grade, op)) continue;
          const r = createRandom(grade * 100 + level * 10 + op.length);
          for (let i = 0; i < 100; i++) {
            const q = generate(grade, op, level, r);
            const choices = options(q, r);
            expect(new Set(choices).size).toBe(4);
            expect(choices).toContain(q.answer);
          }
        }
      }
    }
  });

  test("the clock gives the harder levels more time", () => {
    expect(secondsFor(3, 0)).toBe(25);
    expect(secondsFor(3, 4)).toBe(35);
    expect(secondsFor(8, 4)).toBe(45);
    for (let grade = 3; grade <= 8; grade++) for (let level = 1; level < 5; level++) expect(secondsFor(grade, level)).toBeGreaterThanOrEqual(secondsFor(grade, level - 1));
  });

  test("grade 1 has no multiplication or division; grade 2 does", () => {
    expect(allowed(1, "multiply")).toBe(false);
    expect(allowed(1, "divide")).toBe(false);
    expect(allowed(2, "divide")).toBe(true);
    const mixed = play(begin(4, "mixed", 0, 1));
    expect(mixed.exposure.multiply + mixed.exposure.divide).toBe(0);
  });

  test("a run is the same for the same seed and never repeats a question while the pool lasts", () => {
    const a = play(begin(99, "add", 2, 4));
    const b = play(begin(99, "add", 2, 4));
    expect(a.asked).toEqual(b.asked);
    expect(new Set(a.asked).size).toBe(a.asked.length);
    expect(questionKey({ op: "add", a: 3, b: 5 })).toBe(questionKey({ op: "add", a: 5, b: 3 }));
    expect(questionKey({ op: "divide", a: 47, b: 5, quotient: 9 })).not.toBe(questionKey({ op: "divide", a: 47, b: 5 }));
  });

  test("two misses in a row step the level down; two right answers bring it back", () => {
    let r = begin(5, "subtract", 3, 5);
    const miss = (run: OpsRun) => next(pick(run, null));
    const hit = (run: OpsRun) => next(pick(run, run.question!.answer));
    r = miss(miss(r));
    expect(r.supported).toBe(true);
    expect(effectiveLevel(r)).toBe(2);
    r = hit(hit(r));
    expect(r.supported).toBe(false);
    expect(effectiveLevel(r)).toBe(3);
  });

  test("question counts, points and stars follow the Kotlin app", () => {
    const easy = play(begin(1, "add", 0, 3));
    expect(easy.total).toBe(10);
    expect(easy.points).toBe(100);
    expect(stars(easy)).toBe(3);
    expect(play(begin(1, "add", 4, 3)).total).toBe(15);
    expect(stars(play(begin(1, "add", 0, 3), 4))).toBe(2);
    expect(stars(play(begin(1, "add", 0, 3), 2))).toBe(1);
    expect(stars(play(begin(1, "add", 0, 3), 1))).toBe(0);
    const mixed = play(begin(2, "mixed", 1, 6));
    expect(mixed.total).toBe(MIXED_ROUNDS);
    expect(mixed.points).toBe(12 * 10 + 2 * (1 + 2 + 3 + 4 + 5 * 8));
    expect(Object.values(mixed.exposure).every((n) => n === 3)).toBe(true);
  });

  test("a time-out counts as wrong and shows the answer; saved runs are checked", () => {
    const r = pick(begin(8, "multiply", 1, 4), null);
    expect(r.picked).toBe(TIMEOUT);
    expect(timedOut(r)).toBe(true);
    expect(r.wrong).toBe(1);
    expect(pick(r, r.question!.answer)).toBe(r);
    expect(isValid(begin(8, "divide", 0, 2))).toBe(true);
    expect(isValid(play(begin(8, "divide", 0, 2)))).toBe(true);
    expect(isValid({ ...begin(8, "divide", 0, 2), mode: "power" })).toBe(false);
  });

  test("a 7th grader can pick −1 without it reading as a time-out; runs saved with the old -1 still read as one", () => {
    let run = begin(3, "add", 0, 7);
    for (let i = 0; i < 40 && !run.question!.choices.includes(-1); i++) run = begin(3 + i, "add", 0, 7);
    expect(run.question!.choices).toContain(-1);
    expect(timedOut(pick(run, -1))).toBe(false);
    const old = { ...pick(begin(8, "multiply", 1, 4), null), picked: -1 };
    expect(timedOut(old)).toBe(true);
  });
});

describe("endless round", () => {
  const right = (run: OpsRun) => next(pick(run, run.question!.answer));
  const wrong = (run: OpsRun) => next(pick(run, run.question!.choices.find((c) => c !== run.question!.answer)!));

  test("goes past the mixed adventure's last question, only with the operations the grade allows", () => {
    let run = beginEndless(42, 2, 1);
    const ops = new Set<string>();
    for (let i = 0; i < MIXED_ROUNDS * 4; i++) {
      ops.add(run.question!.op);
      run = right(run);
    }
    expect(run.completed).toBe(false);
    expect(run.correct).toBe(MIXED_ROUNDS * 4);
    expect([...ops].sort()).toEqual(["add", "subtract"]);
    expect(run.asked.length).toBeLessThanOrEqual(40);
    expect(isValid(run)).toBe(true);
    let four = beginEndless(42, 2, 4);
    for (let i = 0; i < 20; i++) four = right(four);
    expect(isValid(four)).toBe(true);
  });

  test("a wrong answer or the clock costs a life; the last one ends it once seen; no stars", () => {
    let run = beginEndless(7, 0, 3);
    for (let i = 0; i < 5; i++) run = right(run);
    run = wrong(run);
    run = next(pick(run, null));
    expect(run.lives).toBe(ENDLESS_LIVES - 2);
    const last = pick(run, run.question!.choices.find((c) => c !== run.question!.answer)!);
    expect(last.lives).toBe(0);
    expect(last.completed).toBe(false);
    expect(isValid(last)).toBe(true);
    run = next(last);
    expect(run.completed).toBe(true);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(5);
  });

  test("a normal run is not read as endless", () => {
    expect(isValid({ ...beginEndless(9, 0, 2), mode: "add" })).toBe(false);
    expect(isValid({ ...begin(9, "add", 0, 2), endless: false })).toBe(false);
  });
});

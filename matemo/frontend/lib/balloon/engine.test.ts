import { describe, expect, test } from "bun:test";
import { ENDLESS_LIVES } from "../board";
import { formatNumber } from "../operations/curriculum";
import { createRandom } from "../random";
import tr from "../../locales/tr";
import { balloonBoard } from "./board";
import { BALLOONS, begin, beginEndless, choose, ENDLESS_LEG, escape, hint, isValid, next, openRealms, question, QUESTIONS, REALMS, score, stars, type BalloonRun } from "./engine";
import { hasOperation, mental } from "./mental";

const wrongChoice = (run: BalloonRun) => question(run).choices.find((c) => c !== question(run).answer)!;

function play(run: BalloonRun, mistakes = 0): BalloonRun {
  let r = run;
  while (!r.completed) {
    if (mistakes > 0) {
      r = choose(r, wrongChoice(r));
      mistakes--;
    }
    r = next(choose(r, question(r).answer));
  }
  return r;
}

describe("balloon engine", () => {
  test("questions are the same for the same seed and have four distinct, non-negative choices", () => {
    for (const realm of REALMS) {
      for (const tier of [0, 1, 2] as const) {
        let r = begin(42, realm.id, tier, "relaxed", 3);
        for (let i = 0; i < QUESTIONS; i++) {
          const q = question(r);
          expect(question({ ...r })).toEqual(q);
          expect(new Set(q.choices).size).toBe(BALLOONS);
          expect(q.choices).toContain(q.answer);
          expect(q.choices.every((c) => c >= 0)).toBe(true);
          r = next(choose(r, q.answer));
        }
      }
    }
  });

  test("divide questions divide evenly; rainbow mixes all four operations", () => {
    const r = begin(7, "star", 2, "relaxed", 3);
    const q = question(r);
    expect(q.operation).toBe("divide");
    expect(q.a % q.b).toBe(0);
    expect(q.a / q.b).toBe(q.answer);
    let rb = begin(7, "rainbow", 0, "relaxed", 3);
    const ops = new Set<string>();
    for (let i = 0; i < 4; i++) {
      ops.add(question(rb).operation);
      rb = next(choose(rb, question(rb).answer));
    }
    expect(ops.size).toBe(4);
  });

  test("a wrong balloon pops, stays gone and breaks the clean answer", () => {
    let r = begin(3, "sun", 0, "relaxed", 3);
    const wrong = wrongChoice(r);
    r = choose(r, wrong);
    expect(r.wrongMask).not.toBe(0);
    expect(choose(r, wrong)).toBe(r);
    r = choose(r, question(r).answer);
    expect(r.resolved).toBe(true);
    expect(r.firstTry).toBe(0);
    expect(choose(r, question(r).answer)).toBe(r);
  });

  test("an escaped wave brings the same question back; only a challenge flight pays for it", () => {
    const relaxed = escape(choose(begin(5, "cloud", 1, "relaxed", 3), 0));
    expect(relaxed.wave).toBe(1);
    expect(relaxed.wrongMask).toBe(0);
    expect(relaxed.escapes).toBe(0);
    const challenge = escape(begin(5, "cloud", 1, "challenge", 3));
    expect(challenge.escapes).toBe(1);
    expect(challenge.tainted).toBe(true);
    expect(question(challenge)).toEqual(question(begin(5, "cloud", 1, "challenge", 3)));
  });

  test("stars and score follow the Kotlin thresholds", () => {
    const perfect = play(begin(11, "wind", 0, "relaxed", 3));
    expect(perfect.completed).toBe(true);
    expect(stars(perfect)).toBe(3);
    expect(score(perfect)).toBe(10 * 110 + 10 * 15 + 180);
    expect(stars(play(begin(11, "wind", 0, "relaxed", 3), 2))).toBe(2);
    expect(stars(play(begin(11, "wind", 0, "relaxed", 3), 5))).toBe(1);
    expect(stars(hint(begin(1, "sun", 0, "relaxed", 3)))).toBe(0);
  });

  test("saved runs are checked before use", () => {
    expect(isValid(begin(9, "sun", 0, "relaxed", 3))).toBe(true);
    expect(isValid(play(begin(9, "sun", 0, "relaxed", 3)))).toBe(true);
    expect(isValid({ ...begin(9, "sun", 0, "relaxed", 3), realm: "moon" })).toBe(false);
    expect(isValid({ ...begin(9, "sun", 0, "relaxed", 3), completed: true })).toBe(false);
    expect(isValid(null)).toBe(false);
  });
});

describe("endless flight", () => {
  const right = (run: BalloonRun) => next(choose(run, question(run).answer));

  test("goes past the last question, the realms in turn, at its own difficulty", () => {
    let run = beginEndless(42, 1, "challenge", 3);
    for (let i = 0; i < 27; i++) run = right(run);
    expect(run.completed).toBe(false);
    expect(run.index).toBe(27);
    expect(run.realm).toBe(REALMS[Math.floor(27 / ENDLESS_LEG) % REALMS.length].id);
    expect(run.tier).toBe(1);
    expect(isValid(run)).toBe(true);
    const q = question(run);
    expect(q.choices).toContain(q.answer);
  });

  test("a wrong balloon costs a life, the last one ends it; no stars, the score is the right balloons", () => {
    let run = beginEndless(7, 0, "relaxed", 3);
    for (let i = 0; i < 6; i++) run = right(run);
    for (let i = 0; i < ENDLESS_LIVES; i++) {
      const q = question(run);
      run = choose(run, q.choices.find((c, k) => c !== q.answer && !(run.wrongMask & (1 << k)))!);
      expect(run.lives).toBe(ENDLESS_LIVES - i - 1);
    }
    expect(run.completed).toBe(true);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(6);
  });

  test("an escaped wave costs no life", () => {
    const run = escape(beginEndless(5, 2, "challenge", 3));
    expect(run.lives).toBe(ENDLESS_LIVES);
    expect(run.completed).toBe(false);
  });

  test("a normal flight has no lives and is not read as endless", () => {
    expect(begin(9, "sun", 0, "relaxed", 3).lives).toBeUndefined();
    expect(isValid({ ...beginEndless(9, 0, "relaxed", 3), realm: "cloud" })).toBe(false);
    expect(isValid({ ...beginEndless(9, 0, "relaxed", 3), completed: true })).toBe(false);
  });
});

describe("balloon questions follow the grade (MEB mental arithmetic)", () => {
  const OPS = ["add", "subtract", "multiply", "divide"] as const;
  const sample = (g: number, op: (typeof OPS)[number], tier: number, n = 400) => {
    const r = createRandom(1000 * g + 10 * tier + op.length);
    return Array.from({ length: n }, () => mental(g, op, tier, r));
  };

  test("a flight keeps its grade; an old flight (no grade) keeps the Kotlin numbers", () => {
    const run = begin(42, "sun", 0, "relaxed", 7);
    expect(run.grade).toBe(7);
    expect(isValid(run)).toBe(true);
    const old: BalloonRun = { ...begin(42, "sun", 2, "relaxed", 3), grade: undefined };
    expect(isValid(old)).toBe(true);
    expect(question(old).way).toBeUndefined();
    expect(question(run).way).toBeDefined();
  });

  test("× and ÷ open in 2nd grade: a 1st grader has three realms, the rainbow mixes + and −", () => {
    expect(openRealms(1).map((r) => r.id)).toEqual(["sun", "cloud", "rainbow"]);
    expect(openRealms(2).length).toBe(5);
    expect(balloonBoard(1).places).toEqual(["sun", "cloud", "rainbow"]);
    expect(isValid(begin(1, "wind", 0, "relaxed", 1))).toBe(false);
    let rb = begin(5, "rainbow", 1, "relaxed", 1);
    for (let i = 0; i < QUESTIONS; i++) {
      expect(["add", "subtract"]).toContain(question(rb).operation);
      rb = next(choose(rb, question(rb).answer));
    }
    // A 1st grader's endless flight goes round their three realms.
    let run = beginEndless(3, 0, "relaxed", 1);
    for (let i = 0; i < 3 * ENDLESS_LEG; i++) run = next(choose(run, question(run).answer));
    expect(run.realm).toBe("sun");
    expect(isValid(run)).toBe(true);
  });

  test("every grade, realm and level: four distinct balloons, the answer among them, no repeat of the last two", () => {
    for (let g = 1; g <= 8; g++)
      for (const realm of openRealms(g))
        for (const tier of [0, 1, 2] as const) {
          let r = begin(g * 31 + tier, realm.id, tier, "relaxed", g);
          const seen: string[] = [];
          for (let i = 0; i < QUESTIONS; i++) {
            const q = question(r);
            expect(new Set(q.choices).size).toBe(BALLOONS);
            expect(q.choices).toContain(q.answer);
            if (g < 7) expect(q.choices.every((c) => c > 0)).toBe(true);
            expect(`balloon.way.${q.way}` in tr).toBe(true);
            const key = `${q.operation}${q.a},${q.b}`;
            expect(seen.slice(-2)).not.toContain(key);
            seen.push(key);
            r = next(choose(r, q.answer));
          }
        }
  });

  test("the grade's numbers: 1st grade within 20 and without carrying, 2nd within 100, 3rd within 1000", () => {
    for (const op of OPS)
      for (const tier of [0, 1, 2])
        for (const [g, max] of [[1, 20], [2, 100], [3, 1000]] as const) {
          if (!hasOperation(g, op)) continue;
          for (const q of sample(g, op, tier)) for (const n of [q.a, q.b, q.answer]) expect(n).toBeLessThanOrEqual(max);
        }
    // 1st grade: eldesiz toplama and onluk bozmayan çıkarma, except the tens facts (7 + 3).
    for (const tier of [0, 1, 2]) {
      for (const q of sample(1, "add", tier)) expect((q.a % 10) + (q.b % 10) <= 9 || q.answer === 10).toBe(true);
      for (const q of sample(1, "subtract", tier)) expect(q.a % 10 >= q.b % 10).toBe(true);
    }
  });

  test("each kind of number waits for its grade: decimals from 6th, negatives from 7th", () => {
    for (let g = 1; g <= 8; g++)
      for (const op of OPS) {
        if (!hasOperation(g, op)) continue;
        for (const tier of [0, 1, 2])
          for (const q of sample(g, op, tier, 200)) {
            const numbers = [q.a, q.b, q.answer];
            if (g < 6) expect(numbers.every(Number.isInteger)).toBe(true);
            if (g < 7) expect(numbers.every((n) => n > 0)).toBe(true);
            if (g === 7 || g === 8) expect(numbers.some((n) => n < 0)).toBe(true);
          }
      }
  });

  test("a mental question, not a written one: short numbers on every balloon", () => {
    for (let g = 1; g <= 8; g++)
      for (const op of OPS) {
        if (!hasOperation(g, op)) continue;
        for (const tier of [0, 1, 2]) for (const q of sample(g, op, tier, 200)) expect(formatNumber(q.answer).length).toBeLessThanOrEqual(7);
      }
  });

  test("levels differ: a grade's Zor shares almost nothing with its Temel; no grade replays the one below", () => {
    const keys = (g: number, op: (typeof OPS)[number], tier: number) => new Set(sample(g, op, tier).map((q) => `${q.a},${q.b}`));
    for (let g = 1; g <= 8; g++)
      for (const op of OPS) {
        if (!hasOperation(g, op)) continue;
        const easy = keys(g, op, 0);
        const hard = [...keys(g, op, 2)];
        expect(hard.filter((k) => easy.has(k)).length / hard.length).toBeLessThan(0.05);
        if (g > 1 && hasOperation(g - 1, op)) {
          const below = new Set([0, 1, 2].flatMap((t) => [...keys(g - 1, op, t)]));
          const here = [...keys(g, op, 0)];
          expect(here.filter((k) => below.has(k)).length / here.length).toBeLessThan(0.1);
        }
      }
  });
});

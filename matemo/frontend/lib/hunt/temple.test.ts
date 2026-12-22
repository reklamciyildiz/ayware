import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import { ENDLESS_LIVES } from "../board";
import { createGradeReview, createReview, noteError, NO_HISTORY, recordReview, REVIEW_KINDS, type ReviewText } from "./review";
import {
  advance,
  answer,
  begin,
  beginEndless,
  canClose,
  close,
  deal,
  gameGrade,
  generate,
  generateFor,
  groupCount,
  isValid,
  placeRow,
  placeTile,
  ritualOf,
  rightMoves,
  rotate,
  RITUALS,
  score,
  showHint,
  stars,
  templeOf,
  tilesOf,
  type Temple,
  type TempleRun,
  type Text,
} from "./temple";

function solveRoom(run: TempleRun): TempleRun {
  const q = templeOf(run);
  let r = run;
  switch (ritualOf(r)) {
    case "mosaic":
      while (r.placed < tilesOf(q)) r = placeRow(r);
      return close(answer(r, q.mosaic.answer));
    case "pillars":
      return close(answer(rotate(r), q.pillars.answer));
    case "gate":
      while (r.dealt < q.gate.total) r = deal(r);
      return close(r);
    default:
      return advance(answer(r, q.mirror.answer));
  }
}

/** Every text of a temple, and that each is in the locale with what it asks for. */
const texts = (q: Temple): Text[] => [q.mosaic.ask, q.mosaic.count, q.mosaic.right, q.pillars.count, q.pillars.right, q.gate.ask, q.gate.hint, q.mirror.ask, q.mirror.hint, q.mirror.right];
function inLocale(x: Text | ReviewText) {
  const text = (tr as Record<string, string>)[x.key];
  expect(text, x.key).toBeDefined();
  for (const [, name] of text.matchAll(/\{(\w+)\}/g)) expect(x.vars?.[name], `${x.key} {${name}}`).toBeDefined();
}
const n = (label: string) => Number(label.replace("−", "-").replace(",", "."));
const wrongOf = (choices: string[], right: number) => (right + 1) % choices.length;

describe("Antik Tapınak", () => {
  test("every level: the factors and choices of Kotlin's TempleEngine", () => {
    for (const d of [0, 1, 2] as const) {
      const [lo, hi] = [[2, 4], [2, 6], [3, 9]][d];
      for (let seed = 1; seed <= 80; seed++) {
        const q = generate(seed * 104729, d);
        for (const f of [q.mosaic.rows, q.mosaic.columns, q.gate.groups, q.gate.each, q.mirror.dots!.rows, q.mirror.dots!.columns]) {
          expect(f).toBeGreaterThanOrEqual(lo);
          expect(f).toBeLessThanOrEqual(hi);
        }
        expect(q.pillars.rows).not.toBe(q.pillars.columns);
        expect(q.pillars.alt).toEqual([{ rows: q.pillars.columns, columns: q.pillars.rows }]);
        expect(n(q.mosaic.choices[q.mosaic.answer])).toBe(tilesOf(q));
        expect(n(q.pillars.choices[q.pillars.answer])).toBe(q.pillars.rows * q.pillars.columns);
        expect(new Set(q.pillars.choices).size).toBe(3);
        const [total, divisor] = q.mirror.eq.split(/ ÷ | = /).map(Number);
        expect(n(q.mirror.choices[q.mirror.answer]) * divisor).toBe(total);
        expect(total).toBe(q.mirror.dots!.rows * q.mirror.dots!.columns);
        texts(q).forEach(inLocale);
      }
    }
  });

  test("a round is one room: it starts there and is over when the room is", () => {
    RITUALS.forEach((ritual, part) => {
      const r = begin(1234, 1, part);
      expect(ritualOf(r)).toBe(ritual);
      expect(isValid(r)).toBe(true);
      const done = solveRoom(r);
      expect(done.completed).toBe(true);
      expect(ritualOf(done)).toBeNull();
      expect(stars(done)).toBe(3);
      expect(score(done)).toBe(100);
      expect(done.attempts).toEqual(RITUALS.map((_, i) => (i === part ? 1 : 0)));
      expect(isValid(done)).toBe(true);
    });
  });

  test("a saved round is checked: its room, or over; an old whole-temple round is let go", () => {
    const r = begin(5, 0, 2);
    expect(isValid({ ...r, stage: 1 })).toBe(false);
    expect(isValid({ ...r, part: undefined })).toBe(false);
    expect(isValid({ ...r, part: 4 })).toBe(false);
    expect(isValid({ ...beginEndless(5, 0), part: 0 })).toBe(false);
  });

  test("mosaic tile by tile, a wrong total counted, the room closes only when right", () => {
    const q = generate(8, 0);
    let r = placeTile(begin(8, 0, 0), 3);
    expect(r.placed).toBe(0);
    r = placeTile(r, 0);
    expect(r.placed).toBe(1);
    expect(answer(r, q.mosaic.answer)).toBe(r);
    while (r.placed < tilesOf(q)) r = placeRow(r);
    expect(answer(r, 7)).toBe(r);
    const wrong = wrongOf(q.mosaic.choices, q.mosaic.answer);
    r = answer(r, wrong);
    expect(r.errors[0]).toBe(1);
    expect(canClose(r)).toBe(false);
    // One wrong total: still three stars; two: two; three: one.
    const wrongs = (k: number) => close(answer(Array.from({ length: k }).reduce<TempleRun>((x) => answer(x, wrong), r), q.mosaic.answer));
    expect(close(answer(r, q.mosaic.answer)).completed).toBe(true);
    expect([0, 1, 2].map((n) => stars(wrongs(n)))).toEqual([3, 2, 1]);
  });

  test("gate deals a stone to every group a round; hints only in the last two rooms", () => {
    let r = begin(21, 2, 2);
    expect(showHint(begin(21, 2, 0))).toEqual(begin(21, 2, 0));
    const { gate } = generate(21, 2);
    r = deal(r);
    expect([0, 1].map((g) => groupCount(r.dealt, gate.groups, g))).toEqual([1, 1]);
    r = deal(deal(r), true);
    expect(r.dealt).toBe(gate.groups);
    r = showHint(r);
    expect(r.hints[2]).toBe(1);
    r = solveRoom(r);
    expect(r.completed).toBe(true);
    expect(stars(r)).toBe(3);
  });
});

describe("Antik Tapınak by grade (v2)", () => {
  test("every grade and level, many seeds: the rooms keep their rules and fit a phone", () => {
    for (let g = 1; g <= 8; g++)
      for (const d of [0, 1, 2] as const)
        for (let seed = 1; seed <= 120; seed++) {
          const q = generateFor(seed * 7919 + 5, d, g);
          texts(q).forEach(inLocale);
          for (const b of [q.mosaic, q.pillars, ...q.pillars.alt]) expect(Math.max(b.rows, b.columns)).toBeLessThanOrEqual(12);
          expect(q.gate.groups).toBeLessThanOrEqual(12);
          expect(q.gate.total).toBeLessThanOrEqual(144);
          // A split keeps the stones: its parts together are the whole.
          if (q.pillars.mode === "split") expect(q.pillars.alt.reduce((s, b) => s + b.rows * b.columns, 0)).toBe(q.pillars.rows * q.pillars.columns);
          if (q.pillars.mode !== "split") expect(q.pillars.alt.every((b) => b.rows * b.columns === q.pillars.rows * q.pillars.columns)).toBe(true);
          // No negative number before grade 7 (a subtraction's sign is no negative number).
          if (g < 7) expect([...q.mosaic.choices, ...q.pillars.choices, ...q.mirror.choices].some((x) => x.startsWith("−")), `g${g} d${d}`).toBe(false);
          if (g < 7) expect(/(^|[(=×÷] ?)−/.test(q.mirror.eq), q.mirror.eq).toBe(false);
          for (const c of [q.mosaic.choices, q.pillars.choices, q.mirror.choices]) expect(new Set(c).size).toBe(c.length);
        }
  }, 60_000);

  test("what each grade asks, checked on the numbers", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const at = (g: number, d: 0 | 1 | 2) => generateFor(seed * 13 + 2, d, g);
      // Grade 1: the mosaic is added row by row; the mirror undoes an addition.
      const g1 = at(1, 1);
      expect(g1.mosaic.right.key).toBe("temple.m.add.right");
      expect(g1.mirror.eq).toContain("−");
      // Grade 2: a product turned round; the mirror divides.
      const g2 = at(2, 0);
      expect(n(g2.pillars.choices[g2.pillars.answer])).toBe(g2.pillars.rows * g2.pillars.columns);
      expect(g2.mirror.eq).toContain("÷");
      // Grade 5: the area in unit squares, the box of an equality.
      const g5 = at(5, 2);
      expect(n(g5.mosaic.choices[g5.mosaic.answer])).toBe(tilesOf(g5));
      const [a, , t] = g5.mirror.eq.split(" ").filter((x) => /^\d+$/.test(x)).map(Number).concat([0]);
      expect(a * n(g5.mirror.choices[g5.mirror.answer])).toBe(Number(g5.mirror.eq.split("= ")[1]));
      expect(t).toBe(0);
      // Grade 6: the factors' list is every divisor.
      const g6 = at(6, 1);
      const total = g6.pillars.rows * g6.pillars.columns;
      const divisors = Array.from({ length: total }, (_, i) => i + 1).filter((k) => total % k === 0);
      expect(g6.pillars.choices[g6.pillars.answer]).toBe(divisors.join(", "));
      // Grade 7: the sign rule.
      const g7 = at(7, 2);
      expect(n(g7.pillars.choices[g7.pillars.answer])).toBe(g7.pillars.rows * g7.pillars.columns);
      expect(g7.gate.eq).toContain("−");
      // Grade 8: a square, its root at the gate; a missing exponent is a raised box.
      const g8 = at(8, 1);
      expect(g8.gate.groups).toBe(g8.gate.each);
      expect(g8.mirror.eq).toContain("^□");
    }
  });

  test("a grade's room is played to the end, saved and checked", () => {
    for (let g = 1; g <= 8; g++)
      RITUALS.forEach((_, part) => {
        const r = begin(99, 2, part, g);
        expect([r.v, r.grade]).toEqual([2, g]);
        expect(isValid(r)).toBe(true);
        const done = solveRoom(r);
        expect(done.completed).toBe(true);
        expect(stars(done)).toBe(3);
        expect(isValid(done)).toBe(true);
      });
    expect(gameGrade(11)).toBe(8);
    expect(isValid({ ...begin(1, 0, 0, 4), grade: 0 })).toBe(false);
    // A Kotlin run caught with an answer picked (by value) is let go; one by place in v2 is kept.
    expect(isValid({ ...begin(1, 0, 0), picked: 12 })).toBe(false);
    expect(isValid({ ...begin(1, 0, 0, 4), picked: 1 })).toBe(true);
    let run = beginEndless(42, 1, 8);
    for (let i = 0; i < 8; i++) run = solveRoom(run);
    expect([run.lap, run.completed, isValid(run)]).toEqual([2, false, true]);
  });
});

describe("Pekiştirme", () => {
  test("three questions, four positive choices, every text in the locale; the weak factor comes back", () => {
    for (const kind of REVIEW_KINDS) {
      for (const d of [0, 1, 2] as const) {
        for (let seed = 1; seed <= 40; seed++) {
          const qs = createReview(kind, d, seed * 31);
          expect(qs.length).toBe(3);
          for (const q of qs) {
            expect(new Set(q.options).size).toBe(4);
            expect(q.answer).toBeGreaterThanOrEqual(0);
            expect(q.options.every((o) => Number(o) > 0)).toBe(true);
            for (const x of [q.prompt, q.hint, q.explanation]) expect(x.key in tr).toBe(true);
          }
        }
      }
    }
    expect(createReview("forest", 2, 5, 7)[2].prompt.vars?.g).toBe(7);
    expect(createReview("beach", 0, 5, 9)[2].prompt.vars?.g).toBe(4);
    const h = noteError(NO_HISTORY, 6);
    expect(h.weak).toBe(6);
    expect(recordReview(h, 1, 0)).toEqual({ weak: 6, reviews: 1 });
    expect(recordReview(h, 0, 0)).toEqual({ weak: null, reviews: 1 });
  });

  test("a grade's review: three questions from the region's puzzles, every text in the locale", () => {
    for (const kind of REVIEW_KINDS)
      for (let g = 1; g <= 8; g++)
        for (const d of [0, 1, 2] as const)
          for (let seed = 1; seed <= 15; seed++) {
            const qs = createGradeReview(kind, g, d, seed * 97);
            expect(qs.length).toBe(3);
            for (const q of qs) {
              expect(new Set(q.options).size).toBe(q.options.length);
              expect(q.options.length).toBeGreaterThanOrEqual(2);
              expect(q.answer >= 0 && q.answer < q.options.length).toBe(true);
              for (const x of [q.prompt, q.hint, q.explanation]) inLocale(x);
              if (q.drawn) expect(Math.max(q.groups, q.perGroup)).toBeLessThanOrEqual(12);
            }
          }
    // Another seed, other numbers.
    expect(createGradeReview("temple", 5, 1, 1)).not.toEqual(createGradeReview("temple", 5, 1, 2));
  }, 60_000);
});

describe("Antik Tapınak endless round", () => {
  test("after the mirror the temple starts again with new numbers; right moves add up", () => {
    let run = beginEndless(42, 2);
    const first = templeOf(run);
    for (let i = 0; i < 12; i++) run = solveRoom(run);
    expect(run.completed).toBe(false);
    expect(run.lap).toBe(3);
    expect(run.stage).toBe(0);
    expect(templeOf(run)).not.toEqual(first);
    expect(isValid(run)).toBe(true);
    expect(rightMoves(run)).toBe(12);
    expect(score(run)).toBe(12);
  });

  test("a wrong answer costs a life, the last one ends it; no stars", () => {
    let run = beginEndless(7, 0);
    const q = templeOf(run);
    while (run.placed < tilesOf(q)) run = placeRow(run);
    const wrong = q.mosaic.choices.map((_, i) => i).filter((i) => i !== q.mosaic.answer);
    for (let i = 0; i < ENDLESS_LIVES; i++) {
      run = answer(run, wrong[i % wrong.length]);
      expect(run.lives).toBe(ENDLESS_LIVES - i - 1);
    }
    expect(run.completed).toBe(true);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
  });

  test("a normal round is not read as endless", () => {
    expect(isValid({ ...begin(5, 0, 0), endless: false })).toBe(false);
  });
});

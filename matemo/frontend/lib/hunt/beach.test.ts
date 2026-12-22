import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import { ENDLESS_LIVES } from "../board";
import {
  addShell,
  advance,
  advice,
  answerSeal,
  beachOf,
  begin,
  beginEndless,
  canFillGroup,
  checkBoard,
  cleanStages,
  countShells,
  fillGroup,
  gameGrade,
  generate,
  generateFor,
  isValid,
  removeShell,
  rightMoves,
  score,
  showHint,
  slips,
  STAGE_STEPS,
  STAGES,
  stageOf,
  stars,
  stepBack,
  stepOn,
  toggleStone,
  tryCode,
  type Beach,
  type BeachRun,
  type Text,
} from "./beach";
import { primeForm } from "./beach-content";

/** The stage solved without a slip. */
function solveStage(run: BeachRun): BeachRun {
  const b = beachOf(run);
  let r = run;
  switch (stageOf(r)) {
    case "shells":
      for (let i = 0; i < b.shells.groups * b.shells.size; i++) r = addShell(r);
      return countShells(r, b.shells.answer);
    case "board":
      for (const n of b.board.targets) r = toggleStone(r, n);
      return checkBoard(r);
    case "vault":
      return tryCode(r, b.vault.answer);
    case "route":
      for (const v of b.route.targets) r = stepOn(r, b.route.nodes.find((n) => n.label === v)!.id);
      return r;
    default:
      return answerSeal(r, b.seal[r.step].answer);
  }
}

/** On to the end of the round's one stage (the seal's three questions), or for an endless run of the current one. */
function play(run: BeachRun): BeachRun {
  let r = run;
  const stage = r.stage;
  while (!r.completed && r.stage === stage) r = advance(solveStage(r));
  return r;
}

/** Every text of a cove, and that each is in the locale with what it asks for. */
function texts(b: Beach): Text[] {
  return [
    b.shells.count,
    b.shells.right,
    b.shells.hint,
    b.board.ask,
    b.board.hint,
    b.vault.hint,
    b.route.hint,
    ...b.seal.flatMap((q) => [q.prompt, q.hint, q.explanation]),
  ];
}
function inLocale(x: Text) {
  const text = (tr as Record<string, string>)[x.key];
  expect(text, x.key).toBeDefined();
  for (const [, name] of text.matchAll(/\{(\w+)\}/g)) expect(x.vars?.[name], `${x.key} {${name}}`).toBeDefined();
}

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8];
/** A value as a number: 1 1/2, −3/4, 0,25, %70, 1.250. */
function value(label: string): number {
  const s = label.replace(/−/g, "-").replace(/\./g, "").replace(",", ".");
  if (s.startsWith("%")) return Number(s.slice(1)) / 100;
  const m = /^(-?)(?:(\d+) )?(\d+)\/(\d+)$/.exec(s);
  if (m) return (m[1] ? -1 : 1) * ((m[2] ? Number(m[2]) : 0) + Number(m[3]) / Number(m[4]));
  return Number(s);
}

describe("Kumsal Koyu", () => {
  test("every level: the rules of Kotlin's generators, every text in the locale", () => {
    for (const d of [0, 1, 2] as const) {
      for (let seed = 1; seed <= 60; seed++) {
        const b = generate(seed * 7919, d);
        expect(b.shells.size).toBe(3);
        expect(b.shells.groups).toBeGreaterThanOrEqual(d === 2 ? 4 : 2);
        expect(b.shells.groups).toBeLessThanOrEqual(d === 0 ? 2 : d === 1 ? 4 : 6);
        expect(Number(b.shells.choices[b.shells.answer])).toBe(b.shells.groups * 3);
        const stones = b.board.stones.map(Number);
        expect(b.board.targets.every((i) => stones[i] % 3 === 0)).toBe(true);
        expect(stones.filter((_, i) => !b.board.targets.includes(i)).every((n) => n % 3 !== 0)).toBe(true);
        const seq = b.vault.sequence.map(Number);
        expect(seq.map((n, i) => n - seq[0] - 3 * i)).toEqual([0, 0, 0]);
        expect(Number(b.vault.options[b.vault.answer])).toBe(seq[2] + 3);
        expect(b.route.nodes.filter((n) => n.step >= 0).map((n) => n.label)).toEqual(b.route.targets);
        expect(b.seal.length).toBe(3);
        texts(b).forEach(inLocale);
      }
    }
  });

  test("a round is one stage: it starts there and is over when the stage is", () => {
    STAGES.forEach((stage, part) => {
      const r = begin(42, 1, part);
      expect(stageOf(r)).toBe(stage);
      expect(isValid(r)).toBe(true);
      const done = play(r);
      expect(done.completed).toBe(true);
      expect(stageOf(done)).toBeNull();
      expect(cleanStages(done)).toBe(5);
      expect(stars(done)).toBe(3);
      expect(score(done)).toBe(100);
      expect(advice(done)).toBe("beach.advice.newPattern");
      expect(isValid(done)).toBe(true);
    });
    expect(STAGE_STEPS).toEqual([1, 1, 1, 4, 3]);
  });

  test("shells: grouped one by one, taken back, counted once all groups are made", () => {
    let r = begin(9, 2, 0);
    const { shells } = generate(9, 2);
    expect(countShells(r, shells.answer)).toBe(r);
    r = addShell(addShell(addShell(r)));
    expect([r.groups, r.partial]).toEqual([1, 0]);
    r = removeShell(r);
    expect([r.groups, r.partial]).toEqual([0, 2]);
    for (let i = 0; i < shells.groups * 3 + 5; i++) r = addShell(r);
    expect(r.groups).toBe(shells.groups);
    r = countShells(r, (shells.answer + 1) % shells.choices.length);
    expect(r.errors[0]).toBe(1);
    r = showHint(r);
    expect(r.hints[0]).toBe(1);
    r = countShells(r, shells.answer);
    expect(r.solved).toBe(true);
    // A wrong count and a hint: two slips, two stars.
    expect(slips(advance(r))).toBe(2);
    expect(stars(advance(r))).toBe(2);
  });

  test("shells: once one group is made shell by shell, the equal others are laid whole", () => {
    let r = begin(9, 1, 0, 3);
    const { shells } = beachOf(r);
    expect(canFillGroup(r)).toBe(false);
    expect(fillGroup(r)).toBe(r);
    for (let i = 0; i < shells.size; i++) r = addShell(r);
    expect(r.groups).toBe(1);
    while (canFillGroup(r)) r = fillGroup(r);
    expect([r.groups, r.partial]).toEqual([shells.groups, 0]);
    expect(countShells(r, shells.answer).solved).toBe(true);
  });

  test("board: five stones at most, the wrong ones marked and counted with their hint", () => {
    let r = begin(5, 1, 1);
    const { board } = generate(5, 1);
    const wrong = board.stones.findIndex((_, i) => !board.targets.includes(i));
    for (const n of [...board.targets.slice(0, 4), wrong]) r = toggleStone(r, n);
    expect(toggleStone(r, board.targets[4])).toBe(r);
    expect(toggleStone(r, 16)).toBe(r);
    r = checkBoard(r);
    expect(r.marked).toEqual([wrong]);
    expect([r.attempts[1], r.errors[1], r.hints[1]]).toEqual([1, 1, 1]);
    r = toggleStone(toggleStone(r, wrong), board.targets[4]);
    expect(r.marked).toEqual([]);
    r = checkBoard(r);
    expect(r.solved).toBe(true);
    // The wrong check opened its hint itself: one slip, still three stars.
    expect(slips(play(r))).toBe(1);
    expect(stars(play(r))).toBe(3);
    expect(advice(play(r))).toBe("beach.advice.board");
  });

  test("vault: one wrong code still three stars, two two, three one", () => {
    const { vault } = generate(13, 0);
    const wrong = vault.options.map((_, i) => i).filter((i) => i !== vault.answer);
    const after = (n: number) => advance(tryCode(wrong.slice(0, n).reduce((r, o) => tryCode(r, o), begin(13, 0, 2)), vault.answer));
    expect([1, 2, 3].map((n) => stars(after(n)))).toEqual([3, 2, 1]);
  });

  test("route: in order, a step taken back, a wrong stone counted", () => {
    let r = begin(11, 0, 3);
    expect(stageOf(r)).toBe("route");
    const { route } = generate(11, 0);
    const node = (v: string) => route.nodes.find((n) => n.label === v)!.id;
    r = stepOn(r, node(route.targets[1]));
    expect([r.step, r.errors[3]]).toEqual([0, 1]);
    r = stepOn(r, node(route.targets[0]));
    expect(r.step).toBe(1);
    r = stepBack(r);
    expect(r.step).toBe(0);
    for (const v of route.targets) r = stepOn(r, node(v));
    expect(r.solved).toBe(true);
    expect(stars(play(r))).toBe(3);
  });

  test("seal: three questions in a row, then the round ends", () => {
    let r = begin(3, 2, 4);
    expect(stageOf(r)).toBe("seal");
    for (let q = 0; q < 3; q++) {
      expect(r.step).toBe(q);
      r = advance(solveStage(r));
    }
    expect(r.completed).toBe(true);
    expect(isValid({ ...begin(3, 2, 0), stage: 7 })).toBe(false);
  });

  test("a saved round is checked: its stage, or over; an old whole-cove round is let go", () => {
    const r = begin(5, 0, 2);
    expect(isValid({ ...r, stage: 1 })).toBe(false);
    expect(isValid({ ...r, part: undefined })).toBe(false);
    expect(isValid({ ...r, part: 5 })).toBe(false);
    expect(isValid({ ...beginEndless(5, 0), part: 0 })).toBe(false);
  });
});

describe("Kumsal Koyu by grade (v2)", () => {
  test("every grade and level, many seeds: the cove keeps its own rules", () => {
    for (const g of GRADES)
      for (const d of [0, 1, 2] as const)
        for (let seed = 1; seed <= 80; seed++) {
          const b = generateFor(seed * 104729 + 17, d, g);
          texts(b).forEach(inLocale);
          // No negative number before grade 7 (integers are 7.1), none on a first grader's board above 100.
          const all = [...b.board.stones, ...b.vault.sequence, ...b.vault.options, ...b.route.nodes.map((n) => n.label), ...b.shells.choices];
          if (g < 7) expect(all.filter((x) => x.startsWith("−")), `g${g} d${d}`).toEqual([]);
          if (g <= 2) expect(all.every((x) => /^\d+$/.test(x) && Number(x) <= 100), `g${g} d${d}: ${all}`).toBe(true);
          // Shells fit the page: at most twelve to a group and twelve groups.
          expect(b.shells.size).toBeLessThanOrEqual(12);
          expect(b.shells.groups).toBeLessThanOrEqual(12);
          // The seal's choices are four different ones; the right one is not repeated.
          for (const q of b.seal) expect(new Set(q.choices).size).toBe(4);
        }
  }, 60_000);

  test("what each grade asks: the 2024 programme's ideas, checked on the numbers", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const at = (g: number, d: 0 | 1 | 2) => generateFor(seed * 7 + 1, d, g);
      // Grade 1: equal groups added, no multiplication sign; counting in twos, fives and tens.
      const g1 = at(1, 0);
      expect(g1.shells.right.key).toBe("beach.sh.add.right");
      expect(String(g1.shells.right.vars?.e)).not.toContain("×");
      expect(g1.board.targets.every((i) => Number(g1.board.stones[i]) % 2 === 0)).toBe(true);
      // Grade 2: the shells multiplied, the count right.
      const g2 = at(2, 1);
      expect(Number(g2.shells.choices[g2.shells.answer])).toBe(g2.shells.size * g2.shells.groups);
      // Grade 3, Zor: the multiples of 8 or 9.
      const g3 = at(3, 2);
      const k = Number(g3.board.ask.vars?.k);
      expect(g3.board.targets.every((i) => Number(g3.board.stones[i]) % k === 0)).toBe(true);
      expect(g3.board.stones.filter((_, i) => !g3.board.targets.includes(i)).every((x) => Number(x) % k !== 0)).toBe(true);
      // Grade 4: equivalent fractions are equal, the others not.
      for (const d of [1, 2] as const) {
        const g4 = at(4, d);
        const x = value(String(g4.board.ask.vars?.x));
        g4.board.stones.forEach((s, i) => expect(Math.abs(value(s) - x) < 1e-9).toBe(g4.board.targets.includes(i)));
      }
      // Grade 5: over a half (one half itself is not), over one.
      const g5 = at(5, 0);
      g5.board.stones.forEach((s, i) => expect(value(s) > 0.5 + 1e-9).toBe(g5.board.targets.includes(i)));
      const g5b = at(5, 2);
      g5b.board.stones.forEach((s, i) => expect(value(s) > 0.5 + 1e-9).toBe(g5b.board.targets.includes(i)));
      // Grade 6: the prime factors multiply back, and are prime.
      const g6 = at(6, seed % 3 as 0 | 1 | 2);
      const n = g6.shells.size * g6.shells.groups;
      expect(g6.shells.choices[g6.shells.answer]).toBe(primeForm(n));
      // Grade 7: between −1 and 0.
      const g7 = at(7, 1);
      g7.board.stones.forEach((s, i) => expect(value(s) > -1 && value(s) < 0).toBe(g7.board.targets.includes(i)));
      // Grade 8: perfect squares.
      const g8 = at(8, 0);
      g8.board.stones.forEach((s, i) => expect(Number.isInteger(Math.sqrt(value(s)))).toBe(g8.board.targets.includes(i)));
    }
  }, 60_000);

  test("the vault and the route follow their rule: + or × the same each step", () => {
    for (const g of [1, 2, 3, 4, 6]) {
      for (const d of [0, 1, 2] as const) {
        for (let seed = 1; seed <= 30; seed++) {
          const b = generateFor(seed * 31 + 3, d, g);
          const v = [...b.vault.sequence, b.vault.options[b.vault.answer]].map(value);
          const r = b.route.targets.map(value);
          for (const xs of [v, r]) {
            const diffs = xs.slice(1).map((x, i) => Math.round((x - xs[i]) * 1e6));
            const ratios = xs.slice(1).map((x, i) => Math.round((x / xs[i]) * 1e6));
            const squares = xs.map((x) => Math.sqrt(x)).every((x, i, a) => i === 0 || Math.abs(x - a[i - 1] - 1) < 1e-9);
            expect(new Set(diffs).size === 1 || new Set(ratios).size === 1 || squares, `g${g} d${d}: ${xs}`).toBe(true);
          }
        }
      }
    }
  });

  test("a grade's round is played to the end, saved and checked; its advice speaks of rules", () => {
    for (const g of GRADES)
      STAGES.forEach((_, part) => {
        const r = begin(77, 2, part, g);
        expect([r.v, r.grade]).toEqual([2, g]);
        expect(isValid(r)).toBe(true);
        const done = play(r);
        expect(done.completed).toBe(true);
        expect(stars(done)).toBe(3);
        expect(advice(done)).toBe("beach.g.advice.newPattern");
        expect(isValid(done)).toBe(true);
      });
    expect(advice({ ...begin(1, 0, 0, 4), errors: [0, 1, 0, 0, 0] })).toBe("beach.g.advice.board");
  });

  test("the grade comes from the profile, kept within 1-8; a run's grade is checked", () => {
    expect([gameGrade(null), gameGrade(undefined), gameGrade(0), gameGrade(12), gameGrade(5)]).toEqual([1, 1, 1, 8, 5]);
    expect(begin(1, 0, 0, null).grade).toBe(1);
    expect(begin(1, 0, 0).v).toBeUndefined();
    const r = begin(3, 1, 0, 6);
    expect(isValid({ ...r, grade: 9 })).toBe(false);
    expect(isValid({ ...r, v: undefined })).toBe(false);
    expect(isValid({ ...r, grade: undefined })).toBe(false);
    // The same seed is another cove at another grade, the same one again at the same grade.
    expect(beachOf(begin(3, 1, 0, 6))).toEqual(beachOf(r));
    expect(beachOf(begin(3, 1, 0, 7))).not.toEqual(beachOf(r));
  });

  test("a Kotlin run saved with stones chosen (by value) is let go; one without is kept", () => {
    const r = begin(5, 0, 1);
    expect(isValid(r)).toBe(true);
    expect(isValid({ ...r, picked: [3] })).toBe(false);
    expect(isValid({ ...begin(5, 0, 1, 3), picked: [3] })).toBe(true);
    expect(isValid({ ...begin(5, 0, 1, 3), picked: [16] })).toBe(false);
  });
});

describe("Kumsal Koyu endless round", () => {
  test("after the seal the cove starts again with new puzzles; right moves add up", () => {
    for (const grade of [undefined, 5]) {
      let run = beginEndless(42, 1, grade);
      const first = beachOf(run);
      for (let lap = 0; lap < 3; lap++) for (let stage = 0; stage < 7; stage++) run = advance(solveStage(run));
      expect(run.completed).toBe(false);
      expect(run.lap).toBe(3);
      expect(run.stage).toBe(0);
      expect(run.groups).toBe(0);
      expect(beachOf(run)).not.toEqual(first);
      expect(isValid(run)).toBe(true);
      expect(rightMoves(run)).toBe(score(run));
      expect(score(run)).toBeGreaterThan(0);
    }
  });

  test("a wrong move costs a life, the last one ends it; no stars", () => {
    let run = beginEndless(7, 0);
    const b = beachOf(run);
    for (let i = 0; i < b.shells.groups * 3; i++) run = addShell(run);
    const wrong = (b.shells.answer + 1) % b.shells.choices.length;
    for (let i = 0; i < ENDLESS_LIVES; i++) {
      expect(run.completed).toBe(false);
      run = countShells(run, wrong);
      expect(run.lives).toBe(ENDLESS_LIVES - i - 1);
    }
    expect(run.completed).toBe(true);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(countShells(run, b.shells.answer)).toBe(run);
  });

  test("a normal round ends with its stage, never on wrong moves", () => {
    expect(play(begin(5, 2, 4)).completed).toBe(true);
    expect(isValid({ ...begin(5, 0, 0), endless: false })).toBe(false);
    const b = beachOf(begin(7, 0, 0));
    let run = begin(7, 0, 0);
    for (let i = 0; i < b.shells.groups * 3; i++) run = addShell(run);
    for (let i = 0; i < 5; i++) run = countShells(run, (b.shells.answer + 1) % b.shells.choices.length);
    expect(run.completed).toBe(false);
  });
});

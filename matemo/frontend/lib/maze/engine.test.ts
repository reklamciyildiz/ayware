import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import { ENDLESS_LIVES } from "../board";
import { t, type MessageKey } from "../i18n";
import { createRandom } from "../random";
import { FAMILIES, maker } from "./content";
import {
  answer,
  begin,
  beginEndless,
  gameGrade,
  gateCount,
  gatesOpened,
  generate,
  guidance,
  hint,
  isValid,
  leave,
  mazeOf,
  neighbour,
  REGIONS,
  score,
  stars,
  step,
  type Gate,
  type MazeRun,
  type Text,
} from "./engine";

/** Walks to the exit by the guide, answering every gate (with `slips` wrong answers first). */
function walk(run: MazeRun, slips = 0) {
  const maze = mazeOf(run);
  let r = run;
  for (let moves = 0; !r.completed && moves < 500; moves++) {
    if (r.pending >= 0) {
      const gate = maze.gates[r.pending];
      if (slips > 0) {
        r = answer(r, maze, gate.choices.find((c) => c !== gate.answer)!);
        slips--;
      }
      r = answer(r, maze, gate.answer);
      continue;
    }
    r = step(r, maze, guidance(r, maze)!);
  }
  return r;
}

describe("math maze engine (saved runs: the old questions)", () => {
  test("every region and level: a connected maze, gates on the one way through, proper questions", () => {
    for (let region = 0; region < REGIONS.length; region++) {
      for (const d of [0, 1, 2] as const) {
        for (let seed = 1; seed <= 25; seed++) {
          const maze = generate(seed * 6151, region, d);
          expect(maze.gates.length).toBe(gateCount(region));
          expect(maze.route[0]).toBe(maze.entrance);
          expect(maze.route[maze.route.length - 1]).toBe(maze.exit);
          maze.route.slice(1).forEach((cell, i) => {
            expect(maze.walkable.has(cell)).toBe(true);
            expect(["up", "down", "left", "right"].some((dir) => neighbour(maze.route[i], dir as "up") === cell)).toBe(true);
          });
          // Gates in route order, all different, never the entrance or the exit.
          const at = maze.gates.map((g) => maze.route.indexOf(g.cell));
          expect(at.every((x, i) => x > 0 && x < maze.route.length - 1 && (i === 0 || x > at[i - 1]))).toBe(true);
          for (const g of maze.gates) {
            expect(g.choices.length).toBe(4);
            expect(new Set(g.choices).size).toBe(4);
            expect(g.choices).toContain(g.answer);
            expect(g.choices.every((c) => /^\d+$/.test(c))).toBe(true);
            for (const x of [g.prompt, g.hint, g.explanation]) expect(`maze.${x.key}` in tr).toBe(true);
          }
        }
      }
    }
  });

  test("a locked gate stops the walk until it is answered; closing it steps back", () => {
    const run = begin(42, 3, 1);
    const maze = mazeOf(run);
    let r = run;
    while (r.pending < 0) r = step(r, maze, guidance(r, maze)!);
    const stopped = r.cell;
    expect(step(r, maze, "up")).toBe(r);
    expect(isValid(r)).toBe(true);
    r = leave(r);
    expect(r.pending).toBe(-1);
    expect(r.cell).toBe(stopped);
  });

  test("the guide reaches the exit; stars and score as in the Kotlin app", () => {
    const perfect = walk(begin(9, 7, 2));
    expect(perfect.completed).toBe(true);
    expect(stars(perfect)).toBe(3);
    expect(score(perfect)).toBe(6 * 125 + 300);
    expect(isValid(perfect)).toBe(true);
    expect(stars(walk(begin(9, 7, 2), 2))).toBe(2);
    expect(stars(walk(begin(9, 7, 2), 3))).toBe(1);
    let r = begin(3, 0, 0);
    const maze = mazeOf(r);
    while (r.pending < 0) r = step(r, maze, guidance(r, maze)!);
    expect(hint(r).hints).toBe(1);
  });
});

describe("endless walk", () => {
  /** Walks one maze of an endless run to its exit, answering every gate right. */
  function throughOne(run: MazeRun) {
    const before = run.mazes;
    let r = run;
    for (let moves = 0; r.mazes === before && moves < 500; moves++) {
      const maze = mazeOf(r);
      r = r.pending >= 0 ? answer(r, maze, maze.gates[r.pending].answer) : step(r, maze, guidance(r, maze)!);
    }
    return r;
  }

  test("an exit carves a new maze in the next region, at the entrance; the gates add up", () => {
    let run = beginEndless(42, 1);
    let gates = 0;
    for (let i = 0; i < REGIONS.length + 2; i++) {
      gates += mazeOf(run).gates.length;
      const first = mazeOf(run);
      run = throughOne(run);
      expect(run.completed).toBe(false);
      expect(run.mazes).toBe(i + 1);
      expect(run.region).toBe((i + 1) % REGIONS.length);
      expect(run.cell).toBe(first.entrance);
      expect(run.opened).toBe(0);
      expect(isValid(run)).toBe(true);
    }
    expect(gatesOpened(run)).toBe(gates);
    expect(score(run)).toBe(gates);
    expect(run.difficulty).toBe(1);
  });

  test("a wrong answer costs a life, the last one ends the walk; no stars", () => {
    let run = throughOne(beginEndless(7, 0));
    let maze = mazeOf(run);
    for (let moves = 0; run.pending < 0 && moves < 500; moves++) run = step(run, maze, guidance(run, maze)!);
    maze = mazeOf(run);
    const gate = maze.gates[run.pending];
    for (let i = 0; i < ENDLESS_LIVES; i++) {
      run = answer(run, maze, gate.choices.find((c) => c !== gate.answer)!);
      expect(run.lives).toBe(ENDLESS_LIVES - i - 1);
    }
    expect(run.completed).toBe(true);
    expect(run.pending).toBe(-1);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(3);
  });

  test("a normal run still ends at its exit and is not read as endless", () => {
    expect(walk(begin(5, 2, 0)).completed).toBe(true);
    expect(isValid({ ...beginEndless(9, 0), region: 3 })).toBe(false);
    expect(isValid({ ...begin(9, 0, 0), lives: 3, endless: false })).toBe(false);
  });
});

/** The store's say (lib/maze/store.ts), here without the browser: values may be texts too. */
function say(text: Text): string {
  const key = text.key.startsWith("maze.") ? text.key : `maze.${text.key}`;
  expect(key in tr).toBe(true);
  const vars = text.vars && Object.fromEntries(Object.entries(text.vars).map(([k, v]) => [k, typeof v === "object" ? say(v) : v]));
  return t(key as MessageKey, vars);
}
const idOf = (gate: Gate) => gate.prompt.key.replace("maze.p.", "");
/** A gate's answer as a number ("1.250" → 1250, "2,5" → 2.5, "−3" → −3), or NaN for fractions and powers. */
const value = (s: string) => (/^[−-]?[\d.]+(,\d+)?$/.test(s) ? Number(s.replace(/\./g, "").replace(",", ".").replace("−", "-")) : NaN);

/** Every gate of a grade, region and difficulty over many mazes. */
function gates(grade: number, region: number, d: 0 | 1 | 2, mazes = 30): Gate[] {
  return Array.from({ length: mazes }, (_, s) => generate(s * 7919 + 11, region, d, grade).gates).flat();
}
/** The story kinds a family can tell in a grade. */
const familyIds = new Map<string, Set<string>>();
function idsOf(grade: number, family: number) {
  const k = `${grade}.${family}`;
  if (!familyIds.has(k)) {
    const ids = new Set<string>();
    for (const d of [0, 1, 2] as const) for (let s = 1; s <= 300; s++) ids.add(maker(grade, family)(createRandom(s * 31 + d), d).id);
    familyIds.set(k, ids);
  }
  return familyIds.get(k)!;
}
const GRADES = [1, 2, 3, 4, 5, 6, 7, 8];
const D = [0, 1, 2] as const;

describe("2024 programme (Türkiye Yüzyılı Maarif Modeli): every gate a word problem of the grade", () => {
  test("a new run is written for the profile's grade; a saved run keeps its questions", () => {
    const run = begin(42, 2, 1, 6);
    expect(run.v).toBe(2);
    expect(run.grade).toBe(6);
    expect(begin(42, 2, 1, null).grade).toBe(1);
    expect(gameGrade(11)).toBe(8);
    expect(isValid(run)).toBe(true);
    expect(mazeOf(run).gates.every((g) => g.prompt.key.startsWith("maze.p."))).toBe(true);
    const saved = begin(42, 2, 1);
    expect(saved.v).toBeUndefined();
    expect(mazeOf(saved).gates.every((g) => g.prompt.key.startsWith("q."))).toBe(true);
    expect(isValid({ ...run, grade: 9 })).toBe(false);
    expect(isValid({ ...run, grade: undefined })).toBe(false);
    expect(isValid({ ...saved, grade: 3 })).toBe(false);
    // The walls are the seed's, whatever the gates ask.
    for (let s = 1; s <= 20; s++) expect(generate(s, 5, 2, 4).route).toEqual(generate(s, 5, 2).route);
  });

  test("every grade, region and difficulty: four different answers, one right, texts complete, no gate asked twice", () => {
    for (const g of GRADES)
      for (let region = 0; region < REGIONS.length; region++)
        for (const d of D)
          for (let s = 1; s <= 12; s++) {
            const maze = generate(s * 6151, region, d, g);
            expect(maze.gates.length).toBe(gateCount(region));
            const asked = new Set<string>();
            for (const gate of maze.gates) {
              expect(gate.choices.length).toBe(4);
              expect(new Set(gate.choices).size).toBe(4);
              expect(gate.choices).toContain(gate.answer);
              for (const text of [gate.prompt, gate.hint, gate.explanation]) expect(say(text)).not.toMatch(/[{}]|undefined|NaN/);
              asked.add(JSON.stringify(gate.prompt));
            }
            expect(asked.size).toBe(maze.gates.length);
          }
  }, 60_000);

  test("each region tells its own kind of problem; the summit one of each", () => {
    for (const g of GRADES)
      for (const d of D) {
        for (let region = 0; region < FAMILIES; region++) for (const gate of gates(g, region, d, 8)) expect(idsOf(g, region).has(idOf(gate))).toBe(true);
        for (let s = 1; s <= 8; s++) {
          const families = generate(s * 101, 7, d, g).gates.map((gate) => [...Array(FAMILIES).keys()].filter((f) => idsOf(g, f).has(idOf(gate))));
          // A story told by two families (none so far) would count for either: the summit still has six kinds.
          expect(new Set(families.map((f) => f.join())).size).toBe(gateCount(7));
        }
      }
  }, 60_000);

  test("numbers as the programme grows them: 20, 100, three digits, four digits", () => {
    const most = { 1: 20, 2: 100, 3: 999, 4: 9999 } as Record<number, number>;
    for (const g of [1, 2, 3, 4])
      for (let region = 0; region < REGIONS.length; region++)
        for (const d of D)
          for (const gate of gates(g, region, d, 15)) {
            const n = value(gate.answer);
            if (Number.isNaN(n)) continue;
            expect(n).toBeLessThanOrEqual(most[g]);
            expect(Number.isInteger(n) && n >= 0).toBe(true);
          }
  }, 60_000);

  test("ideas in their grade: fractions from 3, decimals and percent from 6, negatives from 7, powers and roots in 8", () => {
    for (const g of GRADES)
      for (let region = 0; region < REGIONS.length; region++)
        for (const d of D)
          for (const gate of gates(g, region, d, 10)) {
            const all = [...gate.choices, ...Object.values(gate.prompt.vars ?? {}).filter((v) => typeof v === "string")] as string[];
            if (g < 3) expect(all.some((x) => /^\d+\/\d+$/.test(x))).toBe(false);
            if (g < 6) expect(gate.choices.some((x) => /,/.test(x))).toBe(false);
            if (g < 6) expect(say(gate.prompt)).not.toContain("%");
            if (g < 7) expect(all.some((x) => x.startsWith("−"))).toBe(false);
            // A power is a number raised (10⁴, 2⁵), not a unit's square (m²).
            if (g < 8) expect(say(gate.prompt) + gate.choices.join()).not.toMatch(/d[⁰¹²³⁴⁵⁶⁷⁸⁹]|√/);
          }
  }, 60_000);

  test("grade 1 asks one-step problems only; km and ton wait for grade 4", () => {
    const two = ["bus", "packsLost", "packsMore", "twoGroups", "twoItemsChange"];
    for (let region = 0; region < REGIONS.length; region++)
      for (const d of D) {
        for (const gate of gates(1, region, d, 15)) expect(two).not.toContain(idOf(gate));
        for (const gate of gates(3, region, d, 15)) expect(["kmLeft", "ton", "cups"]).not.toContain(idOf(gate));
      }
  }, 60_000);

  test("a grade is not another's: each region's stories or numbers change from grade to grade and level to level", () => {
    const shape = (g: number, region: number, d: 0 | 1 | 2) => {
      const all = gates(g, region, d, 20);
      const sizes = all.map((x) => value(x.answer)).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
      const median = sizes.length ? Math.round(Math.log10(Math.abs(sizes[sizes.length >> 1]) + 1) * 2) : -1;
      const places = Math.max(...all.map((x) => x.answer.split(",")[1]?.length ?? 0));
      return `${[...new Set(all.map(idOf))].sort().join()}|${median}|${places}`;
    };
    for (let region = 0; region < FAMILIES; region++) {
      const seen = new Map<string, string>();
      for (const g of GRADES)
        for (const d of D) {
          const k = shape(g, region, d);
          expect(`${region}: ${seen.get(k) ?? `${g}.${d}`}`).toBe(`${region}: ${g}.${d}`);
          seen.set(k, `${g}.${d}`);
        }
    }
  }, 60_000);

  test("an answer is chosen by its text; the walk, the endless walk and the record work as before", () => {
    const run = begin(77, 6, 2, 5);
    const maze = mazeOf(run);
    let r = run;
    while (r.pending < 0) r = step(r, maze, guidance(r, maze)!);
    expect(answer(r, maze, "nope")).toBe(r);
    expect(walk(run, 1).completed).toBe(true);
    expect(stars(walk(run))).toBe(3);
    let endless = beginEndless(5, 1, 8);
    for (let i = 0; i < 3; i++) {
      const before = endless.mazes;
      for (let moves = 0; endless.mazes === before && moves < 500; moves++) {
        const m = mazeOf(endless);
        endless = endless.pending >= 0 ? answer(endless, m, m.gates[endless.pending].answer) : step(endless, m, guidance(endless, m)!);
      }
      expect(isValid(endless)).toBe(true);
      expect(endless.grade).toBe(8);
      expect(mazeOf(endless).gates.every((g) => g.prompt.key.startsWith("maze.p."))).toBe(true);
    }
  });
});

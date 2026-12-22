import { describe, expect, test } from "bun:test";
import { t, type MessageKey } from "../i18n";
import type { Label } from "./content";
import {
  begin,
  beginEndless,
  currentTask,
  ENDLESS_LEG,
  fireAt,
  gameGrade,
  hint,
  isValid,
  labelKey,
  MAX_SHIELDS,
  PLANETS,
  puzzle,
  score,
  shoot,
  STAGES,
  stars,
  TIERS,
  type SpaceRun,
  type SpaceTask,
  type Tier,
} from "./engine";
import { advance, emptyFrame, fire, position, targets } from "./physics";
import { say, sayLabel } from "./text";

const SEEDS = [1, 42, 1733500000000, 1765000123456];

/** A run saved before the new questions: no `v`, grades 1-4. */
const classic = (seed: number, planet: SpaceRun["planet"], tier: Tier, grade: number): SpaceRun => {
  const { v: _v, ...run } = begin(seed, planet, tier, grade);
  return { ...run, grade: gameGrade(grade, true) };
};

function* everyClassicStart(): Generator<SpaceRun> {
  for (const seed of SEEDS)
    for (const planet of PLANETS)
      for (const tier of TIERS) for (const grade of [1, 2, 3, 4]) yield classic(seed, planet.id, tier, grade);
}

const wrongIndex = (task: SpaceTask) => (task.right + 1) % task.options.length;
const right = (run: SpaceRun) => shoot(run, currentTask(run).right);
const wrong = (run: SpaceRun) => shoot(run, wrongIndex(currentTask(run)));

/** Plays a whole run answering right every time, after `wrongFirst` wrong shots. */
function playThrough(run: SpaceRun, wrongFirst = 0): SpaceRun {
  let r = run;
  let w = wrongFirst;
  while (!r.completed) {
    if (w > 0) {
      r = wrong(r);
      w--;
    } else r = right(r);
  }
  return r;
}

/** Every question of a run, answered right. */
function tasksOf(run: SpaceRun): SpaceTask[] {
  const out: SpaceTask[] = [];
  let r = run;
  while (!r.completed) {
    out.push(currentTask(r));
    r = right(r);
  }
  return out;
}

describe("runs saved before the new questions", () => {
  test("keep the Kotlin questions: three meteors, the answer right, none negative", () => {
    for (const start of everyClassicStart()) {
      for (let stage = 0; stage < STAGES; stage++) {
        const run = { ...start, stage };
        const q = puzzle(run);
        expect(new Set(q.choices).size).toBe(3);
        expect(q.choices).toContain(q.answer);
        expect(q.choices.every((c) => c >= 0)).toBe(true);
        expect(q.answer).toBe({ add: q.a + q.b, subtract: q.a - q.b, multiply: q.a * q.b, divide: q.a / q.b }[q.operation]);
        // The screen shows the same meteors, the right one where the answer is.
        const task = currentTask(run);
        expect(task.options).toHaveLength(3);
        expect(task.options[task.right]).toBe(String(q.answer));
      }
    }
  });

  test("grade 1 easy stays within 10; grades 1 and 2 only add and subtract", () => {
    for (const start of everyClassicStart())
      for (let stage = 0; stage < STAGES; stage++) {
        const q = puzzle({ ...start, stage });
        if (start.grade <= 2) expect(["add", "subtract"]).toContain(q.operation);
        if (start.grade === 1 && start.tier === 0) expect(Math.max(q.a, q.b, q.answer)).toBeLessThanOrEqual(10);
      }
  });

  test("finish with fireAt by value, and stay valid", () => {
    let r = classic(42, "terra", 0, 2);
    while (!r.completed) r = fireAt(r, puzzle(r).answer);
    expect(r.stage).toBe(STAGES);
    expect(stars(r)).toBe(3);
    expect(isValid(r)).toBe(true);
    expect(isValid({ ...r, grade: 5 })).toBe(false);
    const before = classic(1, "terra", 0, 1);
    expect(fireAt(before, -1)).toBe(before);
  });
});

describe("a run", () => {
  test("begins with the new questions, at the profile grade (1-8)", () => {
    expect(begin(5, "terra", 0, 8)).toMatchObject({ v: 2, grade: 8 });
    expect(gameGrade(null)).toBe(1);
    expect(gameGrade(11)).toBe(8);
    expect(gameGrade(7, true)).toBe(4);
    expect(isValid(begin(5, "nova", 2, 8))).toBe(true);
  });

  test("15 right answers finish it with three stars", () => {
    const done = playThrough(begin(42, "terra", 0, 2));
    expect(done.completed).toBe(true);
    expect(done.stage).toBe(STAGES);
    expect(done.firstTry).toBe(STAGES);
    expect(stars(done)).toBe(3);
    expect(isValid(done)).toBe(true);
  });

  test("a wrong shot costs a shield but never the last one", () => {
    let r = begin(42, "aqua", 0, 1);
    for (let i = 0; i < 5; i++) r = wrong(r);
    expect(r.shields).toBe(1);
    expect(r.errors).toBe(5);
    expect(r.stage).toBe(0);
  });

  test("stars follow mistakes and hints", () => {
    expect(stars(playThrough(begin(9, "luna", 2, 3), 2))).toBe(3);
    expect(stars(playThrough(begin(9, "luna", 2, 3), 4))).toBe(2);
    expect(stars(playThrough(begin(9, "luna", 2, 3), 8))).toBe(1);
  });

  test("a hint marks the question and shows once", () => {
    const r = hint(begin(3, "nova", 0, 4));
    expect(r.hints).toBe(1);
    expect(r.tainted).toBe(true);
    expect(hint(r)).toBe(r);
    const answered = right(r);
    expect(answered.firstTry).toBe(0);
    expect(answered.hintVisible).toBe(false);
  });

  test("score never goes below zero", () => {
    expect(score({ ...begin(1, "terra", 0, 1), errors: 50, hints: 20 })).toBe(0);
  });

  test("a meteor that is not there changes nothing; the same run asks the same question", () => {
    const r = begin(1, "terra", 0, 1);
    expect(shoot(r, -1)).toBe(r);
    expect(shoot(r, 7)).toBe(r);
    expect(shoot(r, 0.5)).toBe(r);
    const mid = { ...begin(1765000123456, "pyra", 1, 6), stage: 7 };
    expect(currentTask(mid)).toEqual(currentTask({ ...mid }));
  });
});

describe("the arena", () => {
  test("a laser fired under a meteor hits it", () => {
    const list = targets(3);
    const target = list[1];
    let frame = emptyFrame();
    while (position(target, frame.elapsed, 0).y < 0.3) frame = advance(frame, 0.05, [], 0).frame;
    frame = fire(frame, position(target, frame.elapsed, 0).x);
    let impact = null;
    for (let i = 0; i < 40 && !impact; i++) {
      const tick = advance(frame, 0.016, list, 0);
      frame = tick.frame;
      impact = tick.impact;
    }
    expect(impact?.value).toBe(1);
  });

  test("four meteors stay apart", () => {
    const list = targets(4);
    expect(list.map((x) => x.value)).toEqual([0, 1, 2, 3]);
    for (let i = 1; i < 4; i++) expect(list[i].baseX - list[i - 1].baseX).toBeGreaterThan(0.2);
  });

  test("at most seven lasers in the air", () => {
    let frame = emptyFrame();
    for (let i = 0; i < 12; i++) frame = fire(frame, 0.5);
    expect(frame.lasers).toHaveLength(7);
  });
});

describe("endless flight", () => {
  test("goes past the last question, the galaxies in turn, at its own difficulty", () => {
    let run = beginEndless(42, 1, 3);
    for (let i = 0; i < 45; i++) run = right(run);
    expect(run.completed).toBe(false);
    expect(run.stage).toBe(45);
    expect(run.planet).toBe(PLANETS[Math.floor(45 / ENDLESS_LEG) % PLANETS.length].id);
    expect(run.tier).toBe(1);
    expect(isValid(run)).toBe(true);
  });

  test("ends when the last shield is lost; no stars, the score is the meteors hit", () => {
    let run = beginEndless(7, 0, 2);
    for (let i = 0; i < 6; i++) run = right(run);
    for (let i = 0; i < MAX_SHIELDS; i++) run = wrong(run);
    expect(run.completed).toBe(true);
    expect(run.shields).toBe(0);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(6);
  });
});

// ———————————————————————————————————————— checking the mathematics

/** Evaluates what the questions write: + − × ÷, brackets, x and √, numbers in Turkish form. */
function evaluate(expr: string, x?: number): number {
  let s = expr
    .replace(/(\d)\.(\d{3})/g, "$1$2")
    .replace(/,/g, ".")
    .replace(/−/g, "-")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/√(\d+)/g, "Math.sqrt($1)");
  if (x !== undefined) s = s.replace(/(\d)x/g, "$1*(X)").replace(/x/g, "(X)").replace(/X/g, String(x));
  s = s.replace(/(\d)\(/g, "$1*(").replace(/\)\(/g, ")*(");
  if (!/^[\d\s+\-*/().Mathsqrt]*$/.test(s)) throw new Error(`cannot evaluate ${expr}`);
  return Function(`return (${s});`)() as number;
}
const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const label = (l: Label) => (typeof l === "string" ? l : l.key);

/** Checks one question by its kind; returns false when this check does not apply. */
function check(task: SpaceTask): boolean {
  const ask = task.ask?.key ?? "";
  const show = task.show ?? "";
  const answer = label(task.options[task.right]);
  const others = task.options.filter((_, i) => i !== task.right).map(label);
  const num = (l: string) => evaluate(l);
  if (/□/.test(show) && show.includes("=") && !show.includes("→") && /^[\d\s+\-−×÷().,=□√]*$/.test(show)) {
    const [l, r] = show.split("=");
    const sub = (side: string, v: string) => evaluate(side.replace("□√", `${v}*√`).replace("□", `(${v})`));
    expect(close(sub(l, answer), sub(r, answer))).toBe(true);
    for (const o of others) expect(close(sub(l, o), sub(r, o))).toBe(false);
    return true;
  }
  if (show.includes("→")) {
    const parts = show.split("→").map((p) => p.trim());
    let v = evaluate(answer);
    for (const op of parts.slice(1, -1)) v = evaluate(`${v} ${op}`);
    expect(close(v, evaluate(parts[parts.length - 1]))).toBe(true);
    return true;
  }
  if (show.includes("○")) {
    const [l, r] = show.split("○").map((p) => evaluate(p));
    expect(answer).toBe(l < r ? "<" : l > r ? ">" : "=");
    return true;
  }
  if (ask === "space.ask.value") {
    expect(close(evaluate(show.replace("= ?", "")), num(answer))).toBe(true);
    return true;
  }
  if (ask === "space.ask.equals") {
    const n = num(String(task.ask!.vars!.n));
    expect(close(evaluate(answer), n)).toBe(true);
    for (const o of others) expect(close(evaluate(o), n)).toBe(false);
    return true;
  }
  if (ask === "space.ask.biggest") {
    for (const o of others) expect(evaluate(answer)).toBeGreaterThan(evaluate(o));
    return true;
  }
  if (ask === "space.ask.estimate" && !show.includes("10")) {
    // The estimate is the meteor nearest the exact result.
    const exact = evaluate(show.replace("≈ ?", "").replace(/½/g, ".5"));
    const value = (l: string) => evaluate(l.replace("1½", "1.5").replace("−½", "-0.5").replace("½", "0.5"));
    for (const o of others) expect(Math.abs(value(answer) - exact)).toBeLessThan(Math.abs(value(o) - exact));
    return true;
  }
  if (ask === "space.ask.solve") {
    const [l, r] = show.split("=");
    expect(close(evaluate(l, num(answer)), evaluate(r, num(answer)))).toBe(true);
    for (const o of others) expect(close(evaluate(l, num(o)), evaluate(r, num(o)))).toBe(false);
    return true;
  }
  if (ask === "space.ask.ineqWhich") {
    const m = show.match(/^(.*) (<|>|≤|≥) (.*)$/)!;
    const holds = (v: number) => {
      const [a, b] = [evaluate(m[1], v), evaluate(m[3])];
      return m[2] === "<" ? a < b : m[2] === ">" ? a > b : m[2] === "≤" ? a <= b : a >= b;
    };
    expect(holds(num(answer))).toBe(true);
    for (const o of others) expect(holds(num(o))).toBe(false);
    return true;
  }
  if (ask === "space.ask.divisibleBy") {
    const d = Number(task.ask!.vars!.d);
    expect(num(answer) % d).toBe(0);
    for (const o of others) expect(num(o) % d).not.toBe(0);
    return true;
  }
  if (ask === "space.ask.whichEven" || ask === "space.ask.whichOdd") {
    const even = ask.endsWith("Even");
    expect(num(answer) % 2 === 0).toBe(even);
    for (const o of others) expect(num(o) % 2 === 0).toBe(!even);
    return true;
  }
  if (ask === "space.ask.mean" || ask === "space.ask.median" || ask === "space.ask.range") {
    const vs = (task.board as { values: number[] }).values;
    const sorted = [...vs].sort((a, b) => a - b);
    const want =
      ask === "space.ask.mean" ? vs.reduce((a, b) => a + b, 0) / vs.length : ask === "space.ask.range" ? sorted[sorted.length - 1] - sorted[0] : sorted[(sorted.length - 1) / 2];
    expect(num(answer)).toBe(want);
    return true;
  }
  if (ask === "space.ask.remainder") {
    const [n, d] = show.split("÷").map((p) => num(p));
    expect(num(answer)).toBe(n % d);
    return true;
  }
  if (ask === "space.ask.digits") {
    expect(num(answer)).toBe(String(evaluate(show)).length);
    return true;
  }
  if (ask === "space.ask.digitFor") {
    const d = Number(task.ask!.vars!.d);
    expect(Number(show.replace("□", answer)) % d).toBe(0);
    for (const o of others) expect(Number(show.replace("□", o)) % d).not.toBe(0);
    return true;
  }
  if (ask === "space.ask.divisibleBoth") {
    const [a, b] = [Number(task.ask!.vars!.a), Number(task.ask!.vars!.b)];
    expect(num(answer) % a === 0 && num(answer) % b === 0).toBe(true);
    for (const o of others) expect(num(o) % a === 0 && num(o) % b === 0).toBe(false);
    return true;
  }
  if (ask.startsWith("space.ask.sum.")) {
    const kind = ask.slice("space.ask.sum.".length);
    const odd = [...kind].filter((c) => c === "o").length % 2 === 1;
    expect(num(answer) % 2 === 1).toBe(odd);
    for (const o of others) expect(num(o) % 2 === 1).toBe(!odd);
    return true;
  }
  if (ask === "space.ask.dividend") {
    const { d, q, r } = task.ask!.vars! as Record<string, number>;
    expect(num(answer)).toBe(d * q + r);
    return true;
  }
  if (ask === "space.ask.mode") {
    const vs = (task.board as { values: number[] }).values;
    const count = (v: number) => vs.filter((x) => x === v).length;
    for (const v of vs) if (v !== num(answer)) expect(count(v)).toBeLessThan(count(num(answer)));
    return true;
  }
  if (ask === "space.ask.yAt" || ask === "space.ask.xAt") {
    const rhs = show.replace("y = ", "");
    if (ask === "space.ask.yAt") expect(close(evaluate(rhs, num(String(task.ask!.vars!.x))), num(answer))).toBe(true);
    else expect(close(evaluate(rhs, num(answer)), num(String(task.ask!.vars!.y)))).toBe(true);
    return true;
  }
  return false;
}

describe("grade × level follows the MEB programme", () => {
  const starts = function* (): Generator<SpaceRun> {
    for (let g = 1; g <= 8; g++) for (const p of PLANETS) for (const tier of TIERS) for (const seed of [3, 1765000123456]) yield begin(seed, p.id, tier, g);
  };

  test(
    "every grade, planet and level plays through: distinct meteors, four at the hardest level, no repeats, every text written",
    () => {
      for (const run of starts()) {
        const tasks = tasksOf(run);
        expect(tasks).toHaveLength(STAGES);
        const ids = new Set<string>();
        for (const task of tasks) {
          const keys = task.options.map(labelKey);
          expect(new Set(keys).size).toBe(keys.length);
          expect(task.right).toBeGreaterThanOrEqual(0);
          // Four meteors at the hardest level, unless the answer is one of three signs or three words.
          const three = task.ask?.key === "space.ask.sign" || ["space.word.impossible", "space.word.possible", "space.word.certain", "space.word.equal"].some((k) => keys.some((x) => x.includes(k))) || ["A", "B"].includes(keys[0]);
          if (!three) expect(task.options).toHaveLength(run.tier === 2 ? 4 : 3);
          for (const text of [task.ask, task.way].filter((x) => x !== undefined)) {
            const said = say(text);
            expect(said).not.toBe(text.key);
            expect(said).not.toMatch(/\{|undefined|NaN/);
          }
          for (const o of task.options) expect(sayLabel(o)).not.toMatch(/^space\.|undefined|NaN/);
          const id = JSON.stringify([task.ask, task.show, task.board, task.options[task.right]]);
          expect(ids.has(id)).toBe(false);
          ids.add(id);
        }
      }
    },
    60_000,
  );

  test(
    "the answers are right: equations, chains, signs, estimates, data checked by working them out",
    () => {
      let checked = 0;
      let all = 0;
      for (const run of starts()) {
        for (const task of tasksOf(run)) {
          all++;
          if (check(task)) checked++;
        }
      }
      expect(checked / all).toBeGreaterThan(0.6);
    },
    60_000,
  );

  test(
    "each grade asks something of its own on every planet and level, and each level something new",
    () => {
      const digits = (s: string) => s.replace(/\d+/g, (d) => "#".repeat(d.length));
      const shape = (task: SpaceTask) =>
        `${task.ask?.key}|${JSON.stringify(task.ask?.vars ?? {}).replace(/\d+/g, (d) => "#".repeat(d.length))}|${digits(task.show ?? "")}|${task.board?.kind ?? ""}${task.board?.kind === "tally" ? task.board.rows.length : ""}${task.board?.kind === "flow" ? task.board.steps.map((s) => s.key).join("/") : ""}|${task.options.map((o) => digits(sayLabel(o))).sort().join(",")}`;
      const of = (g: number, p: SpaceRun["planet"], tier: Tier) => new Set([1, 2, 3, 4].flatMap((seed) => tasksOf(begin(seed * 101, p, tier, g)).map(shape)));
      for (const p of PLANETS)
        for (const tier of TIERS)
          for (let g = 1; g < 8; g++) {
            const a = of(g, p.id, tier);
            const b = of(g + 1, p.id, tier);
            expect([...b].some((x) => !a.has(x))).toBe(true);
          }
      for (const p of PLANETS)
        for (let g = 1; g <= 8; g++)
          for (const tier of [1, 2] as Tier[]) {
            const before = of(g, p.id, (tier - 1) as Tier);
            expect([...of(g, p.id, tier)].some((x) => !before.has(x))).toBe(true);
          }
    },
    60_000,
  );

  test("grade by grade, the ideas of the programme", () => {
    const asks = (g: number, p: SpaceRun["planet"], tier: Tier) => new Set(tasksOf(begin(77, p, tier, g)).map((x) => x.ask?.key));
    const shows = (g: number, p: SpaceRun["planet"], tier: Tier) => tasksOf(begin(77, p, tier, g)).map((x) => x.show ?? "");
    // 1: within 20, no multiplication anywhere.
    for (const p of PLANETS) for (const tier of TIERS) for (const s of shows(1, p.id, tier)) expect(s).not.toMatch(/×|÷/);
    for (const s of shows(1, "terra", 0)) for (const n of s.match(/\d+/g) ?? []) expect(Number(n)).toBeLessThanOrEqual(10);
    // 2: multiplication and division only at the hardest level of the missing number.
    expect(shows(2, "terra", 1).some((s) => /×|÷/.test(s))).toBe(false);
    expect(shows(2, "terra", 2).every((s) => /×|÷/.test(s))).toBe(true);
    // 3: odd and even; 4: remainders and impossible-possible-certain.
    expect(asks(3, "luna", 1).has("space.ask.sum.oo") || asks(3, "luna", 1).has("space.ask.sum.ee") || asks(3, "luna", 1).has("space.ask.sum.oe")).toBe(true);
    expect(asks(4, "luna", 0)).toEqual(new Set(["space.ask.remainder"]));
    // 5: algorithms; 6: mean, median and mode; 7: equations and inequalities; 8: lines and square roots.
    expect(tasksOf(begin(77, "luna", 0, 5)).every((x) => x.board?.kind === "flow")).toBe(true);
    expect(asks(6, "nova", 2)).toEqual(new Set(["space.ask.mean"]));
    expect(asks(7, "terra", 2)).toEqual(new Set(["space.ask.solve"]));
    expect(shows(7, "terra", 2).every((s) => (s.match(/x/g) ?? []).length === 2)).toBe(true);
    expect(asks(7, "aqua", 2)).toEqual(new Set(["space.ask.ineqSet"]));
    expect(shows(8, "pyra", 0).every((s) => s.startsWith("√"))).toBe(true);
    expect(asks(8, "aqua", 2).has("space.ask.parallel")).toBe(true);
    // The planets' topics are written for every grade.
    for (let g = 1; g <= 8; g++) for (const p of PLANETS) expect(t(`space.topic.${g}.${p.id}` as MessageKey)).not.toMatch(/^space\./);
  });
});

import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import { CUBE_NETS, gridRight, NOT_NETS, type GridSpec, type Text } from "./content";
import {
  advance,
  available,
  begin,
  beginEndless,
  check,
  choose,
  classicTasks,
  currentTask,
  explanation,
  fromClassic,
  hint,
  isValid,
  light,
  litOf,
  mirrored,
  missed,
  picksOf,
  prompt,
  ROOMS,
  score,
  setMeasure,
  SHAPES,
  stars,
  task,
  TASKS,
  TASKS_PER_ROOM,
  turn,
  wellFormed,
  type GeometryRun,
  type Task,
} from "./engine";
import { cornerAngle, corners, FLATS, QUADS, sideLength, SYMMETRY, TRIANGLES, triangleKind, type Flat, type Pt } from "./shapes";

/** Cells that answer a grid task: its own cells, or a rectangle with the area and perimeter it asks for. */
function gridAnswer(g: GridSpec): number[] {
  if (g.rule.k === "exact") return g.rule.cells;
  for (let w = 1; w <= g.cols; w++)
    for (let h = 1; h <= g.rows; h++) {
      if ((g.rule.area ?? w * h) !== w * h || (g.rule.perimeter ?? 2 * (w + h)) !== 2 * (w + h)) continue;
      const cells: number[] = [];
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) cells.push(r * g.cols + c);
      return cells;
    }
  throw new Error("no rectangle");
}

/** Solves one task the right way. */
function solve(run: GeometryRun): GeometryRun {
  const t = currentTask(run)!;
  let r = run;
  if (t.mode === "find") r = choose(r, t.right);
  else if (t.mode === "build") for (const slot of t.slots) r = choose(r, slot.accept[0]);
  else if (t.mode === "mirror") {
    for (const cell of gridAnswer(t.grid!)) r = light(r, cell);
    r = check(r);
  } else r = check(setMeasure(r, t.answer));
  return r;
}

/** A wrong move on the current task. */
function slip(run: GeometryRun): GeometryRun {
  const t = currentTask(run)!;
  if (t.mode === "find") return choose(run, t.options.findIndex((_, i) => i !== t.right));
  if (t.mode === "build") return choose(run, t.options.findIndex((_, i) => !t.slots[picksOf(run).length].accept.includes(i)));
  if (t.mode === "mirror") return check(run);
  return check(setMeasure(run, t.answer === t.step ? 2 * t.step : t.step));
}

function play(run: GeometryRun, slips = 0) {
  let r = run;
  while (!r.completed) {
    if (slips-- > 0) r = slip(r);
    r = solve(r);
    expect(r.solved).toBe(true);
    expect(isValid(r)).toBe(true);
    r = advance(r);
  }
  return r;
}

/** A run as one saved before the grade's own castle (no `v`): it plays the classic tasks. */
function classic(run: GeometryRun): GeometryRun {
  const { v: _v, picks: _p, lit: _l, ...old } = run;
  return old;
}

/** Every key in a task's texts, its stones' and its drawings' included. */
function keysOf(x: unknown, out = new Set<string>()): Set<string> {
  if (!x || typeof x !== "object") return out;
  if (Array.isArray(x)) {
    x.forEach((y) => keysOf(y, out));
    return out;
  }
  const o = x as Record<string, unknown>;
  if (typeof o.key === "string") out.add(o.key);
  Object.values(o).forEach((y) => keysOf(y, out));
  return out;
}
const defined = (key: string) => tr[`geometry.${key}` as keyof typeof tr] !== undefined;

const ORDER = "find find measure find find build build build measure build mirror mirror mirror mirror mirror find measure build measure mirror";
const MODES = { courtyard: "find", bridge: "build", mirror: "mirror", crown: "measure" } as const;

describe("the classic castle (runs saved before the grade's own)", () => {
  test("the grade and the difficulty cap the shapes", () => {
    expect(available(2, 1)).toEqual(["circle", "triangle", "square", "rectangle"]);
    expect(available(0, 8).length).toBe(4);
    expect(available(2, 4).length).toBe(6);
    expect(available(2, 6)).toEqual([...SHAPES]);
  });

  test("every grade and level: twenty tasks in the Kotlin order, sound and named", () => {
    for (let grade = 1; grade <= 8; grade++) {
      for (const d of [0, 1, 2] as const) {
        for (let seed = 1; seed <= 15; seed++) {
          const list = classicTasks(seed * 977, grade, d);
          expect(list.length).toBe(TASKS);
          expect(list.map((t) => t.mode).join(" ")).toBe(ORDER);
          const pool = available(d, grade);
          for (const c of list) {
            for (const key of keysOf([prompt(c), explanation(c)])) expect(defined(key)).toBe(true);
            if (c.mode === "find" || c.mode === "build") {
              expect(c.options.length).toBe(Math.min(4, pool.length));
              expect(new Set(c.options).size).toBe(c.options.length);
              expect(c.options.every((s) => pool.includes(s))).toBe(true);
            }
            if (c.mode === "find") expect(c.options).toContain(c.target);
            if (c.mode === "build") expect(c.pieces[0]).toBe(c.target);
            if (c.mode === "mirror") expect(c.left).toBeGreaterThan(0);
            const t = fromClassic(c);
            expect(wellFormed(t)).toBe(true);
            for (const key of keysOf(t)) expect(defined(key)).toBe(true);
          }
        }
      }
    }
  });

  test("mirroring", () => {
    // 4 × 4: the left half is two columns; column 0 mirrors to the right half's column 1.
    expect(mirrored(0b01, 4)).toBe(0b10);
    expect(mirrored(0b100, 4)).toBe(0b1000);
  });

  test("a saved round plays its room's classic tasks through the same board", () => {
    ROOMS.forEach((_, room) => {
      const castle = classicTasks(808, 5, 1, "triangle");
      let r = classic(begin(808, 5, 1, room, "triangle"));
      expect(isValid(r)).toBe(true);
      for (let i = 0; i < TASKS_PER_ROOM; i++) {
        expect(currentTask(r)).toEqual(fromClassic(castle[room * TASKS_PER_ROOM + i], (s) => turn(r, s)));
        r = advance(solve(r));
        expect(isValid(r)).toBe(true);
      }
      expect(r.completed).toBe(true);
      expect(currentTask(r)).toBeNull();
      expect(r.v).toBeUndefined();
    });
  });

  test("a classic window keeps its mask; a stone keeps its shape", () => {
    let r = classic(begin(99, 5, 2, 2));
    const t = currentTask(r)!;
    expect(t.mode).toBe("mirror");
    const cell = t.grid!.rule.k === "exact" ? t.grid!.rule.cells[0] : -1;
    r = light(r, cell);
    expect(r.mask).not.toBe(0);
    expect(litOf(r)).toEqual([cell]);
    // The pattern's own half can't be lit.
    expect(light(r, t.grid!.locked[0])).toBe(r);
    let b = classic(begin(99, 5, 2, 1));
    while (currentTask(b)!.mode !== "build") b = advance(solve(b));
    const bt = currentTask(b)!;
    const wrong = slip(b);
    expect(wrong.placed).toEqual([]);
    expect(wrong.errors).toBe(1);
    const placed = choose(wrong, bt.slots[0].accept[0]);
    expect(placed.placed.length).toBe(1);
    expect(picksOf(placed)).toEqual([bt.slots[0].accept[0]]);
  });

  test("the weak shape opens the classic castle; a wrong stone notes it", () => {
    expect(classicTasks(42, 5, 2, "octagon")[0].target).toBe("octagon");
    expect(classicTasks(42, 1, 0, "octagon")).toEqual(classicTasks(42, 1, 0));
    const run = classic(begin(7, 3, 1, 0));
    const c = classicTasks(7, 3, 1)[0];
    const t = currentTask(run)!;
    const after = slip(run);
    expect(missed(run, after)).toBe(c.mode === "build" ? c.pieces[0] : c.target);
    expect(t.options.length).toBe(4);
  });
});

describe("geometry castle engine", () => {
  test("a clean room is three stars; one slip still three, more cost them", () => {
    const clean = play(begin(4242, 3, 1, 0));
    expect(clean.completed).toBe(true);
    expect(clean.clean).toBe(5);
    expect(stars(clean)).toBe(3);
    expect(score(clean)).toBe(100);
    expect(isValid(clean)).toBe(true);
    expect(stars(play(begin(4242, 6, 2, 1), 1))).toBe(3);
    expect(stars(play(begin(4242, 6, 2, 2), 2))).toBe(2);
    expect(stars(play(begin(4242, 1, 0, 3), 3))).toBe(1);
    expect(play(hint(begin(1, 2, 0, 0))).clean).toBe(4);
  });

  test("a wrong stone stays off the bridge; a right one fills the next slot", () => {
    const r = begin(99, 5, 2, 1);
    const t = currentTask(r)!;
    expect(t.mode).toBe("build");
    const wrong = slip(r);
    expect(picksOf(wrong)).toEqual([]);
    expect(wrong.errors).toBe(1);
    expect(picksOf(choose(wrong, t.slots[0].accept[0]))).toEqual([t.slots[0].accept[0]]);
  });

  test("the grid: a cell on and off; the pattern can't be touched", () => {
    let r = begin(5, 3, 0, 2);
    const g = currentTask(r)!.grid!;
    const free = Array.from({ length: g.cols * g.rows }, (_, i) => i).find((i) => !g.locked.includes(i) && !g.given.includes(i))!;
    r = light(r, free);
    expect(litOf(r)).toEqual([free]);
    expect(isValid(r)).toBe(true);
    expect(litOf(light(r, free))).toEqual([]);
    expect(light(r, g.locked[0])).toBe(r);
    expect(isValid({ ...r, lit: [g.locked[0]] })).toBe(false);
  });

  test("a rectangle's rule takes any rectangle with its area, anywhere", () => {
    const g: GridSpec = { cols: 8, rows: 6, given: [], locked: [], axes: {}, marks: [], coords: false, rule: { k: "rect", area: 12 } };
    const at = (c0: number, r0: number, w: number, h: number) => Array.from({ length: w * h }, (_, i) => (r0 + Math.floor(i / w)) * 8 + c0 + (i % w));
    expect(gridRight(g, at(0, 0, 3, 4))).toBe(true);
    expect(gridRight(g, at(2, 1, 6, 2))).toBe(true);
    expect(gridRight(g, at(2, 1, 5, 2))).toBe(false);
    expect(gridRight(g, [...at(0, 0, 3, 3), 27, 28, 29])).toBe(false);
    expect(gridRight({ ...g, rule: { k: "rect", area: 12, perimeter: 14 } }, at(0, 0, 3, 4))).toBe(true);
    expect(gridRight({ ...g, rule: { k: "rect", area: 12, perimeter: 14 } }, at(0, 0, 2, 6))).toBe(false);
  });

  test("a saved run is checked; a broken one is refused", () => {
    const run = begin(55, 2, 0, 2);
    expect(isValid(run)).toBe(true);
    expect(isValid({ ...run, solved: true })).toBe(false);
    expect(isValid({ ...run, grade: 0 })).toBe(false);
    expect(isValid({ ...run, mask: 3 })).toBe(false);
    expect(isValid({ ...run, room: 4 })).toBe(false);
    expect(isValid({ ...run, room: 1.5 })).toBe(false);
    expect(isValid({ ...run, index: 6 })).toBe(false);
    expect(isValid({ ...run, room: undefined })).toBe(false);
    expect(isValid({ ...run, picks: [0] })).toBe(false);
    expect(isValid({ ...run, lit: [-1] })).toBe(false);
    expect(isValid({ ...run, v: 3 })).toBe(false);
    expect(isValid({ ...classic(run), picks: [] })).toBe(false);
    expect(isValid({ ...beginEndless(55, 2, 0), room: 0 })).toBe(false);
    expect(isValid(null)).toBe(false);
    const found = choose(begin(55, 2, 0, 0), currentTask(begin(55, 2, 0, 0))!.right);
    expect(isValid(found)).toBe(true);
    expect(isValid({ ...found, picks: [(found.picks![0] + 1) % currentTask(found)!.options.length] })).toBe(false);
  });

  test("a resumed run keeps its focus; a saved one without it still reads", () => {
    const run = begin(9, 4, 1, 0, "triangle");
    expect(isValid(run)).toBe(true);
    const { focus: _focus, ...old } = run;
    expect(isValid(old)).toBe(true);
    expect(isValid({ ...run, focus: "star" })).toBe(false);
  });

  test("every classic shape has its fact", () => {
    for (const shape of SHAPES) expect(tr[`geometry.fact.${shape}` as keyof typeof tr]).toBeDefined();
  });
});

describe("endless round", () => {
  test("goes past the twentieth task, each lap with new tasks in the rooms' order", () => {
    let run = beginEndless(42, 5, 1);
    for (let i = 0; i < TASKS + 3; i++) {
      expect(currentTask(run)!.mode).toBe(MODES[ROOMS[Math.floor((i % TASKS) / TASKS_PER_ROOM)]]);
      run = advance(solve(run));
    }
    expect(run.completed).toBe(false);
    expect(run.index).toBe(TASKS + 3);
    expect(isValid(run)).toBe(true);
    expect(currentTask(run)).not.toEqual(task(42, 5, 1, 3));
  });

  test("three wrong moves end it; no stars, the score is the right answers", () => {
    let run = beginEndless(7, 3, 0);
    for (let i = 0; i < 4; i++) run = advance(solve(run));
    run = slip(slip(run));
    expect(run.completed).toBe(false);
    run = slip(run);
    expect(run.completed).toBe(true);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(4);
  });
});

describe("the shapes are drawn as they are named", () => {
  test("triangles by their sides and angles", () => {
    const kind = (s: Flat) => triangleKind(corners(s));
    expect(kind("triangle")).toEqual({ sides: "equilateral", angles: "acute" });
    expect(kind("isosceles")).toEqual({ sides: "isosceles", angles: "acute" });
    expect(kind("scalene").sides).toBe("scalene");
    expect(kind("rightTri")).toEqual({ sides: "scalene", angles: "right" });
    expect(kind("rightIso")).toEqual({ sides: "isosceles", angles: "right" });
    expect(kind("obtuseTri")).toEqual({ sides: "scalene", angles: "obtuse" });
    expect(kind("acuteTri")).toEqual({ sides: "scalene", angles: "acute" });
    for (const s of TRIANGLES) expect(corners(s).length).toBe(3);
  });

  test("quadrilaterals have the sides, angles, parallels and diagonals their facts say", () => {
    const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
    const dir = (a: Pt, b: Pt) => Math.atan2(b[1] - a[1], b[0] - a[0]);
    const parallel = (p: Pt[], i: number, j: number) => {
      const d = Math.abs(dir(p[i], p[(i + 1) % 4]) - dir(p[j], p[(j + 1) % 4])) % Math.PI;
      return d < 0.01 || Math.PI - d < 0.01;
    };
    for (const [shape, f] of Object.entries(QUADS)) {
      const p = corners(shape as Flat);
      const sides = [0, 1, 2, 3].map((i) => sideLength(p, i));
      const angles = [0, 1, 2, 3].map((i) => cornerAngle(p, i));
      const d1: Pt = [p[2][0] - p[0][0], p[2][1] - p[0][1]];
      const d2: Pt = [p[3][0] - p[1][0], p[3][1] - p[1][1]];
      const mid1: Pt = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2];
      const mid2: Pt = [(p[1][0] + p[3][0]) / 2, (p[1][1] + p[3][1]) / 2];
      expect([shape, sides.every((s) => near(s, sides[0]))]).toEqual([shape, f!.allSidesEqual]);
      expect([shape, near(sides[0], sides[2]) && near(sides[1], sides[3])]).toEqual([shape, f!.oppositeEqual]);
      expect([shape, angles.filter((a) => Math.abs(a - 90) < 0.5).length]).toEqual([shape, f!.rightAngles]);
      expect([shape, (parallel(p, 0, 2) ? 1 : 0) + (parallel(p, 1, 3) ? 1 : 0)]).toEqual([shape, f!.parallelPairs]);
      expect([shape, near(Math.hypot(...d1), Math.hypot(...d2))]).toEqual([shape, f!.diagonalsEqual]);
      expect([shape, near(mid1[0], mid2[0]) && near(mid1[1], mid2[1])]).toEqual([shape, f!.diagonalsBisect]);
      expect([shape, Math.abs(d1[0] * d2[0] + d1[1] * d2[1]) < 0.001]).toEqual([shape, f!.diagonalsPerpendicular]);
    }
  });

  test("lines of symmetry, counted by folding the drawing", () => {
    for (const shape of FLATS) {
      const p = corners(shape);
      if (p.length === 0) {
        expect(SYMMETRY[shape]).toBe(Infinity);
        continue;
      }
      const c: Pt = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
      // Folds that work, a run of nearby angles counting as one line.
      const hits: boolean[] = [];
      for (let k = 0; k < 720; k++) {
        const a = (k * Math.PI) / 720;
        const [ux, uy] = [Math.cos(a), Math.sin(a)];
        const image = p.map(([x, y]): Pt => {
          const [dx, dy] = [x - c[0], y - c[1]];
          const along = dx * ux + dy * uy;
          return [c[0] + 2 * along * ux - dx, c[1] + 2 * along * uy - dy];
        });
        hits.push(image.every((q) => p.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < 0.004)));
      }
      const lines = hits.filter((h, k) => h && !hits[(k + hits.length - 1) % hits.length]).length;
      expect([shape, lines]).toEqual([shape, SYMMETRY[shape]]);
    }
  });

  test("the nets that fold into a cube do, the others don't", () => {
    /** Rolls a cube over the net's squares: a net when the six squares land on six different faces. */
    const folds = (cells: Pt[]) => {
      const key = (p: Pt) => `${p[0]},${p[1]}`;
      const at = new Set(cells.map(key));
      // Faces as unit normals of the cube: which one is down, given the roll.
      type V = [number, number, number];
      const seen = new Map<string, string>();
      const go = (p: Pt, down: V, north: V, east: V) => {
        if (seen.has(key(p)) || !at.has(key(p))) return;
        seen.set(key(p), down.join());
        const neg = (v: V): V => [-v[0], -v[1], -v[2]];
        go([p[0] + 1, p[1]], east, north, neg(down));
        go([p[0] - 1, p[1]], neg(east), north, down);
        go([p[0], p[1] + 1], neg(north), down, east);
        go([p[0], p[1] - 1], north, neg(down), east);
      };
      go(cells[0], [0, 0, -1], [0, 1, 0], [1, 0, 0]);
      return seen.size === 6 && new Set(seen.values()).size === 6;
    };
    for (const net of CUBE_NETS) expect(folds(net)).toBe(true);
    for (const net of NOT_NETS) expect(folds(net)).toBe(false);
    expect(new Set(CUBE_NETS.map((n) => JSON.stringify(n))).size).toBe(CUBE_NETS.length);
  });
});

/** Tasks of a grade, room and difficulty over some seeds. */
function sample(grade: number, d: 0 | 1 | 2, room: number, seeds = 6): Task[] {
  const out: Task[] = [];
  for (let seed = 1; seed <= seeds; seed++) for (let n = 0; n < TASKS_PER_ROOM; n++) out.push(task(seed * 7919, grade, d, room * TASKS_PER_ROOM + n));
  return out;
}
/** What a sample asks: its questions, hints and grids' sizes. */
const asks = (ts: Task[]) => new Set(ts.map((t) => `${t.ask.key} ${t.way.key} ${t.grid ? `${t.grid.cols}×${t.grid.rows}` : ""}`));
const vars = (t: Task) => (t.explain.vars ?? {}) as Record<string, number>;

describe("grade × level follows the MEB programme", () => {
  test(
    "every grade, room and level: five sound tasks of the room's kind, all named, played through",
    () => {
      for (let grade = 1; grade <= 8; grade++)
        for (const d of [0, 1, 2] as const)
          ROOMS.forEach((room, ri) => {
            for (let seed = 1; seed <= 4; seed++) {
              let run = begin(seed * 131, grade, d, ri);
              const ids = new Set<string>();
              while (!run.completed) {
                const t = currentTask(run)!;
                expect([grade, d, room, t.mode, wellFormed(t)]).toEqual([grade, d, room, MODES[room], true]);
                for (const key of keysOf(t)) expect([key, defined(key)]).toEqual([key, true]);
                ids.add(JSON.stringify([t.ask, t.options, t.slots, t.grid, t.answer, t.figure]));
                run = solve(run);
                expect(isValid(run)).toBe(true);
                run = advance(run);
              }
              // Only the 1st grade's first level has fewer kinds than tasks (four shapes); one may come back there.
              expect(ids.size).toBeGreaterThanOrEqual(grade === 1 && d === 0 ? TASKS_PER_ROOM - 1 : TASKS_PER_ROOM);
            }
          });
    },
    60_000,
  );

  test(
    "each grade asks its own things, each level a step on",
    () => {
      ROOMS.forEach((_, room) => {
        for (const d of [0, 1, 2] as const)
          for (let grade = 2; grade <= 8; grade++) expect([room, d, grade, asks(sample(grade, d, room))]).not.toEqual([room, d, grade, asks(sample(grade - 1, d, room))]);
        for (let grade = 1; grade <= 8; grade++) {
          const [a, b, c] = ([0, 1, 2] as const).map((d) => JSON.stringify([...asks(sample(grade, d, room))].sort()));
          expect(new Set([a, b, c]).size).toBe(3);
        }
      });
    },
    60_000,
  );

  test("1st grade: the four shapes, three to choose from, copying and one-way routes", () => {
    const first = sample(1, 0, 0);
    expect(first.every((t) => t.options.length === 3 && t.options.every((o) => o.k === "flat" && ["triangle", "square", "rectangle", "circle"].includes(o.shape)))).toBe(true);
    expect(sample(1, 0, 2).every((t) => t.ask.key === "ask.copy")).toBe(true);
    expect(sample(1, 2, 2).every((t) => t.ask.key === "ask.walk1")).toBe(true);
    expect(sample(1, 1, 3).every((t) => t.answer >= 2 && t.answer <= 8)).toBe(true);
  });

  test("3rd grade: polygons by their sides, solids by faces, edges and corners", () => {
    for (const t of sample(3, 2, 3)) {
      const v = vars(t);
      expect([v.faces, v.edges, v.vertices]).toContain(t.answer);
    }
    for (const t of sample(3, 0, 3)) expect(t.answer % 1).toBe(0);
  });

  test("5th grade: rectangles from an area or a perimeter, the triangle's 180°", () => {
    for (const t of sample(5, 0, 2)) expect(t.grid!.rule).toEqual({ k: "rect", area: (t.ask.vars as { a: number }).a });
    for (const t of sample(5, 1, 3, 10)) {
      const v = vars(t);
      if (t.ask.key === "ask.triangleAngle") expect(v.a + v.b + t.answer).toBe(180);
      if (t.ask.key === "ask.supplement") expect(v.a + t.answer).toBe(180);
      if (t.ask.key === "ask.complementX") expect(v.a + t.answer).toBe(90);
    }
  });

  test("6th grade: parallel lines, polygons' angles, areas and the circle with π as 3", () => {
    for (const t of sample(6, 1, 3, 10)) {
      const v = vars(t);
      if (t.ask.key === "ask.interiorSum") expect(t.answer).toBe((v.n - 2) * 180);
      if (t.ask.key === "ask.quadAngle") expect(v.a + v.b + v.c + t.answer).toBe(360);
      if (t.ask.key === "ask.regularInterior") expect(t.answer * v.n).toBe((v.n - 2) * 180);
    }
    for (const t of sample(6, 2, 3, 10)) {
      const v = vars(t);
      if (t.ask.key === "ask.circleR" || t.ask.key === "ask.circleD") expect(t.answer).toBe(6 * v.r);
      if (t.ask.key === "ask.triArea") expect(t.answer * 2).toBe(v.b * v.h);
    }
  });

  test("8th grade: Pythagoras and the triangle inequality hold", () => {
    for (const t of sample(8, 0, 3, 10)) {
      const v = vars(t);
      expect(v.a * v.a + v.b * v.b).toBe(v.c * v.c);
      expect([v.a, v.c]).toContain(t.answer);
    }
    for (const t of sample(8, 1, 3, 10)) {
      const { a, b } = t.ask.vars as { a: number; b: number };
      const can = (c: number) => c < a + b && c > Math.abs(a - b);
      if (t.ask.key === "ask.thirdMax") expect([can(t.answer), can(t.answer + 1)]).toEqual([true, false]);
      if (t.ask.key === "ask.thirdMin") expect([can(t.answer), can(t.answer - 1)]).toEqual([true, false]);
      if (t.ask.key === "ask.thirdCount") expect(Array.from({ length: a + b }, (_, c) => c).filter(can).length).toBe(t.answer);
    }
    for (const t of sample(8, 0, 0, 10)) {
      const right = t.options[t.right];
      expect(right.k).toBe("text");
      const { a, b, c } = (right as { text: Text }).text.vars as { a: number; b: number; c: number };
      const [x, y, z] = [a, b, c].sort((p, q) => p - q);
      expect(x + y > z).toBe(t.ask.key === "ask.canTriangle");
    }
  });
});

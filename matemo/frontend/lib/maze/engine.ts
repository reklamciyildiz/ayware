import { ENDLESS_LIVES } from "../board";
import { formatNumber } from "../operations/curriculum";
import { createRandom, mixSeed, type Random } from "../random";
import { FAMILIES, familyOf, maker, type Problem, type Text } from "./content";

export type { Text } from "./content";

/**
 * Matematik Labirenti: a new maze every run, 5 × 5 rooms on an 11 × 11 grid, carved from the top-left room; the exit
 * is the room farthest from it. On the way are locked gates, each a question; the exit opens once every gate is open.
 * Eight regions, each with its own operation (the castle mixes four, the summit all six). Ported from the Kotlin
 * app's `MazeAdventureEngine` (S3.4): same carving, gates, questions, stars and score. No clock.
 *
 * Since v2 (the 2024 programme) the gates are word problems of the child's grade, one kind of problem per region
 * (lib/maze/content.ts); runs saved before keep the old questions, numbers and signs ("7 + 5 = ?"). Hints and
 * explanations come out as keys with values (under `maze.`).
 */
export const WIDTH = 11;
const ROOMS = 5;
export const REGIONS = ["meadow", "stream", "garden", "bridge", "cave", "market", "castle", "summit"] as const;
export type Region = (typeof REGIONS)[number];
export const DIFFICULTIES = [0, 1, 2] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DIRECTIONS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
export type Direction = keyof typeof DIRECTIONS;

export interface Gate {
  cell: number;
  prompt: Text;
  /** Four answers as written ("12", "3/4", "2,5", "10⁴"), one right. */
  choices: string[];
  answer: string;
  hint: Text;
  explanation: Text;
}
export interface Maze {
  walkable: Set<number>;
  /** The way from the entrance to the exit, cell by cell. */
  route: number[];
  entrance: number;
  exit: number;
  gates: Gate[];
}

/** Gates per region: 3, 3, 4, 4, 5, 5, 6, 6. */
export const gateCount = (region: number) => 3 + Math.floor(region / 2);
const roomCell = (room: number) => (1 + Math.floor(room / ROOMS) * 2) * WIDTH + 1 + (room % ROOMS) * 2;

/** The grade the gates are written for: the profile's, 1 to 8. */
export function gameGrade(profileGrade: number | null | undefined): number {
  return Math.min(8, Math.max(1, Math.round(profileGrade ?? 1)));
}

/** The maze of a seed; with a grade (v2) its gates are that grade's word problems, else the old questions. */
export function generate(seed: number, region: number, difficulty: Difficulty, grade?: number): Maze {
  const r = createRandom(mixSeed(seed, region, difficulty));
  const n = ROOMS * ROOMS;
  const links: number[][] = Array.from({ length: n }, () => []);
  const visited = new Array<boolean>(n).fill(false);
  const carve = (node: number) => {
    visited[node] = true;
    const row = Math.floor(node / ROOMS);
    const col = node % ROOMS;
    const next = [row > 0 && node - ROOMS, row < ROOMS - 1 && node + ROOMS, col > 0 && node - 1, col < ROOMS - 1 && node + 1].filter(
      (x): x is number => x !== false,
    );
    for (const m of r.shuffle(next)) {
      if (visited[m]) continue;
      links[node].push(m);
      links[m].push(node);
      carve(m);
    }
  };
  carve(0);

  const parent = new Array<number>(n).fill(-1);
  const depth = new Array<number>(n).fill(0);
  const seen = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const at = queue.shift()!;
    for (const m of links[at]) {
      if (seen.has(m)) continue;
      seen.add(m);
      parent[m] = at;
      depth[m] = depth[at] + 1;
      queue.push(m);
    }
  }
  let farthest = 1;
  for (let i = 2; i < n; i++) if (depth[i] > depth[farthest]) farthest = i;
  const rooms: number[] = [];
  for (let at = farthest; at >= 0; at = parent[at]) rooms.unshift(at);

  const walkable = new Set<number>();
  for (let i = 0; i < n; i++) {
    walkable.add(roomCell(i));
    for (const m of links[i]) walkable.add((roomCell(i) + roomCell(m)) / 2);
  }
  const route: number[] = [];
  rooms.forEach((room, i) => {
    const cell = roomCell(room);
    if (i > 0) route.push((route[route.length - 1] + cell) / 2);
    route.push(cell);
  });

  // A perfect maze from a corner has its farthest room at least 8 rooms away: always 7 rooms between for 6 gates.
  const between = rooms.slice(1, -1);
  const count = gateCount(region);
  const cells = Array.from({ length: count }, (_, i) => roomCell(between[Math.floor(((i + 1) * between.length) / (count + 1))]));
  const gates = grade === undefined ? cells.map((cell, i) => question(cell, region, difficulty, i, r)) : problems(cells, seed, region, difficulty, grade);
  return { walkable, route, entrance: roomCell(0), exit: roomCell(farthest), gates };
}

const problemKey = (p: Problem) => `${p.id}|${JSON.stringify(p.vars)}`;

/**
 * A maze's word problems: each gate from its own seed, so a gate never depends on another's draws; a problem met at an
 * earlier gate of the maze is drawn again. At the summit the kinds come one of each, in an order of the seed's.
 */
function problems(cells: number[], seed: number, region: number, difficulty: Difficulty, grade: number): Gate[] {
  const order = createRandom(mixSeed(seed, region, difficulty, grade, 0x5a)).shuffle(Array.from({ length: FAMILIES }, (_, i) => i));
  const seen = new Set<string>();
  return cells.map((cell, gate) => {
    const make = maker(grade, familyOf(region, gate, order));
    let best: { p: Problem; r: Random } | undefined;
    for (let k = 0; k < 40; k++) {
      const r = createRandom(mixSeed(seed, region, difficulty, grade, gate, k));
      const p = make(r, difficulty);
      const fine = p.wrong.length >= 3 && !p.wrong.slice(0, 3).includes(p.answer);
      if (fine && !seen.has(problemKey(p))) {
        best = { p, r };
        break;
      }
      if (fine && !best) best = { p, r };
    }
    const { p, r } = best ?? { r: createRandom(mixSeed(seed, gate)), p: make(createRandom(mixSeed(seed, gate)), difficulty) };
    seen.add(problemKey(p));
    const key = `maze.p.${p.id}`;
    return {
      cell,
      prompt: { key, vars: p.vars },
      choices: r.shuffle([p.answer, ...p.wrong.slice(0, 3)]),
      answer: p.answer,
      hint: { key: `${key}.hint`, vars: p.vars },
      explanation: { key: `${key}.explain`, vars: p.vars },
    };
  });
}

function question(cell: number, region: number, difficulty: Difficulty, gate: number, r: Random): Gate {
  const s = difficulty + 1;
  const mode = region < 6 ? region : region === 6 ? gate % 4 : gate % 6;
  let a: number;
  let b: number;
  let answer: number;
  let prompt: Text;
  if (mode === 0) {
    a = r.int(2, 9 * s + 3);
    b = r.int(2, 8 * s + 3);
    answer = a + b;
    prompt = { key: "q.expr", vars: { e: `${a} + ${b}` } };
  } else if (mode === 1) {
    b = r.int(2, 8 * s + 2);
    a = b + r.int(2, 8 * s + 5);
    answer = a - b;
    prompt = { key: "q.expr", vars: { e: `${a} − ${b}` } };
  } else if (mode === 2) {
    a = r.int(2, 9 * s + 1);
    b = r.int(2, 3 * s + 3);
    answer = a + 3 * b;
    prompt = { key: "q.next", vars: { e: `${a}, ${a + b}, ${a + 2 * b}` } };
  } else if (mode === 3) {
    a = r.int(2, 3 * s + 4);
    b = r.int(2, 3 * s + 4);
    answer = a * b;
    prompt = { key: "q.expr", vars: { e: `${a} × ${b}` } };
  } else if (mode === 4) {
    b = r.int(2, 3 * s + 4);
    const each = r.int(2, 3 * s + 5);
    a = b * each;
    answer = each;
    prompt = { key: "q.expr", vars: { e: `${a} ÷ ${b}` } };
  } else {
    a = r.int(9 * s, 9 * s + 23);
    b = r.int(2, 8 * s + 4);
    answer = a + b;
    prompt = { key: "q.money", vars: { a, b } };
  }
  const vars = { a, b, n: answer };
  const choices = new Set([answer]);
  for (const diff of r.shuffle([1, 2, 3, 5, 7, 10, 11, 15, 20, 30].map((d) => d * (s === 3 ? 2 : 1)))) {
    if (choices.size >= 4) break;
    const wrong = answer + (r.next() < 0.5 ? diff : -diff);
    if (wrong >= 0) choices.add(wrong);
  }
  for (let i = 1; choices.size < 4; i++) choices.add(answer + i * 4);
  const choicesOut = r.shuffle([...choices]).map(formatNumber);
  return { cell, prompt, choices: choicesOut, answer: formatNumber(answer), hint: { key: `hint.${mode}`, vars }, explanation: { key: `explain.${mode}`, vars } };
}

export interface MazeRun {
  seed: number;
  region: number;
  difficulty: Difficulty;
  cell: number;
  /** The open gates, one bit each, in route order. */
  opened: number;
  /** The gate being asked, or -1. */
  pending: number;
  attempts: number;
  errors: number;
  hints: number;
  shownHint: boolean;
  completed: boolean;
  /** Since the 2024 programme: the gates are the grade's word problems. Runs saved before have neither. */
  v?: 2;
  /** The grade the gates are written for (1-8), with v. */
  grade?: number;
  /**
   * A difficulty's endless walk, open once its eight regions are finished (lib/maze/board.ts). The exit of a maze is
   * not the end: once every gate is open and the exit reached, a new maze is carved at the entrance, in the next region
   * (meadow to summit, then round again, so the gates per maze go 3 → 6). A right answer is a gate opened; a wrong one
   * costs a life and the last one ends the walk. The record is the most gates opened.
   */
  endless?: boolean;
  /** Lives left in an endless walk (lib/board.ts ENDLESS_LIVES). */
  lives?: number;
  /** Endless: mazes left through their exit so far; with the seed it carves the maze being walked. */
  mazes?: number;
  /** Endless: gates opened in the mazes already left. */
  cleared?: number;
}

/** The region of the endless walk's `mazes`-th maze. */
const endlessRegion = (mazes: number) => mazes % REGIONS.length;

/** A new run, for the profile's grade; with `profileGrade` left out, the old questions (as runs saved before v2). */
export function begin(seed: number, region: number, difficulty: Difficulty, profileGrade?: number | null): MazeRun {
  const v2 = profileGrade !== undefined ? { v: 2 as const, grade: gameGrade(profileGrade) } : {};
  return {
    seed,
    region,
    difficulty,
    ...v2,
    cell: generate(seed, region, difficulty, v2.grade).entrance,
    opened: 0,
    pending: -1,
    attempts: 0,
    errors: 0,
    hints: 0,
    shownHint: false,
    completed: false,
  };
}

export function beginEndless(seed: number, difficulty: Difficulty, profileGrade?: number | null): MazeRun {
  return { ...begin(seed, endlessRegion(0), difficulty, profileGrade), endless: true, lives: ENDLESS_LIVES, mazes: 0, cleared: 0 };
}

/** The maze being walked: one per run, or in the endless walk a new one after every exit. */
export const mazeOf = (run: MazeRun) =>
  generate(run.endless ? mixSeed(run.seed, run.mazes ?? 0) : run.seed, run.region, run.difficulty, run.v === 2 ? run.grade : undefined);
export const openCount = (mask: number) => {
  let c = 0;
  for (let m = mask; m; m &= m - 1) c++;
  return c;
};
const isOpen = (run: MazeRun, gate: number) => (run.opened & (1 << gate)) !== 0;

/** The cell one step away, or -1 off the grid. */
export function neighbour(cell: number, dir: Direction): number {
  const [dx, dy] = DIRECTIONS[dir];
  const x = (cell % WIDTH) + dx;
  const y = Math.floor(cell / WIDTH) + dy;
  return x < 0 || y < 0 || x >= WIDTH || y >= WIDTH ? -1 : y * WIDTH + x;
}

/** One step. A locked gate stops the child and asks its question; the exit ends the run once every gate is open. */
export function step(run: MazeRun, maze: Maze, dir: Direction): MazeRun {
  if (run.completed || run.pending !== -1) return run;
  const next = neighbour(run.cell, dir);
  if (next < 0 || !maze.walkable.has(next)) return run;
  const gate = maze.gates.findIndex((g) => g.cell === next);
  if (gate >= 0 && !isOpen(run, gate)) return { ...run, pending: gate, shownHint: false };
  const out = next === maze.exit && openCount(run.opened) === maze.gates.length;
  if (out && run.endless) {
    // The next maze starts at the same entrance (every maze is carved from the top-left room).
    const mazes = (run.mazes ?? 0) + 1;
    return { ...run, mazes, cleared: (run.cleared ?? 0) + maze.gates.length, region: endlessRegion(mazes), cell: maze.entrance, opened: 0 };
  }
  return { ...run, cell: next, completed: out };
}

/** Closing the question: the child steps back and can come again. (The Kotlin app's window could not be closed.) */
export const leave = (run: MazeRun): MazeRun => (run.pending === -1 ? run : { ...run, pending: -1, shownHint: false });

export function answer(run: MazeRun, maze: Maze, value: string): MazeRun {
  if (run.pending < 0 || run.completed) return run;
  const gate = maze.gates[run.pending];
  if (!gate || !gate.choices.includes(value)) return run;
  if (value !== gate.answer) {
    const missed = { ...run, attempts: run.attempts + 1, errors: run.errors + 1 };
    if (!run.endless) return missed;
    const lives = (run.lives ?? ENDLESS_LIVES) - 1;
    return lives === 0 ? { ...missed, lives, completed: true, pending: -1, shownHint: false } : { ...missed, lives };
  }
  return { ...run, cell: gate.cell, opened: run.opened | (1 << run.pending), pending: -1, shownHint: false, attempts: run.attempts + 1 };
}

export const hint = (run: MazeRun): MazeRun => (run.pending < 0 || run.shownHint ? run : { ...run, shownHint: true, hints: run.hints + 1 });

/** The next step towards the exit, through gates open or not. */
export function guidance(run: MazeRun, maze: Maze): Direction | null {
  if (run.completed) return null;
  const parent = new Map<number, number>([[run.cell, -1]]);
  const queue = [run.cell];
  while (queue.length) {
    const at = queue.shift()!;
    if (at === maze.exit) break;
    for (const dir of Object.keys(DIRECTIONS) as Direction[]) {
      const next = neighbour(at, dir);
      if (next >= 0 && maze.walkable.has(next) && !parent.has(next)) {
        parent.set(next, at);
        queue.push(next);
      }
    }
  }
  if (!parent.has(maze.exit) || maze.exit === run.cell) return null;
  let at = maze.exit;
  while (parent.get(at) !== run.cell) at = parent.get(at)!;
  return (Object.keys(DIRECTIONS) as Direction[]).find((dir) => neighbour(run.cell, dir) === at) ?? null;
}

/** As the Kotlin app: three with no slip and no hint, two with up to two slips and one hint. */
export function stars(run: MazeRun): number {
  if (!run.completed || run.endless) return 0;
  if (run.errors === 0 && run.hints === 0) return 3;
  return run.errors <= 2 && run.hints <= 1 ? 2 : 1;
}

/** Gates opened in all, in the endless walk: its record. */
export const gatesOpened = (run: MazeRun) => (run.cleared ?? 0) + openCount(run.opened);

export function score(run: MazeRun): number {
  if (run.endless) return gatesOpened(run);
  return Math.max(0, openCount(run.opened) * 125 - run.errors * 12 - run.hints * 20) + (run.completed ? 300 : 0);
}

export function isValid(value: unknown): value is MazeRun {
  if (!value || typeof value !== "object") return false;
  const r = value as MazeRun;
  if (
    !(typeof r.seed === "number" && r.seed > 0) ||
    !(Number.isInteger(r.region) && r.region >= 0 && r.region < REGIONS.length) ||
    !DIFFICULTIES.includes(r.difficulty) ||
    !(r.attempts >= 0 && r.errors >= 0 && r.errors <= r.attempts && r.hints >= 0)
  )
    return false;
  if (r.endless === true) {
    const whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
    if (!whole(r.lives) || r.lives > ENDLESS_LIVES || r.completed !== (r.lives === 0) || !whole(r.mazes) || !whole(r.cleared)) return false;
    if (r.region !== endlessRegion(r.mazes)) return false;
  } else if (r.endless !== undefined) return false;
  if (r.v === 2) {
    if (!(Number.isInteger(r.grade) && (r.grade as number) >= 1 && (r.grade as number) <= 8)) return false;
  } else if (r.v !== undefined || r.grade !== undefined) return false;
  const maze = mazeOf(r);
  const all = (1 << maze.gates.length) - 1;
  if ((r.opened & ~all) !== 0 || !maze.walkable.has(r.cell)) return false;
  if (r.pending !== -1 && !(r.pending >= 0 && r.pending < maze.gates.length && !isOpen(r, r.pending))) return false;
  if (r.completed) return r.pending === -1 && (r.endless === true || (r.cell === maze.exit && r.opened === all));
  return true;
}

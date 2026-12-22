import { formatNumber } from "../operations/curriculum";
import type { Random } from "../random";
import {
  corners,
  cornerAngle,
  isCurved,
  QUADS,
  sidesOf,
  SOLID_FACTS,
  SYMMETRY,
  TRIANGLES,
  triangleKind,
  type ByAngles,
  type BySides,
  type Flat,
  type Pt,
  type QuadFacts,
  type Solid,
} from "./shapes";

/**
 * What each grade's castle asks, after the 2024 programme (Türkiye Yüzyılı Maarif Modeli), a step further by
 * difficulty but never into a later grade's idea. The four rooms keep their ways of answering: the courtyard picks one,
 * the bridge lays stones in order, the mirror tower lights a grid, the crown hall measures.
 *
 * 1. MAT.1.3.1-5: triangle, square, rectangle, circle by their look; congruent objects; directions on a grid.
 * 2. MAT.2.3.1-7: shapes turned or grown stay themselves; circle and disc; solids; symmetric or not; routes.
 * 3. MAT.3.3.1-8: polygons by their sides (regular or not), faces, edges and corners of solids, perimeter, more than one
 *    line of symmetry, completing a figure across a vertical or horizontal line.
 * 4. MAT.4.3.1-9: nets of the cube, triangles by their sides, square and rectangle, perimeter, area in unit squares,
 *    acute, right and obtuse angles, the protractor, symmetry across a line.
 * 5. MAT.5.3-5.4: triangles by their angles, regular polygons, vertical, supplementary and complementary angles, the
 *    angles of a triangle, rectangles from an area or a perimeter.
 * 6. MAT.6.3-6.4: angles at parallel lines (corresponding, alternate), quadrilaterals by sides, angles and diagonals,
 *    angles of polygons, areas of parallelograms and triangles, the circle's length and its arcs (π as 3).
 * 7. MAT.7.3-7.5: reflections, views of cube buildings, medians, bisectors and heights, the areas of the rhombus, the
 *    trapezoid, the disc and its sectors, prisms' volume and surface.
 * 8. MAT.8.3-8.5: the triangle inequality, sides against angles, Pythagoras, nets of solids, the cylinder, translations
 *    and reflections on axes.
 *
 * Texts come out as keys with values (under `geometry.`), never finished sentences.
 */

export interface Text {
  key: string;
  vars?: Record<string, string | number | Text>;
}

export type Tone = "ink" | "gold" | "mint" | "soft" | "rose" | "sky";
/** A drawing, in a 200 × 140 box (a stone's in 100 × 100), y down. */
export type Prim =
  | { p: "poly"; pts: Pt[]; tone?: Tone; open?: boolean; dash?: boolean; fill?: boolean }
  | { p: "line"; a: Pt; b: Pt; tone?: Tone; dash?: boolean; w?: number }
  | { p: "circle"; c: Pt; r: number; tone?: Tone; fill?: boolean; dash?: boolean }
  | { p: "ellipse"; c: Pt; rx: number; ry: number; tone?: Tone; fill?: boolean }
  | { p: "sector"; c: Pt; r: number; from: number; to: number; tone?: Tone }
  | { p: "arc"; c: Pt; a: Pt; b: Pt; r?: number; tone?: Tone }
  | { p: "right"; c: Pt; a: Pt; b: Pt; s?: number }
  | { p: "tick"; a: Pt; b: Pt; n: number }
  | { p: "label"; at: Pt; s: string | Text; tone?: Tone; size?: number }
  | { p: "dot"; at: Pt; tone?: Tone }
  | { p: "grid"; at: Pt; cols: number; rows: number; cell: number; fill?: number[]; dots?: boolean; numbers?: (number | null)[] }
  | { p: "cubes"; at: Pt; size: number; heights: number[][] }
  | { p: "stone"; stone: Stone; at: Pt; size: number };

export type Stone =
  | { k: "flat"; shape: Flat; turn?: number; size?: number; marks?: boolean; diag?: boolean }
  | { k: "solid"; solid: Solid }
  | { k: "angle"; deg: number; turn?: number }
  | { k: "cells"; cols: number; rows: number; cells: number[] }
  | { k: "cevian"; which: Cevian }
  | { k: "figure"; prims: Prim[] }
  | { k: "text"; text: Text };
export type Cevian = "median" | "bisector" | "altitude" | "perpendicular";

/** A bridge slot: the silhouette (a stone drawn as an outline) or what it asks for, and the stones that fit it. */
export interface Slot {
  clue: Stone | Text;
  accept: number[];
}

export interface GridSpec {
  cols: number;
  rows: number;
  /** The pattern or the shape to move, lit in gold and not to be touched. */
  given: number[];
  /** Cells that can't be lit (the pattern's own half). */
  locked: number[];
  /** Lines of symmetry or axes: a vertical line `x` cells from the left, a horizontal one `y` from the top. */
  axes: { x?: number; y?: number };
  marks: { cell: number; s: string }[];
  /** Coordinate axes through the middle (8th grade). */
  coords: boolean;
  rule: { k: "exact"; cells: number[] } | { k: "rect"; area?: number; perimeter?: number };
}

export type Mode = "find" | "build" | "mirror" | "measure";

export interface Spec {
  mode: Mode;
  ask: Text;
  way: Text;
  explain: Text;
  figure?: Prim[];
  options?: Stone[];
  right?: number;
  slots?: Slot[];
  grid?: GridSpec;
  answer?: number;
  max?: number;
  step?: number;
  jump?: number;
  unit?: Text;
}

type Maker = (r: Random, n: number) => Spec;
type Room = "courtyard" | "bridge" | "mirror" | "crown";

const T = (key: string, vars?: Text["vars"]): Text => (vars ? { key, vars } : { key });
export const textId = (x: unknown) => JSON.stringify(x);
const num = (n: number) => formatNumber(n);
const pick = <X>(r: Random, items: readonly X[]): X => items[r.int(0, items.length)];
const shapeT = (s: Flat) => T(`shape.${s}`);
const solidT = (s: Solid) => T(`solid.${s}`);
const F = (shape: Flat, o: Omit<Extract<Stone, { k: "flat" }>, "k" | "shape"> = {}): Stone => ({ k: "flat", shape, ...o });
const S = (solid: Solid): Stone => ({ k: "solid", solid });
const turnOf = (r: Random) => pick(r, [0, 20, 45, 70, 90, 135, 160, 200, 250, 300]);
const sizeOf = (r: Random) => pick(r, [0.62, 0.75, 0.88, 1]);
const unit = (u: string) => T(`u.${u}`);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Choices: the right one and the first different wrong ones, shuffled. */
function choose(r: Random, right: Stone, wrongs: Stone[], count: number) {
  const seen = new Set([textId(right)]);
  const out: Stone[] = [];
  for (const w of wrongs) {
    const id = textId(w);
    if (out.length < count - 1 && !seen.has(id)) {
      seen.add(id);
      out.push(w);
    }
  }
  const options = r.shuffle([right, ...out]);
  return { options, right: options.findIndex((o) => textId(o) === textId(right)) };
}
function findSpec(r: Random, right: Stone, wrongs: Stone[], ask: Text, way: Text, explain: Text, count = 4, figure?: Prim[]): Spec {
  return { mode: "find", ask, way, explain, figure, ...choose(r, right, wrongs, count) };
}
/** A bridge: each clue's stones are the options it `fits`. */
function buildSpec(r: Random, options: Stone[], clues: (Stone | Text)[], fits: (clue: number, option: Stone) => boolean, ask: Text, way: Text, explain: Text): Spec {
  const shown = r.shuffle(options);
  return { mode: "build", ask, way, explain, options: shown, slots: clues.map((clue, i) => ({ clue, accept: shown.flatMap((o, j) => (fits(i, o) ? [j] : [])) })) };
}
function measureSpec(answer: number, u: Text, ask: Text, way: Text, explain: Text, figure: Prim[], step = 1, jump?: number): Spec {
  // An angle up to a straight one is read on a meter that stops at 180°.
  const max = u.key === "u.deg" && answer <= 180 ? 180 : Math.max(answer + 10, Math.ceil((answer * 1.6) / 10) * 10);
  return { mode: "measure", ask, way, explain, figure, answer, max, step, jump: jump ?? (max > 400 ? 50 : max > 120 ? 10 : 5), unit: u };
}

// ─── drawing helpers ─────────────────────────────────────────────────────────────────────────────────────────────

const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const mul = (a: Pt, k: number): Pt => [a[0] * k, a[1] * k];
const len = (a: Pt) => Math.hypot(a[0], a[1]);
const norm = (a: Pt): Pt => mul(a, 1 / (len(a) || 1));
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const centroid = (pts: Pt[]): Pt => mul(pts.reduce(add, [0, 0]), 1 / pts.length);

/** Points scaled into a box, keeping their shape, centred. */
function fit(pts: Pt[], box = { x: 34, y: 16, w: 132, h: 100 }): Pt[] {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) || 1;
  const h = Math.max(...ys) - Math.min(...ys) || 1;
  const k = Math.min(box.w / w, box.h / h);
  const ox = box.x + (box.w - w * k) / 2 - Math.min(...xs) * k;
  const oy = box.y + (box.h - h * k) / 2 - Math.min(...ys) * k;
  return pts.map(([x, y]) => [ox + x * k, oy + y * k]);
}
/** Labels on the sides of a polygon, pushed out from its middle; null leaves a side bare. */
function sideLabels(pts: Pt[], labels: (string | null)[], size = 11): Prim[] {
  const c = centroid(pts);
  return labels.flatMap((s, i) => {
    if (s === null) return [];
    const m = mid(pts[i], pts[(i + 1) % pts.length]);
    return [{ p: "label" as const, at: add(m, mul(norm(sub(m, c)), 11)), s, size }];
  });
}
/** An angle's mark and its label inside it. */
function angleMark(v: Pt, a: Pt, b: Pt, s: string | null, r = 15): Prim[] {
  const dir = norm(add(norm(sub(a, v)), norm(sub(b, v))));
  const marks: Prim[] = [{ p: "arc", c: v, a, b, r }];
  return s === null ? marks : [...marks, { p: "label", at: add(v, mul(dir, r + 11)), s, tone: "gold" }];
}
const poly = (pts: Pt[], o: Partial<Extract<Prim, { p: "poly" }>> = {}): Prim => ({ p: "poly", pts, fill: true, ...o });
const label = (at: Pt, s: string | Text, o: Partial<Extract<Prim, { p: "label" }>> = {}): Prim => ({ p: "label", at, s, ...o });
const cm = (n: number) => `${num(n)} cm`;

/** A rectangle w × h drawn to scale, its sides labelled (or "?"). */
function rectFig(w: number, h: number, labels: { bottom?: string; right?: string; top?: string; left?: string }, grid = false): Prim[] {
  const k = Math.min(120 / w, 84 / h);
  const x = 100 - (w * k) / 2;
  const y = 64 - (h * k) / 2;
  const pts: Pt[] = [[x, y], [x + w * k, y], [x + w * k, y + h * k], [x, y + h * k]];
  const out: Prim[] = [poly(pts)];
  if (grid) out.push({ p: "grid", at: [x, y], cols: w, rows: h, cell: k });
  out.push(...sideLabels(pts, [labels.top ?? null, labels.right ?? null, labels.bottom ?? null, labels.left ?? null]));
  return out;
}

// ─── grid helpers ────────────────────────────────────────────────────────────────────────────────────────────────

const cellAt = (cols: number, c: number, row: number) => row * cols + c;
/** A connected group of `n` cells inside columns [c0, c1) and rows [r0, r1). */
function blob(r: Random, cols: number, c0: number, c1: number, r0: number, r1: number, n: number): number[] {
  const inside = (c: number, row: number) => c >= c0 && c < c1 && row >= r0 && row < r1;
  const start: [number, number] = [r.int(c0, c1), r.int(r0, r1)];
  const cells = new Set([cellAt(cols, ...start)]);
  for (let guard = 0; cells.size < n && guard < 400; guard++) {
    const from = [...cells][r.int(0, cells.size)];
    const [c, row] = [from % cols, Math.floor(from / cols)];
    const [dc, dr] = pick(r, [[1, 0], [-1, 0], [0, 1], [0, -1]] as const);
    if (inside(c + dc, row + dr)) cells.add(cellAt(cols, c + dc, row + dr));
  }
  return [...cells].sort((a, b) => a - b);
}
/** `n` cells anywhere in the block, not necessarily touching (a stained-glass pattern). */
function scatter(r: Random, cols: number, c0: number, c1: number, r0: number, r1: number, n: number): number[] {
  const all: number[] = [];
  for (let row = r0; row < r1; row++) for (let c = c0; c < c1; c++) all.push(cellAt(cols, c, row));
  return r.shuffle(all).slice(0, n).sort((a, b) => a - b);
}
const mapCells = (cells: number[], cols: number, f: (c: number, row: number) => [number, number]) =>
  cells.map((x) => {
    const [c, row] = f(x % cols, Math.floor(x / cols));
    return cellAt(cols, c, row);
  }).sort((a, b) => a - b);
const blockCells = (cols: number, c0: number, c1: number, r0: number, r1: number) => {
  const out: number[] = [];
  for (let row = r0; row < r1; row++) for (let c = c0; c < c1; c++) out.push(cellAt(cols, c, row));
  return out;
};
function gridSpec(cols: number, rows: number, o: Partial<GridSpec> & { rule: GridSpec["rule"] }): GridSpec {
  return { cols, rows, given: [], locked: [], axes: {}, marks: [], coords: false, ...o };
}
/** The perimeter of a group of unit cells. */
function cellPerimeter(cells: number[], cols: number) {
  const set = new Set(cells);
  let shared = 0;
  for (const x of cells) {
    if (x % cols < cols - 1 && set.has(x + 1)) shared++;
    if (set.has(x + cols)) shared++;
  }
  return 4 * cells.length - 2 * shared;
}
/** Every rectangle w × h (w ≤ maxW, h ≤ maxH) with this area, or this perimeter. */
/** The rectangles a × b (a ≤ b) that fit on a cols × rows grid, either way round. */
const fits = (a: number, b: number, cols: number, rows: number) => (a <= cols && b <= rows) || (a <= rows && b <= cols);
const rectsOfArea = (area: number, cols: number, rows: number) =>
  Array.from({ length: area }, (_, i) => i + 1)
    .filter((a) => area % a === 0 && a <= area / a && fits(a, area / a, cols, rows))
    .map((a) => `${a} × ${area / a}`);
const rectsOfPerimeter = (p: number, cols: number, rows: number) =>
  Array.from({ length: p / 2 }, (_, i) => i + 1)
    .filter((a) => a <= p / 2 - a && fits(a, p / 2 - a, cols, rows))
    .map((a) => `${a} × ${p / 2 - a}`);

// ─── stones ──────────────────────────────────────────────────────────────────────────────────────────────────────

const BASIC: Flat[] = ["triangle", "square", "rectangle", "circle"];
const REGULAR: Partial<Record<number, Flat>> = { 3: "triangle", 4: "square", 5: "pentagon", 6: "hexagon", 8: "octagon" };
const BY_SIDES: Record<number, Flat[]> = {
  3: ["triangle", "isosceles", "scalene", "rightTri", "obtuseTri"],
  4: ["square", "rectangle", "rhombus", "parallelogram", "trapezoid", "irrQuad", "rightTrapezoid"],
  5: ["pentagon", "irrPentagon"],
  6: ["hexagon", "irrHexagon"],
  8: ["octagon", "irrOctagon"],
};
// Shapes whose line of symmetry a young child can see (not the right isosceles triangle's slanted one).
const SYMMETRIC: Flat[] = ["square", "rectangle", "isosceles", "circle", "trapezoid", "triangle", "irrOctagon"];
const ASYMMETRIC: Flat[] = ["scalene", "rightTri", "parallelogram", "irrQuad", "rightTrapezoid", "obtuseTri", "irrPentagon", "irrHexagon"];
const sidesKind = (s: Flat): BySides => triangleKind(corners(s)).sides;
const anglesKind = (s: Flat): ByAngles => triangleKind(corners(s)).angles;
const QUAD_LIST = Object.keys(QUADS) as Flat[];
const PRIMARY_SOLIDS: Solid[] = ["cube", "squarePrism", "rectPrism", "triPrism", "cylinder", "sphere"];

/** A scene of `n` stones, set out on a 4 × 3 board (no two on one spot). */
function scene(r: Random, stones: Stone[]): Prim[] {
  const spots = r.shuffle(Array.from({ length: 12 }, (_, i) => i)).slice(0, stones.length);
  return stones.map((stone, i) => ({ p: "stone" as const, stone, at: [16 + (spots[i] % 4) * 44, 6 + Math.floor(spots[i] / 4) * 44] as Pt, size: 40 }));
}

// ─── the courtyard: find the one ─────────────────────────────────────────────────────────────────────────────────

const courtyard: Maker[][] = [
  // 1: by name, by what it has, the odd one out.
  [
    (r) => {
      const target = pick(r, BASIC);
      return findSpec(r, F(target), r.shuffle(BASIC.filter((s) => s !== target)).map((s) => F(s)), T("ask.findName", { shape: shapeT(target) }), T(`fact.${target}`), T(`explain.look.${target}`), 3);
    },
    (r) => {
      const target = pick(r, BASIC);
      return findSpec(r, F(target, { turn: turnOf(r), size: sizeOf(r) }), BASIC.filter((s) => s !== target).map((s) => F(s, { turn: turnOf(r), size: sizeOf(r) })), T(`ask.prop.${target}`), T(`fact.${target}`), T(`explain.look.${target}`));
    },
    (r) => {
      const [a, b] = pick(r, [["square", "rectangle"], ["rectangle", "square"], ["triangle", "square"], ["circle", "square"], ["square", "triangle"], ["rectangle", "triangle"], ["triangle", "circle"]] as const);
      const odd = F(b, { turn: turnOf(r), size: sizeOf(r) });
      // Three of a kind, each its own size and turn, so none is the same stone twice.
      const sizes = r.shuffle([0.62, 0.8, 1]);
      const turns = r.shuffle([0, 30, 60, 90, 135, 200]);
      const same = [0, 1, 2].map((i) => F(a, { turn: turns[i], size: sizes[i] }));
      // The three of a kind are different from one another (turned or grown), only the odd one differs in shape.
      return { mode: "find", ask: T("ask.odd"), way: T("way.odd"), explain: T("explain.odd", { a: shapeT(a), b: shapeT(b) }), ...(() => {
        const options = r.shuffle([odd, ...same]);
        return { options, right: options.indexOf(odd) };
      })() };
    },
  ],
  // 2: turned and grown (and circle against disc), solids, symmetric or not.
  [
    (r) => {
      const target = pick(r, [...BASIC, "disc"] as Flat[]);
      const others: Flat[] = target === "circle" ? ["disc", "square", "triangle", "rectangle"] : target === "disc" ? ["circle", "square", "triangle", "rectangle"] : [...BASIC, "disc"].filter((s) => s !== target) as Flat[];
      return findSpec(r, F(target, { turn: turnOf(r), size: sizeOf(r) }), r.shuffle(others).map((s) => F(s, { turn: turnOf(r), size: sizeOf(r) })), T("ask.findName", { shape: shapeT(target) }), target === "circle" || target === "disc" ? T("way.circleDisc") : T("way.turned"), T(`explain.look.${target}`));
    },
    (r) => {
      const target = pick(r, PRIMARY_SOLIDS);
      return findSpec(r, S(target), r.shuffle(PRIMARY_SOLIDS.filter((s) => s !== target)).map(S), T("ask.findSolid", { solid: solidT(target) }), T(`solidFact.${target}`), T(`solidFact.${target}`));
    },
    (r, n) => {
      const symmetric = n % 2 === 0;
      const right = pick(r, symmetric ? SYMMETRIC : ASYMMETRIC);
      const wrongs = r.shuffle(symmetric ? ASYMMETRIC : SYMMETRIC).map((s) => F(s));
      return findSpec(r, F(right), wrongs, T(symmetric ? "ask.symmetric" : "ask.notSymmetric"), T("way.fold"), T(symmetric ? "explain.symmetric" : "explain.notSymmetric", { shape: shapeT(right) }));
    },
  ],
  // 3: polygons by their sides (regular or not), lines of symmetry, solids by faces, edges and corners.
  [
    (r) => {
      const n = pick(r, [3, 4, 5, 6, 8]);
      const right = pick(r, BY_SIDES[n]);
      const wrongs = r.shuffle([3, 4, 5, 6, 8].filter((k) => k !== n)).map((k) => F(pick(r, BY_SIDES[k]), { turn: turnOf(r) }));
      return findSpec(r, F(right, { turn: turnOf(r) }), wrongs, T("ask.findSides", { n }), T("way.countSides"), T("explain.polySides", { n, name: T(`polygon.${n}`) }));
    },
    (r, n) => {
      const many = n % 2 === 0;
      const right = many ? pick(r, ["square", "rectangle", "disc"] as Flat[]) : pick(r, ASYMMETRIC);
      const wrongs = many ? r.shuffle(["isosceles", "trapezoid", "scalene", "parallelogram", "irrOctagon"] as Flat[]) : r.shuffle(["square", "rectangle", "isosceles", "trapezoid", "disc", "triangle"] as Flat[]);
      return findSpec(r, F(right), wrongs.map((s) => F(s)), T(many ? "ask.manyLines" : "ask.noLine"), T("way.fold"), T(many ? "explain.manyLines" : "explain.noLine", { shape: shapeT(right), n: SYMMETRY[right] === Infinity ? T("countless") : SYMMETRY[right] }));
    },
    (r) => {
      const target = pick(r, ["cube", "squarePrism", "rectPrism", "triPrism", "cylinder", "sphere"] as Solid[]);
      const wrongs = r.shuffle(PRIMARY_SOLIDS.filter((s) => s !== target && !(target === "cube" && s === "squarePrism") && !(target === "squarePrism" && s === "cube")));
      return findSpec(r, S(target), wrongs.map(S), T(`ask.solidDesc.${target}`), T("way.solid"), T("explain.solid", { solid: solidT(target), ...SOLID_FACTS[target] }));
    },
  ],
  // 4: triangles by their sides, angles by their kind, nets of the cube.
  [
    (r) => {
      const kind = pick(r, ["equilateral", "isosceles", "scalene"] as BySides[]);
      const pool = TRIANGLES.filter((s) => sidesKind(s) === kind);
      const others = TRIANGLES.filter((s) => sidesKind(s) !== kind);
      return findSpec(r, F(pick(r, pool), { turn: turnOf(r), marks: true }), r.shuffle(others).map((s) => F(s, { turn: turnOf(r), marks: true })), T("ask.findTriSides", { kind: T(`triSides.${kind}`) }), T("way.ticks"), T(`explain.triSides.${kind}`));
    },
    (r) => {
      const kind = pick(r, ["acute", "right", "obtuse"] as ByAngles[]);
      const deg = (k: ByAngles) => (k === "right" ? 90 : k === "acute" ? 5 * r.int(4, 16) : 5 * r.int(22, 34));
      const others = r.shuffle((["acute", "right", "obtuse", "acute", "obtuse"] as ByAngles[]).filter((k) => k !== kind));
      const right: Stone = { k: "angle", deg: deg(kind), turn: turnOf(r) };
      return findSpec(r, right, others.map((k) => ({ k: "angle", deg: deg(k), turn: turnOf(r) })), T("ask.findAngle", { kind: T(`angleKind.${kind}`) }), T("way.rightAngle"), T(`explain.angleKind.${kind}`, { n: (right as { deg: number }).deg }));
    },
    (r, n) => {
      const valid = n % 2 === 0;
      const net = (cells: Pt[]) => turnNet(r, cells);
      const right = net(valid ? pick(r, CUBE_NETS) : pick(r, NOT_NETS));
      const wrongs = r.shuffle(valid ? NOT_NETS : CUBE_NETS).map(net);
      return findSpec(r, right, wrongs, T(valid ? "ask.cubeNet" : "ask.notCubeNet"), T("way.net"), T(valid ? "explain.cubeNet" : "explain.notCubeNet"));
    },
  ],
  // 5: triangles by their angles, regular polygons, angles where two lines cross.
  [
    (r) => {
      const kind = pick(r, ["acute", "right", "obtuse"] as ByAngles[]);
      const pool = TRIANGLES.filter((s) => anglesKind(s) === kind);
      const others = TRIANGLES.filter((s) => anglesKind(s) !== kind);
      return findSpec(r, F(pick(r, pool), { turn: turnOf(r), marks: true }), r.shuffle(others).map((s) => F(s, { turn: turnOf(r), marks: true })), T("ask.findTriAngles", { kind: T(`triAngles.${kind}`) }), T("way.triAngles"), T(`explain.triAngles.${kind}`));
    },
    (r) => {
      const n = pick(r, [3, 4, 5, 6, 8]);
      const right = REGULAR[n]!;
      const irregular = BY_SIDES[n].filter((s) => s !== right);
      const wrongs = [...r.shuffle(irregular).slice(0, 2), ...r.shuffle([3, 4, 5, 6, 8].filter((k) => k !== n)).map((k) => REGULAR[k]!)];
      return findSpec(r, F(right, { turn: turnOf(r) }), wrongs.map((s) => F(s, { turn: turnOf(r) })), T("ask.findRegular", { name: T(`polygon.${n}`) }), T("way.regular"), T("explain.regular", { name: T(`polygon.${n}`) }));
    },
    (r, n) => {
      const theta = 5 * r.int(6, 17);
      const fig = crossFig(theta, n % 3 === 2);
      if (n % 3 === 2) {
        // Complementary: a right angle split by a ray.
        const a = 90 - theta;
        return findSpec(r, { k: "text", text: T("deg", { a }) }, [theta, 180 - theta, 90 + theta].map((x) => ({ k: "text" as const, text: T("deg", { a: x }) })), T("ask.complement", { a: theta }), T("way.complement"), T("explain.complement", { a: theta, b: a }), 4, fig);
      }
      const ask = pick(r, ["c", "b", "d"]);
      const value = ask === "c" ? theta : 180 - theta;
      fig.splice(0, fig.length, ...crossFig(theta, false, ask));
      return findSpec(
        r,
        { k: "text", text: T("deg", { a: value }) },
        [ask === "c" ? 180 - theta : theta, 90 - theta, 360 - theta].map((x) => ({ k: "text" as const, text: T("deg", { a: x }) })),
        T("ask.crossAngle", { x: ask, a: theta }),
        T(ask === "c" ? "way.vertical" : "way.supplement"),
        T(ask === "c" ? "explain.vertical" : "explain.supplement", { a: theta, b: value }),
        4,
        fig,
      );
    },
  ],
  // 6: quadrilaterals by sides and angles, angles at parallel lines, quadrilaterals by their diagonals.
  [
    (r) => quadFind(r, "sides"),
    (r) => {
      const theta = 5 * r.int(8, 15);
      const kind = pick(r, ["corresponding", "alternateIn", "alternateOut"] as const);
      const pairs = { corresponding: [[1, 5], [2, 6], [3, 7], [4, 8]], alternateIn: [[3, 5], [4, 6]], alternateOut: [[1, 7], [2, 8]] }[kind];
      const [a, b] = pick(r, pairs);
      const [from, to] = r.int(0, 2) === 0 ? [a, b] : [b, a];
      const wrongs = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8].filter((k) => k !== from && k !== to)).map((k) => ({ k: "text" as const, text: T("angleNo", { n: k }) }));
      return findSpec(r, { k: "text", text: T("angleNo", { n: to }) }, wrongs, T(`ask.pair.${kind}`, { n: from }), T(`way.pair.${kind}`), T(`explain.pair.${kind}`, { a: from, b: to }), 4, parallelFig(theta, {}, true));
    },
    (r) => quadFind(r, "diagonals"),
  ],
  // 7: medians, bisectors and heights; views of a cube building; reflections.
  [
    (r, n) => {
      const all: Cevian[] = ["median", "bisector", "altitude", "perpendicular"];
      const which = pick(r, all);
      const others = r.shuffle(all.filter((c) => c !== which));
      const way = T(`way.cevian.${which}`);
      const explain = T(`explain.cevian.${which}`);
      // By name to the drawing, or from the drawing to its name.
      if (n % 2 === 0) return findSpec(r, { k: "cevian", which }, others.map((c) => ({ k: "cevian" as const, which: c })), T("ask.findCevian", { name: T(`cevian.${which}`) }), way, explain);
      const named = (c: Cevian): Stone => ({ k: "text", text: T(`cevian.${c}`) });
      return findSpec(r, named(which), others.map(named), T("ask.nameCevian"), way, explain, 4, bigStone({ k: "cevian", which }));
    },
    (r, n) => {
      for (;;) {
        const heights = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => (r.int(0, 4) === 0 ? 0 : r.int(1, 4))));
        if (heights.flat().filter((h) => h > 0).length < 5) continue;
        const views = cubeViews(heights);
        const ask = n % 2 === 0 ? "front" : "right";
        const right = views[ask];
        const wrongs = [ask === "front" ? views.right : views.front, views.top, views.back].filter((v) => textId(v) !== textId(right));
        if (new Set([right, ...wrongs].map(textId)).size < 4) continue;
        const fig: Prim[] = [{ p: "cubes", at: [100, 108], size: 15, heights }, { p: "label", at: [100, 132], s: "↑", tone: "gold" }];
        return findSpec(r, right, wrongs, T(`ask.view.${ask}`), T("way.view"), T(`explain.view.${ask}`), 4, fig);
      }
    },
    (r) => {
      for (;;) {
        const cells = blob(r, 4, 0, 4, 0, 4, r.int(4, 7));
        const vertical = r.int(0, 2) === 0;
        const flipV = mapCells(cells, 4, (c, row) => [3 - c, row]);
        const flipH = mapCells(cells, 4, (c, row) => [c, 3 - row]);
        const turned = mapCells(cells, 4, (c, row) => [3 - c, 3 - row]);
        const right = vertical ? flipV : flipH;
        const options = [right, vertical ? flipH : flipV, turned, cells];
        if (new Set(options.map(textId)).size < 4) continue;
        const stone = (c: number[]): Stone => ({ k: "cells", cols: 4, rows: 4, cells: c });
        const fig: Prim[] = [{ p: "grid", at: [64, 34], cols: 4, rows: 4, cell: 18, fill: cells }, vertical ? { p: "line", a: [140, 26], b: [140, 114], tone: "gold", dash: true, w: 2.5 } : { p: "line", a: [56, 110], b: [144, 110], tone: "gold", dash: true, w: 2.5 }];
        if (!vertical) fig[0] = { p: "grid", at: [64, 30], cols: 4, rows: 4, cell: 18, fill: cells };
        return findSpec(r, stone(right), options.slice(1).map(stone), T(vertical ? "ask.reflectV" : "ask.reflectH"), T("way.reflect"), T("explain.reflect"), 4, fig);
      }
    },
  ],
  // 8: the triangle inequality, the longest side against the biggest angle, nets of solids.
  [
    (r, n) => {
      const can = n % 2 === 0;
      const triple = (ok: boolean) => {
        for (;;) {
          const a = r.int(2, 12);
          const b = r.int(a, 14);
          const c = ok ? r.int(b, a + b) : r.int(a + b, a + b + 5);
          if (ok ? c > b - a && c < a + b && c >= b : c >= a + b) return r.shuffle([a, b, c]);
        }
      };
      const show = (t: number[]): Stone => ({ k: "text", text: T("triple", { a: t[0], b: t[1], c: t[2] }) });
      const right = triple(can);
      return findSpec(r, show(right), [0, 1, 2].map(() => show(triple(!can))), T(can ? "ask.canTriangle" : "ask.cannotTriangle"), T("way.inequality"), T(can ? "explain.canTriangle" : "explain.cannotTriangle", { list: right.join(", ") }));
    },
    (r, n) => {
      for (;;) {
        const A = 5 * r.int(6, 20);
        const B = 5 * r.int(6, 20);
        const C = 180 - A - B;
        if (C < 25 || new Set([A, B, C]).size < 3 || Math.abs(A - B) < 10 || Math.abs(B - C) < 10 || Math.abs(A - C) < 10) continue;
        const longest = n % 2 === 0;
        const opposite: Record<string, string> = { A: "BC", B: "AC", C: "AB" };
        const angles = { A, B, C };
        const at = (Object.keys(angles) as ("A" | "B" | "C")[]).sort((x, y) => (longest ? angles[y] - angles[x] : angles[x] - angles[y]))[0];
        const right = opposite[at];
        const sides = ["AB", "BC", "AC"];
        return findSpec(
          r,
          { k: "text", text: T("segment", { s: right }) },
          sides.filter((s) => s !== right).map((s) => ({ k: "text" as const, text: T("segment", { s }) })),
          T(longest ? "ask.longest" : "ask.shortest"),
          T("way.sideAngle"),
          T(longest ? "explain.longest" : "explain.shortest", { v: at, a: angles[at], s: right, c: C }),
          3,
          triangleFromAngles(A, B, true),
        );
      }
    },
    (r) => {
      const target = pick(r, ["cube", "triPrism", "pyramid", "cylinder", "cone"] as Solid[]);
      const wrongs = r.shuffle((["cube", "triPrism", "pyramid", "cylinder", "cone", "rectPrism"] as Solid[]).filter((s) => s !== target)).map(S);
      return findSpec(r, S(target), wrongs, T("ask.whichNet"), T("way.netFaces"), T(`explain.net.${target}`), 4, netFig(target, r));
    },
  ],
];

function quadFind(r: Random, by: "sides" | "diagonals"): Spec {
  const pool: Flat[] = ["square", "rectangle", "rhombus", "parallelogram", "trapezoid"];
  const target = pick(r, pool);
  const others = r.shuffle(pool.filter((s) => s !== target));
  const diag = by === "diagonals";
  return findSpec(r, F(target, { turn: pick(r, [0, 15, 30, 345]), diag, marks: !diag }), others.map((s) => F(s, { turn: pick(r, [0, 15, 30, 345]), diag, marks: !diag })), T(`ask.quad.${by}.${target}`), T(diag ? "way.diagonals" : "way.quadSides"), T(`explain.quad.${target}`));
}

/** Two lines crossing at the middle, the angles a, b, c, d round it (a given); or a right angle split by a ray. */
function crossFig(theta: number, rightSplit: boolean, asked = ""): Prim[] {
  const o: Pt = [100, 74];
  const ray = (deg: number, l = 70): Pt => [o[0] + Math.cos((deg * Math.PI) / 180) * l, o[1] - Math.sin((deg * Math.PI) / 180) * l];
  if (rightSplit) {
    return [
      { p: "line", a: o, b: ray(0, 80), w: 3 },
      { p: "line", a: o, b: ray(90, 64), w: 3 },
      { p: "line", a: o, b: ray(theta, 74), tone: "mint", w: 3 },
      { p: "right", c: o, a: ray(0), b: ray(90), s: 9 },
      ...angleMark(o, ray(0), ray(theta), `${theta}°`, 22),
      ...angleMark(o, ray(theta), ray(90), "x", 30),
      { p: "dot", at: o },
    ];
  }
  return [
    { p: "line", a: ray(180, 88), b: ray(0, 88), w: 3 },
    { p: "line", a: ray(180 + theta, 72), b: ray(theta, 72), w: 3, tone: "mint" },
    // The given angle and the asked one get their arcs; the other two only their names.
    ...(["a", "b", "c", "d"] as const).flatMap((name, i) => {
      const [from, to] = [[0, theta], [theta, 180], [180, 180 + theta], [180 + theta, 360]][i];
      if (name === "a" || name === asked) return angleMark(o, ray(from), ray(to), name, name === "a" ? 18 : 24);
      const mid = (from + to) / 2;
      return [label(ray(mid, 30), name, { tone: "gold" })];
    }),
    { p: "dot", at: o },
  ];
}

/**
 * Two parallel lines and a transversal at `theta`, the eight angles numbered (1-4 at the top crossing from the upper
 * right round, 5-8 at the lower); `values` writes degrees or x in some.
 */
function parallelFig(theta: number, values: Partial<Record<number, string>>, numbers: boolean): Prim[] {
  const P: Pt = [112, 44];
  const run = 58 / Math.tan((theta * Math.PI) / 180);
  const Q: Pt = [P[0] - run, 102];
  const d = norm([run, -58]);
  const out: Prim[] = [
    { p: "line", a: [12, 44], b: [188, 44], w: 3 },
    { p: "line", a: [12, 102], b: [188, 102], w: 3 },
    { p: "line", a: add(Q, mul(d, -34)), b: add(P, mul(d, 34)), w: 3, tone: "mint" },
    { p: "label", at: [184, 36], s: "d₁", tone: "soft" },
    { p: "label", at: [184, 94], s: "d₂", tone: "soft" },
  ];
  const rays = (v: Pt): Pt[] => [add(v, [30, 0]), add(v, mul(d, 30)), add(v, [-30, 0]), add(v, mul(d, -30))];
  [P, Q].forEach((v, k) => {
    const rs = rays(v);
    for (let i = 0; i < 4; i++) {
      const n = k * 4 + i + 1;
      const a = rs[i];
      const b = rs[(i + 1) % 4];
      if (values[n]) out.push(...angleMark(v, a, b, values[n]!, 13));
      else if (numbers) out.push(label(add(v, mul(norm(add(norm(sub(a, v)), norm(sub(b, v)))), 15)), String(n), { tone: "gold" }));
    }
  });
  return out;
}

/** A triangle drawn from two of its angles (the third follows), its corners named. */
function triangleFromAngles(A: number, B: number, showAngles: boolean): Prim[] {
  const rad = (x: number) => (x * Math.PI) / 180;
  const a: Pt = [0, 0];
  const b: Pt = [1, 0];
  const t = Math.tan(rad(A));
  const u = Math.tan(rad(B));
  // C on both rays: y = x·tan A from a, y = (1 − x)·tan B from b (y up).
  const cx = u / (t + u);
  const c: Pt = [cx, cx * t];
  const pts = fit([a, b, c].map(([x, y]) => [x, -y] as Pt), { x: 40, y: 18, w: 120, h: 92 });
  const C = 180 - A - B;
  const out: Prim[] = [poly(pts)];
  const name = (p: Pt, s: string) => label(add(p, mul(norm(sub(p, centroid(pts))), 12)), s, { tone: "mint", size: 12 });
  out.push(name(pts[0], "A"), name(pts[1], "B"), name(pts[2], "C"));
  if (showAngles) out.push(...angleMark(pts[0], pts[1], pts[2], `${A}°`, 16), ...angleMark(pts[1], pts[2], pts[0], `${B}°`, 16), ...angleMark(pts[2], pts[0], pts[1], "?", 14));
  void C;
  return out;
}

// ─── cube nets ───────────────────────────────────────────────────────────────────────────────────────────────────

export const CUBE_NETS: Pt[][] = [
  [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2], [3, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]],
];
export const NOT_NETS: Pt[][] = [
  [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [3, 1]],
  [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1]],
  [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [3, 2]],
];
/** A net turned or flipped (it stays a net, or not one), as cells on its own grid. */
function turnNet(r: Random, cells: Pt[]): Stone {
  let pts = cells;
  const k = r.int(0, 4);
  for (let i = 0; i < k; i++) pts = pts.map(([x, y]) => [y, -x] as Pt);
  if (r.int(0, 2)) pts = pts.map(([x, y]) => [-x, y] as Pt);
  const x0 = Math.min(...pts.map((p) => p[0]));
  const y0 = Math.min(...pts.map((p) => p[1]));
  pts = pts.map(([x, y]) => [x - x0, y - y0] as Pt);
  const cols = Math.max(...pts.map((p) => p[0])) + 1;
  const rows = Math.max(...pts.map((p) => p[1])) + 1;
  return { k: "cells", cols, rows, cells: pts.map(([x, y]) => y * cols + x).sort((a, b) => a - b) };
}

/** The views of a building on a 3 × 3 floor (row 0 at the back): as cells, each a column of the view's height. */
function cubeViews(h: number[][]) {
  const top = Math.max(1, ...h.flat());
  const column = (heights: number[]): Stone => {
    const cols = heights.length;
    const cells: number[] = [];
    heights.forEach((height, c) => {
      for (let row = top - height; row < top; row++) cells.push(row * cols + c);
    });
    return { k: "cells", cols, rows: top, cells: cells.sort((a, b) => a - b) };
  };
  const front = [0, 1, 2].map((c) => Math.max(h[0][c], h[1][c], h[2][c]));
  // From the right, the front row is on the left.
  const right = [2, 1, 0].map((row) => Math.max(...h[row]));
  const topCells: number[] = [];
  h.forEach((row, ri) => row.forEach((x, c) => x > 0 && topCells.push(ri * 3 + c)));
  return { front: column(front), right: column(right), back: column([...front].reverse()), top: { k: "cells", cols: 3, rows: 3, cells: topCells } as Stone };
}

/** The net of a solid, drawn (8th grade: MAT.8.4.1). */
function netFig(solid: Solid, r: Random): Prim[] {
  const s = 26;
  if (solid === "cube") {
    const net = turnNet(r, pick(r, CUBE_NETS)) as Extract<Stone, { k: "cells" }>;
    return [{ p: "grid", at: [100 - (net.cols * 22) / 2, 70 - (net.rows * 22) / 2], cols: net.cols, rows: net.rows, cell: 22, fill: net.cells }];
  }
  if (solid === "cylinder")
    return [poly([[38, 46], [162, 46], [162, 94], [38, 94]]), { p: "circle", c: [100, 26], r: 20, fill: true }, { p: "circle", c: [100, 114], r: 20, fill: true }];
  if (solid === "cone") return [{ p: "sector", c: [100, 12], r: 72, from: 238, to: 302 }, { p: "circle", c: [100, 106], r: 21, fill: true }];
  if (solid === "pyramid") {
    const c: Pt = [100, 70];
    const sq: Pt[] = [[c[0] - s, c[1] - s], [c[0] + s, c[1] - s], [c[0] + s, c[1] + s], [c[0] - s, c[1] + s]];
    const tri = (a: Pt, b: Pt): Prim => {
      const m = mid(a, b);
      return poly([a, b, add(m, mul(norm(sub(m, c)), 36))]);
    };
    return [poly(sq), tri(sq[0], sq[1]), tri(sq[1], sq[2]), tri(sq[2], sq[3]), tri(sq[3], sq[0])];
  }
  if (solid === "triPrism") {
    const out: Prim[] = [0, 1, 2].map((i) => poly([[46 + i * 36, 50], [82 + i * 36, 50], [82 + i * 36, 96], [46 + i * 36, 96]]));
    out.push(poly([[82, 50], [118, 50], [100, 19]]), poly([[82, 96], [118, 96], [100, 127]]));
    return out;
  }
  return [];
}

// ─── the bridge: stones in order ─────────────────────────────────────────────────────────────────────────────────

const sameFlat = (a: Stone, shape: Flat) => a.k === "flat" && a.shape === shape;
const bridge: Maker[][] = [
  // 1: silhouettes upright, turned, congruent (shape and size).
  [
    (r) => {
      const clues = r.shuffle(BASIC).slice(0, 2);
      return buildSpec(r, BASIC.map((s) => F(s)), clues.map((s) => F(s)), (i, o) => sameFlat(o, clues[i]), T("ask.build"), T("way.build"), T("explain.build"));
    },
    (r) => {
      const clues = r.shuffle(BASIC).slice(0, 3);
      return buildSpec(r, BASIC.map((s) => F(s)), clues.map((s) => F(s, { turn: turnOf(r) })), (i, o) => sameFlat(o, clues[i]), T("ask.build"), T("way.turned"), T("explain.build"));
    },
    (r) => {
      const kinds = r.shuffle(BASIC).slice(0, 3);
      const options = kinds.flatMap((s) => [F(s, { size: 0.6 }), F(s, { size: 1 })]);
      const clues = [0, 1, 2].map(() => F(pick(r, kinds), { size: pick(r, [0.6, 1]) }));
      return buildSpec(r, options, clues, (i, o) => textId(o) === textId(clues[i]), T("ask.buildSame"), T("way.same"), T("explain.buildSame"));
    },
  ],
  // 2: turned and grown silhouettes, solids, names.
  [
    (r) => {
      const pool: Flat[] = [...BASIC, "disc"];
      const clues = r.shuffle(pool).slice(0, 3);
      return buildSpec(r, pool.map((s) => F(s)), clues.map((s) => F(s, { turn: turnOf(r), size: sizeOf(r) })), (i, o) => sameFlat(o, clues[i]), T("ask.buildTurned"), T("way.turned"), T("explain.buildTurned"));
    },
    (r) => {
      const options = r.shuffle(PRIMARY_SOLIDS).slice(0, 5);
      const clues = r.shuffle(options).slice(0, 3);
      return buildSpec(r, options.map(S), clues.map(S), (i, o) => o.k === "solid" && o.solid === clues[i], T("ask.build"), T("way.solid"), T("explain.build"));
    },
    (r) => {
      const flats = r.shuffle([...BASIC, "disc"] as Flat[]).slice(0, 3);
      const solids = r.shuffle(PRIMARY_SOLIDS).slice(0, 3);
      const options: Stone[] = [...flats.map((s) => F(s)), ...solids.map(S)];
      const names = r.shuffle([...flats.map((s) => ({ s, solid: false })), ...solids.map((s) => ({ s, solid: true }))]).slice(0, 4);
      return buildSpec(
        r,
        options,
        names.map((x) => (x.solid ? solidT(x.s as Solid) : shapeT(x.s as Flat))),
        (i, o) => (names[i].solid ? o.k === "solid" && o.solid === names[i].s : sameFlat(o, names[i].s as Flat)),
        T("ask.buildNames"),
        T("way.names"),
        T("explain.buildNames"),
      );
    },
  ],
  // 3: by the number of sides (regular or not), solids by what they have, lines of symmetry.
  [
    (r) => {
      const counts = r.shuffle([3, 4, 5, 6, 8]).slice(0, 3);
      const options = r.shuffle([...new Set([...counts.map((n) => pick(r, BY_SIDES[n])), ...r.shuffle([3, 4, 5, 6, 8]).slice(0, 2).map((n) => pick(r, BY_SIDES[n]))])]).map((s) => F(s, { turn: turnOf(r) }));
      return buildSpec(r, options, counts.map((n) => T("clue.sides", { n })), (i, o) => o.k === "flat" && sidesOf(o.shape) === counts[i], T("ask.buildClues"), T("way.countSides"), T("explain.buildSides"));
    },
    (r) => {
      const solids: Solid[] = ["cube", "squarePrism", "rectPrism", "triPrism", "cylinder", "sphere"];
      const options = r.shuffle(solids).slice(0, 5);
      const clues = r.shuffle(options).slice(0, 3);
      return buildSpec(r, options.map(S), clues.map((s) => T(`clue.solid.${s}`)), (i, o) => o.k === "solid" && o.solid === clues[i], T("ask.buildClues"), T("way.solid"), T("explain.buildSolids"));
    },
    (r) => {
      const groups: [string, (s: Flat) => boolean, Flat[]][] = [
        ["none", (s) => SYMMETRY[s] === 0, ASYMMETRIC],
        ["one", (s) => SYMMETRY[s] === 1, ["isosceles", "trapezoid", "irrOctagon"]],
        ["many", (s) => SYMMETRY[s] > 1, ["square", "rectangle", "disc", "triangle", "hexagon"]],
      ];
      const order = r.shuffle(groups);
      const options = r.shuffle(groups.flatMap(([, , pool]) => r.shuffle(pool).slice(0, 2))).map((s) => F(s));
      return buildSpec(r, options, order.map(([k]) => T(`clue.lines.${k}`)), (i, o) => o.k === "flat" && order[i][1](o.shape), T("ask.buildClues"), T("way.fold"), T("explain.buildLines"));
    },
  ],
  // 4: triangles by their sides, angles by their kind, square and rectangle.
  [
    (r) => {
      const kinds = r.shuffle(["equilateral", "isosceles", "scalene"] as BySides[]);
      const options = r.shuffle(["triangle", "isosceles", "rightIso", "scalene", "obtuseTri"] as Flat[]).map((s) => F(s, { turn: turnOf(r), marks: true }));
      return buildSpec(r, options, kinds.map((k) => T(`triSides.${k}`)), (i, o) => o.k === "flat" && sidesKind(o.shape) === kinds[i], T("ask.buildClues"), T("way.ticks"), T("explain.buildTriSides"));
    },
    (r) => {
      const kinds = r.shuffle(["acute", "right", "obtuse"] as ByAngles[]);
      const deg = (k: ByAngles) => (k === "right" ? 90 : k === "acute" ? 5 * r.int(4, 16) : 5 * r.int(22, 34));
      const options: Stone[] = (["acute", "right", "obtuse", pick(r, ["acute", "obtuse"])] as ByAngles[]).map((k) => ({ k: "angle", deg: deg(k), turn: turnOf(r) }));
      const kindOf = (d: number): ByAngles => (d < 90 ? "acute" : d === 90 ? "right" : "obtuse");
      return buildSpec(r, options, kinds.map((k) => T(`angleKind.${k}`)), (i, o) => o.k === "angle" && kindOf(o.deg) === kinds[i], T("ask.buildClues"), T("way.rightAngle"), T("explain.buildAngles"));
    },
    (r) => {
      const clues: [string, (s: Flat) => boolean][] = [
        ["fourRight", (s) => s === "square" || s === "rectangle"],
        ["squareOnly", (s) => s === "square"],
        ["rectangleOnly", (s) => s === "rectangle"],
        ["threeEqual", (s) => s === "triangle"],
        ["twoEqual", (s) => s === "isosceles" || s === "rightIso"],
      ];
      const chosen = r.shuffle(clues).slice(0, 3);
      const options = (["square", "rectangle", "triangle", "isosceles", "scalene"] as Flat[]).map((s) => F(s, { marks: true }));
      return buildSpec(r, options, chosen.map(([k]) => T(`clue.g4.${k}`)), (i, o) => o.k === "flat" && chosen[i][1](o.shape), T("ask.buildClues"), T("way.quadSides"), T("explain.buildG4"));
    },
  ],
  // 5: triangles by their angles, regular polygons, triangles by both.
  [
    (r) => {
      const kinds = r.shuffle(["acute", "right", "obtuse"] as ByAngles[]);
      const options = r.shuffle(["acuteTri", "isosceles", "rightTri", "rightIso", "obtuseTri"] as Flat[]).map((s) => F(s, { turn: turnOf(r), marks: true }));
      return buildSpec(r, options, kinds.map((k) => T(`triAngles.${k}`)), (i, o) => o.k === "flat" && anglesKind(o.shape) === kinds[i], T("ask.buildClues"), T("way.triAngles"), T("explain.buildTriAngles"));
    },
    (r) => {
      const ns = r.shuffle([3, 4, 5, 6, 8]).slice(0, 3);
      const wants = ns.map((n) => ({ n, regular: r.int(0, 2) === 0 }));
      const options: Flat[] = [];
      for (const w of wants) options.push(w.regular ? REGULAR[w.n]! : pick(r, BY_SIDES[w.n].filter((s) => s !== REGULAR[w.n])));
      options.push(REGULAR[pick(r, ns)]!, pick(r, BY_SIDES[pick(r, ns)]));
      const isRegular = (s: Flat) => Object.values(REGULAR).includes(s);
      return buildSpec(
        r,
        [...new Set(options)].map((s) => F(s, { turn: turnOf(r) })),
        wants.map((w) => T(w.regular ? "clue.regular" : "clue.irregular", { name: T(`polygon.${w.n}`) })),
        (i, o) => o.k === "flat" && sidesOf(o.shape) === wants[i].n && isRegular(o.shape) === wants[i].regular,
        T("ask.buildClues"),
        T("way.regular"),
        T("explain.buildRegular"),
      );
    },
    (r) => {
      const pool: Flat[] = ["triangle", "isosceles", "rightIso", "rightTri", "obtuseTri", "acuteTri"];
      const options = r.shuffle(pool).slice(0, 5);
      const clues = r.shuffle(options).slice(0, 3);
      const both = (s: Flat) => T("clue.both", { sides: T(`triSidesShort.${sidesKind(s)}`), angles: T(`triAnglesShort.${anglesKind(s)}`) });
      return buildSpec(
        r,
        options.map((s) => F(s, { turn: turnOf(r), marks: true })),
        clues.map(both),
        (i, o) => o.k === "flat" && sidesKind(o.shape) === sidesKind(clues[i]) && anglesKind(o.shape) === anglesKind(clues[i]),
        T("ask.buildClues"),
        T("way.triBoth"),
        T("explain.buildTriBoth"),
      );
    },
  ],
  // 6: quadrilaterals by sides and angles, by parallel sides, by diagonals (a square is a rectangle, a rhombus...).
  [
    (r) => quadBridge(r, ["allEqual", "fourRight", "oppositeEqual", "onePair", "noPair"], false, "way.quadSides"),
    (r) => quadBridge(r, ["twoPairsNoRight", "twoRight", "rightNotEqual", "onePair", "allEqualNoRight"], false, "way.quadBoth"),
    (r) => quadBridge(r, ["bisect", "diagEqual", "diagPerp", "diagEqualPerp", "diagNone"], true, "way.diagonals"),
  ],
  // 7: areas of the rhombus, the trapezoid and the parallelogram; of discs and sectors; volumes of prisms.
  [
    (r) => valueBridge(r, "area", () => areaStone(r), "way.areas"),
    (r) => valueBridge(r, "area", () => discStone(r), "way.discAreas"),
    (r) => valueBridge(r, "volume", () => prismStone(r), "way.volume"),
  ],
  // 8: right, acute or obtuse from the sides; nets to solids; lengths that make a triangle, or not.
  [
    (r) => {
      const kinds = r.shuffle(["right", "acute", "obtuse"] as ByAngles[]);
      const stones = kinds.map((k) => sidedTriangle(r, k));
      const extra = sidedTriangle(r, pick(r, kinds));
      return buildSpec(r, [...stones, extra].map((s) => s.stone), kinds.map((k) => T(`triAngles.${k}`)), (i, o) => [...stones, extra].some((s) => s.stone === o && s.kind === kinds[i]), T("ask.buildClues"), T("way.pythagorasKind"), T("explain.buildPythagoras"));
    },
    (r) => {
      const solids = r.shuffle(["cube", "triPrism", "pyramid", "cylinder", "cone"] as Solid[]);
      const clues = solids.slice(0, 3);
      return buildSpec(r, solids.map(S), clues.map((s) => ({ k: "figure" as const, prims: shrink(netFig(s, r)) })), (i, o) => o.k === "solid" && o.solid === clues[i], T("ask.buildNets"), T("way.netFaces"), T("explain.buildNets"));
    },
    (r) => {
      const kinds = r.shuffle(["none", "right", "obtuse"] as const);
      const make = (k: (typeof kinds)[number]) => {
        if (k === "right") {
          const [a, b, c] = pick(r, [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [9, 12, 15], [7, 24, 25]]);
          return { k, t: [a, b, c] };
        }
        for (;;) {
          const a = r.int(2, 12);
          const b = r.int(a, 14);
          const c = k === "none" ? r.int(a + b, a + b + 4) : r.int(b + 1, a + b);
          if (k === "obtuse" && c * c > a * a + b * b && c < a + b) return { k, t: [a, b, c] };
          if (k === "none") return { k, t: [a, b, c] };
        }
      };
      const items = [...kinds.map(make), make(pick(r, kinds))];
      const stones = items.map((it) => ({ it, stone: { k: "text" as const, text: T("triple", { a: it.t[0], b: it.t[1], c: it.t[2] }) } }));
      return buildSpec(r, stones.map((s) => s.stone), kinds.map((k) => T(`clue.triple.${k}`)), (i, o) => stones.some((s) => s.stone === o && s.it.k === kinds[i]), T("ask.buildClues"), T("way.inequality"), T("explain.buildTriples"));
    },
  ],
];

function quadBridge(r: Random, keys: string[], diag: boolean, way: string): Spec {
  const tests: Record<string, (q: QuadFacts) => boolean> = {
    allEqual: (q) => q.allSidesEqual,
    fourRight: (q) => q.rightAngles === 4,
    oppositeEqual: (q) => q.oppositeEqual,
    onePair: (q) => q.parallelPairs === 1,
    noPair: (q) => q.parallelPairs === 0,
    twoPairsNoRight: (q) => q.parallelPairs === 2 && q.rightAngles === 0,
    twoRight: (q) => q.rightAngles === 2,
    rightNotEqual: (q) => q.rightAngles === 4 && !q.allSidesEqual,
    allEqualNoRight: (q) => q.allSidesEqual && q.rightAngles === 0,
    bisect: (q) => q.diagonalsBisect,
    diagEqual: (q) => q.diagonalsEqual,
    diagPerp: (q) => q.diagonalsPerpendicular,
    diagEqualPerp: (q) => q.diagonalsEqual && q.diagonalsPerpendicular,
    diagNone: (q) => !q.diagonalsEqual && !q.diagonalsBisect && !q.diagonalsPerpendicular,
  };
  const chosen = r.shuffle(keys).slice(0, 3);
  const options = r.shuffle(QUAD_LIST).slice(0, 5);
  // Every clue has a stone that fits.
  for (const k of chosen) if (!options.some((s) => tests[k](QUADS[s]!))) options[options.length - 1] = QUAD_LIST.find((s) => tests[k](QUADS[s]!))!;
  const unique = [...new Set(options)];
  return buildSpec(r, unique.map((s) => F(s, { diag, marks: !diag, turn: pick(r, [0, 15, 345]) })), chosen.map((k) => T(`clue.quad.${k}`)), (i, o) => o.k === "flat" && !!QUADS[o.shape] && tests[chosen[i]](QUADS[o.shape]!), T("ask.buildClues"), T(way), T("explain.buildQuads"));
}

/** Prims made for the 200 × 140 box, fitted into a stone's 100 × 100. */
function shrink(prims: Prim[]): Prim[] {
  // The drawing's own box, fitted into the stone's 100 × 100 with a little margin.
  const pts: Pt[] = prims.flatMap((x): Pt[] => {
    if (x.p === "poly") return x.pts;
    if (x.p === "circle" || x.p === "sector") return [[x.c[0] - x.r, x.c[1] - x.r], [x.c[0] + x.r, x.c[1] + x.r]];
    if (x.p === "grid") return [x.at, [x.at[0] + x.cols * x.cell, x.at[1] + x.rows * x.cell]];
    if (x.p === "line") return [x.a, x.b];
    return [];
  });
  const [x0, x1] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
  const k = 92 / Math.max(x1 - x0, y1 - y0, 1);
  const at = (p: Pt): Pt => [50 + (p[0] - (x0 + x1) / 2) * k, 50 + (p[1] - (y0 + y1) / 2) * k];
  return prims.map((x): Prim => {
    switch (x.p) {
      case "poly":
        return { ...x, pts: x.pts.map(at) };
      case "circle":
        return { ...x, c: at(x.c), r: x.r * k };
      case "sector":
        return { ...x, c: at(x.c), r: x.r * k };
      case "grid":
        return { ...x, at: at(x.at), cell: x.cell * k };
      case "line":
        return { ...x, a: at(x.a), b: at(x.b) };
      default:
        return x;
    }
  });
}

interface Valued {
  stone: Stone;
  value: number;
}
/** Stones with a value each (an area, a volume), slots asking for three of the values. */
function valueBridge(r: Random, what: "area" | "volume", make: () => Valued, way: string): Spec {
  const items: Valued[] = [];
  for (let guard = 0; items.length < 4 && guard < 200; guard++) {
    const it = make();
    if (!items.some((x) => x.value === it.value)) items.push(it);
  }
  const asked = r.shuffle(items).slice(0, 3);
  return buildSpec(
    r,
    items.map((x) => x.stone),
    asked.map((x) => T(what === "area" ? "clue.area" : "clue.volume", { n: num(x.value) })),
    (i, o) => items.find((x) => x.stone === o)?.value === asked[i].value,
    T("ask.buildValues"),
    T(way),
    T(what === "area" ? "explain.buildAreas" : "explain.buildVolumes"),
  );
}
function areaStone(r: Random): Valued {
  const kind = pick(r, ["rhombus", "trapezoid", "parallelogram"] as const);
  if (kind === "rhombus") {
    const e = 2 * r.int(2, 7);
    const f = 2 * r.int(2, 7);
    const pts: Pt[] = [[50, 14], [86, 50], [50, 86], [14, 50]];
    return { value: (e * f) / 2, stone: { k: "figure", prims: [poly(pts), { p: "line", a: pts[0], b: pts[2], dash: true }, { p: "line", a: pts[1], b: pts[3], dash: true }, label([63, 32], `${e}`, { size: 17, tone: "gold" }), label([30, 63], `${f}`, { size: 17, tone: "gold" })] } };
  }
  if (kind === "trapezoid") {
    const a = r.int(3, 9);
    const c = r.int(a + 2, 14);
    const h = 2 * r.int(1, 5);
    const pts: Pt[] = [[30, 24], [70, 24], [92, 76], [8, 76]];
    return { value: ((a + c) * h) / 2, stone: { k: "figure", prims: [poly(pts), { p: "line", a: [30, 24], b: [30, 76], dash: true }, label([50, 12], `${a}`, { size: 17, tone: "gold" }), label([50, 90], `${c}`, { size: 17, tone: "gold" }), label([42, 50], `${h}`, { size: 17, tone: "mint" })] } };
  }
  const b = r.int(3, 11);
  const h = r.int(2, 8);
  const pts: Pt[] = [[30, 22], [92, 22], [70, 74], [8, 74]];
  return { value: b * h, stone: { k: "figure", prims: [poly(pts), { p: "line", a: [30, 22], b: [30, 74], dash: true }, label([40, 89], `${b}`, { size: 17, tone: "gold" }), label([42, 48], `${h}`, { size: 17, tone: "mint" })] } };
}
function discStone(r: Random): Valued {
  const radius = r.int(2, 9);
  if (r.int(0, 2) === 0) return { value: 3 * radius * radius, stone: { k: "figure", prims: [{ p: "circle", c: [50, 50], r: 40, fill: true }, { p: "line", a: [50, 50], b: [90, 50], tone: "gold", w: 2.5 }, label([70, 40], `${radius}`, { size: 18, tone: "gold" })] } };
  const angle = pick(r, [60, 90, 120, 180, 240, 270].filter((a) => (3 * radius * radius * a) % 360 === 0));
  if (angle === undefined) return discStone(r);
  return {
    value: (3 * radius * radius * angle) / 360,
    stone: { k: "figure", prims: [{ p: "circle", c: [50, 42], r: 34, dash: true }, { p: "sector", c: [50, 42], r: 34, from: 0, to: angle }, label([50, 90], `r=${radius} · ${angle}°`, { size: 15, tone: "gold" })] },
  };
}
function prismStone(r: Random): Valued {
  const a = r.int(2, 8);
  const b = r.int(2, 6);
  const c = r.int(2, 7);
  return { value: a * b * c, stone: { k: "figure", prims: [...boxFig([18, 44], 50, 30, 30, 0.5), label([43, 88], `${a}`, { size: 17, tone: "gold" }), label([88, 30], `${b}`, { size: 17, tone: "gold" }), label([8, 59], `${c}`, { size: 17, tone: "gold" })] } };
}
/** A box in cabinet view: front w × h at `at`, depth d drawn up and to the right. */
function boxFig(at: Pt, w: number, h: number, d: number, k = 0.5): Prim[] {
  const [x, y] = at;
  const dx = d * k;
  const dy = -d * k;
  return [
    poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { tone: "sky" }),
    poly([[x, y], [x + dx, y + dy], [x + w + dx, y + dy], [x + w, y]], { tone: "mint" }),
    poly([[x + w, y], [x + w + dx, y + dy], [x + w + dx, y + h + dy], [x + w, y + h]], { tone: "soft" }),
  ];
}
/** A triangle with its sides written, right, acute or obtuse by them (8th grade: Pythagoras). */
function sidedTriangle(r: Random, kind: ByAngles): { kind: ByAngles; stone: Stone } {
  let t: number[];
  for (;;) {
    if (kind === "right") {
      const base = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]]);
      const k = base[0] === 3 ? r.int(1, 4) : 1;
      t = base.map((x) => x * k);
      break;
    }
    const a = r.int(3, 11);
    const b = r.int(a, 13);
    const c = r.int(b, a + b);
    const d = c * c - (a * a + b * b);
    if (c > b && (kind === "acute" ? d < 0 : d > 0) && Math.abs(d) > 3) {
      t = [a, b, c];
      break;
    }
  }
  const big: Pt[] = [[16, 80], [88, 80], [38, 26]];
  return { kind, stone: { k: "figure", prims: [poly(big), ...sideLabels(big, [`${t[2]}`, `${t[1]}`, `${t[0]}`], 16)] } };
}

// ─── the mirror tower: a grid ────────────────────────────────────────────────────────────────────────────────────

const DIRS = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] } as const;
type Dir = keyof typeof DIRS;
/** Walk `legs` from a start that keeps the walk inside a size × size grid. */
function walk(r: Random, size: number, legs: number, maxStep: number): Spec {
  for (;;) {
    const start: [number, number] = [r.int(0, size), r.int(0, size)];
    const moves = Array.from({ length: legs }, (_, i) => {
      const horizontal = legs === 1 ? r.int(0, 2) === 0 : i === 0;
      const dir: Dir = horizontal ? pick(r, ["right", "left"]) : pick(r, ["up", "down"]);
      return { dir, n: r.int(1, maxStep + 1) };
    });
    let [c, row] = start;
    for (const m of moves) {
      c += DIRS[m.dir][0] * m.n;
      row += DIRS[m.dir][1] * m.n;
    }
    if (c < 0 || c >= size || row < 0 || row >= size) continue;
    const startCell = cellAt(size, ...start);
    const ask = legs === 1 ? T("ask.walk1", { a: moves[0].n, da: T(`dir.${moves[0].dir}`) }) : T("ask.walk2", { a: moves[0].n, da: T(`dir.${moves[0].dir}`), b: moves[1].n, db: T(`dir.${moves[1].dir}`) });
    return {
      mode: "mirror",
      ask,
      way: T("way.walk"),
      explain: T("explain.walk"),
      grid: gridSpec(size, size, { marks: [{ cell: startCell, s: "★" }], locked: [startCell], rule: { k: "exact", cells: [cellAt(size, c, row)] } }),
    };
  }
}
/** Copy the left half onto the right as it is (1st and 2nd grade: congruence). */
function copy(r: Random, cols: number, rows: number, count: number): Spec {
  const half = cols / 2;
  const given = scatter(r, cols, 0, half, 0, rows, count);
  return {
    mode: "mirror",
    ask: T("ask.copy"),
    way: T("way.copy"),
    explain: T("explain.copy"),
    grid: gridSpec(cols, rows, { given, locked: blockCells(cols, 0, half, 0, rows), axes: { x: half }, rule: { k: "exact", cells: mapCells(given, cols, (c, row) => [c + half, row]) } }),
  };
}
/** Complete across a line through the middle: vertical, horizontal, or both. */
function mirror(r: Random, cols: number, rows: number, count: number, axis: "v" | "h" | "both"): Spec {
  const hc = cols / 2;
  const hr = rows / 2;
  if (axis === "v") {
    const given = scatter(r, cols, 0, hc, 0, rows, count);
    return { mode: "mirror", ask: T("ask.mirrorV"), way: T("way.mirror"), explain: T("explain.mirror"), grid: gridSpec(cols, rows, { given, locked: blockCells(cols, 0, hc, 0, rows), axes: { x: hc }, rule: { k: "exact", cells: mapCells(given, cols, (c, row) => [cols - 1 - c, row]) } }) };
  }
  if (axis === "h") {
    const given = scatter(r, cols, 0, cols, 0, hr, count);
    return { mode: "mirror", ask: T("ask.mirrorH"), way: T("way.mirror"), explain: T("explain.mirror"), grid: gridSpec(cols, rows, { given, locked: blockCells(cols, 0, cols, 0, hr), axes: { y: hr }, rule: { k: "exact", cells: mapCells(given, cols, (c, row) => [c, rows - 1 - row]) } }) };
  }
  const given = scatter(r, cols, 0, hc, 0, hr, count);
  const images = [...mapCells(given, cols, (c, row) => [cols - 1 - c, row]), ...mapCells(given, cols, (c, row) => [c, rows - 1 - row]), ...mapCells(given, cols, (c, row) => [cols - 1 - c, rows - 1 - row])];
  return { mode: "mirror", ask: T("ask.mirrorBoth"), way: T("way.mirrorBoth"), explain: T("explain.mirrorBoth"), grid: gridSpec(cols, rows, { given, locked: blockCells(cols, 0, hc, 0, hr), axes: { x: hc, y: hr }, rule: { k: "exact", cells: [...new Set(images)].sort((a, b) => a - b) } }) };
}
/** Reflect across a line that is not in the middle; the shape need not touch it. */
function reflectOff(r: Random, cols: number, rows: number, count: number, axis: "v" | "h"): Spec {
  if (axis === "v") {
    const a = r.int(3, cols - 2);
    const width = Math.min(a, cols - a);
    const given = blob(r, cols, a - width, a, 0, rows, count);
    return { mode: "mirror", ask: T("ask.reflectLine"), way: T("way.reflectLine"), explain: T("explain.reflectLine"), grid: gridSpec(cols, rows, { given, locked: blockCells(cols, 0, a, 0, rows), axes: { x: a }, rule: { k: "exact", cells: mapCells(given, cols, (c, row) => [2 * a - 1 - c, row]) } }) };
  }
  const a = r.int(3, rows - 2);
  const height = Math.min(a, rows - a);
  const given = blob(r, cols, 0, cols, a - height, a, count);
  return { mode: "mirror", ask: T("ask.reflectLine"), way: T("way.reflectLine"), explain: T("explain.reflectLine"), grid: gridSpec(cols, rows, { given, locked: blockCells(cols, 0, cols, 0, a), axes: { y: a }, rule: { k: "exact", cells: mapCells(given, cols, (c, row) => [c, 2 * a - 1 - row]) } }) };
}
const RECT_W = 8;
const RECT_H = 6;
function rectTask(r: Random, kind: "area" | "perimeter" | "both"): Spec {
  for (;;) {
    const w = r.int(2, RECT_W + 1);
    const h = r.int(2, RECT_H + 1);
    const a = w * h;
    const p = 2 * (w + h);
    if (kind === "area" && (a > 30 || rectsOfArea(a, RECT_W, RECT_H).length < 2)) continue;
    if (kind === "perimeter" && rectsOfPerimeter(p, RECT_W, RECT_H).length < 2) continue;
    const rule = kind === "area" ? { k: "rect" as const, area: a } : kind === "perimeter" ? { k: "rect" as const, perimeter: p } : { k: "rect" as const, area: a, perimeter: p };
    const list = kind === "area" ? rectsOfArea(a, RECT_W, RECT_H).join(", ") : kind === "perimeter" ? rectsOfPerimeter(p, RECT_W, RECT_H).join(", ") : `${Math.min(w, h)} × ${Math.max(w, h)}`;
    return {
      mode: "mirror",
      ask: T(`ask.rect.${kind}`, { a, p }),
      way: T(`way.rect.${kind}`),
      explain: T(`explain.rect.${kind}`, { a, p, list, half: p / 2 }),
      grid: gridSpec(RECT_W, RECT_H, { rule }),
    };
  }
}
/** A rectangle as big as a parallelogram, a triangle, or both (6th grade: their areas from the rectangle's). */
function sameArea(r: Random, kind: "par" | "tri" | "both"): Spec {
  for (;;) {
    const b1 = r.int(2, 6);
    const h1 = r.int(2, 5);
    const b2 = r.int(2, 7);
    const h2 = r.int(2, 5);
    const par = b1 * h1;
    const tri = (b2 * h2) / 2;
    if (kind !== "par" && (b2 * h2) % 2 !== 0) continue;
    const a = kind === "par" ? par : kind === "tri" ? tri : par + tri;
    if (a < 4 || a > 30 || rectsOfArea(a, RECT_W, RECT_H).length === 0) continue;
    const fig: Prim[] = [];
    // The parallelogram leans s units; the triangle's top is `top` units along. Drawn as big as the box allows.
    const s = r.int(1, 3);
    const top = r.int(0, b2 + 1);
    const both = kind === "both";
    const u = both
      ? Math.min(17, 84 / (b1 + s), 84 / b2, 96 / Math.max(h1, h2))
      : kind === "par"
        ? Math.min(24, 150 / (b1 + s), 96 / h1)
        : Math.min(24, 150 / b2, 96 / h2);
    const parAt: Pt = [(both ? 50 : 100) - ((b1 + s) * u) / 2, 14];
    const triAt: Pt = [(both ? 150 : 100) - (b2 * u) / 2, 14];
    if (kind !== "tri") {
      const [x, y] = parAt;
      const pts: Pt[] = [[x + s * u, y], [x + (s + b1) * u, y], [x + b1 * u, y + h1 * u], [x, y + h1 * u]];
      fig.push({ p: "grid", at: parAt, cols: b1 + s, rows: h1, cell: u, dots: true }, poly(pts), label([x + (b1 * u) / 2, y + h1 * u + 13], `${b1}`, { tone: "gold", size: 13 }), { p: "line", a: [x + s * u, y], b: [x + s * u, y + h1 * u], dash: true, tone: "mint" }, label([x + s * u + 9, y + (h1 * u) / 2], `${h1}`, { tone: "mint", size: 13 }));
    }
    if (kind !== "par") {
      const [x, y] = triAt;
      const pts: Pt[] = [[x + top * u, y], [x + b2 * u, y + h2 * u], [x, y + h2 * u]];
      fig.push({ p: "grid", at: triAt, cols: b2, rows: h2, cell: u, dots: true }, poly(pts, { tone: "sky" }), label([x + (b2 * u) / 2, y + h2 * u + 13], `${b2}`, { tone: "gold", size: 13 }), { p: "line", a: [x + top * u, y], b: [x + top * u, y + h2 * u], dash: true, tone: "mint" }, label([x + top * u + (top === b2 ? -9 : 9), y + (h2 * u) / 2], `${h2}`, { tone: "mint", size: 13 }));
    }
    return {
      mode: "mirror",
      ask: T(`ask.sameArea.${kind}`),
      way: T(`way.sameArea.${kind}`),
      explain: T(`explain.sameArea.${kind}`, { b1, h1, b2, h2, a, list: rectsOfArea(a, RECT_W, RECT_H).join(", ") }),
      figure: fig,
      grid: gridSpec(RECT_W, RECT_H, { rule: { k: "rect", area: a } }),
    };
  }
}
/** Paint the front view of a building (top view with heights). */
function frontView(r: Random): Spec {
  for (;;) {
    const cols = r.int(3, 5);
    const rows = 3;
    const heights = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (r.int(0, 4) === 0 ? 0 : r.int(1, 5))));
    const front = Array.from({ length: cols }, (_, c) => Math.max(...heights.map((row) => row[c])));
    if (front.some((h) => h === 0) || new Set(front).size < 2) continue;
    const top = 4;
    const cells: number[] = [];
    front.forEach((h, c) => {
      for (let row = top - h; row < top; row++) cells.push(row * cols + c);
    });
    const cell = 20;
    const fig: Prim[] = [{ p: "grid", at: [100 - (cols * cell) / 2, 20], cols, rows, cell, numbers: heights.flat().map((h) => (h === 0 ? null : h)) }, label([100, 20 + rows * cell + 16], "↑", { tone: "gold", size: 14 })];
    return {
      mode: "mirror",
      ask: T("ask.frontView"),
      way: T("way.frontView"),
      explain: T("explain.frontView", { list: front.join(", ") }),
      figure: fig,
      grid: gridSpec(cols, top, { rule: { k: "exact", cells: cells.sort((a, b) => a - b) } }),
    };
  }
}
/** Translate a shape (8th grade), on a coordinate grid or not, possibly after a reflection in an axis. */
function moveTask(r: Random, kind: "translate" | "reflect" | "both"): Spec {
  const size = 8;
  for (;;) {
    const given = blob(r, size, 0, size, 0, size, r.int(3, 6));
    let image = given;
    let axis: "x" | "y" | null = null;
    if (kind !== "translate") {
      axis = pick(r, ["x", "y"] as const);
      image = mapCells(image, size, (c, row) => (axis === "y" ? [size - 1 - c, row] : [c, size - 1 - row]));
    }
    let dx = 0;
    let dy = 0;
    if (kind !== "reflect") {
      dx = r.int(-4, 5);
      dy = r.int(-4, 5);
      if (dx === 0 && dy === 0) continue;
      if (image.some((x) => x % size + dx < 0 || x % size + dx >= size || Math.floor(x / size) + dy < 0 || Math.floor(x / size) + dy >= size)) continue;
      image = mapCells(image, size, (c, row) => [c + dx, row + dy]);
    }
    if (image.some((x) => given.includes(x))) continue;
    // Reflections only of shapes wholly on one side of the axis.
    if (axis === "y" && !(given.every((x) => x % size < 4) || given.every((x) => x % size >= 4))) continue;
    if (axis === "x" && !(given.every((x) => Math.floor(x / size) < 4) || given.every((x) => Math.floor(x / size) >= 4))) continue;
    const move = (n: number, pos: string, neg: string) => (n === 0 ? null : T("move", { n: Math.abs(n), d: T(`dir.${n > 0 ? pos : neg}`) }));
    const parts = [move(dx, "right", "left"), move(-dy, "up", "down")].filter((x): x is Text => x !== null);
    const moves = parts.length === 2 ? T("and", { a: parts[0], b: parts[1] }) : parts[0];
    const ask = kind === "translate" ? T("ask.translate", { m: moves }) : kind === "reflect" ? T(`ask.reflectAxis.${axis}`) : T(`ask.reflectThen.${axis}`, { m: moves });
    return {
      mode: "mirror",
      ask,
      way: T(`way.${kind === "translate" ? "translate" : kind === "reflect" ? "reflectAxis" : "reflectThen"}`),
      explain: T(`explain.${kind === "translate" ? "translate" : kind === "reflect" ? "reflectAxis" : "reflectThen"}`),
      grid: gridSpec(size, size, { given, locked: given, coords: kind !== "translate", axes: kind !== "translate" ? { x: 4, y: 4 } : {}, rule: { k: "exact", cells: image } }),
    };
  }
}

const mirrorRoom: Maker[][] = [
  [(r) => copy(r, 4, 4, r.int(2, 4)), (r) => copy(r, 6, 4, r.int(3, 5)), (r) => walk(r, 5, 1, 3)],
  [(r) => copy(r, 6, 6, r.int(4, 6)), (r) => walk(r, 5, 2, 3), (r) => walk(r, 6, 2, 4)],
  [(r) => mirror(r, 4, 4, r.int(2, 4), "v"), (r) => mirror(r, 4, 4, r.int(2, 4), "h"), (r) => mirror(r, 6, 6, r.int(2, 4), "both")],
  [(r) => mirror(r, 6, 6, r.int(4, 7), "v"), (r) => mirror(r, 6, 6, r.int(4, 7), "h"), (r) => reflectOff(r, 8, 5, r.int(3, 5), "v")],
  [(r) => rectTask(r, "area"), (r) => rectTask(r, "perimeter"), (r) => rectTask(r, "both")],
  [(r) => sameArea(r, "par"), (r) => sameArea(r, "tri"), (r) => sameArea(r, "both")],
  [(r) => reflectOff(r, 8, 6, r.int(4, 7), "v"), (r) => reflectOff(r, 6, 8, r.int(4, 7), "h"), (r) => frontView(r)],
  [(r) => moveTask(r, "translate"), (r) => moveTask(r, "reflect"), (r) => moveTask(r, "both")],
];

// ─── the crown hall: measure ─────────────────────────────────────────────────────────────────────────────────────

/** A big stone in the middle of the figure. */
const bigStone = (stone: Stone): Prim[] => [{ p: "stone", stone, at: [30, 0], size: 140 }];
/** A regular polygon of k sides in the figure's middle. */
const ngon = (k: number): Prim[] => [poly(Array.from({ length: k }, (_, i): Pt => [100 + Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / k) * 58, 72 + Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / k) * 58]))];

function countScene(r: Random, pool: Flat[], fits: (s: Flat) => boolean, askKey: string, vars: Text["vars"], shapes: number, turned: boolean): Spec {
  for (;;) {
    const stones = Array.from({ length: shapes }, () => pick(r, pool));
    const n = stones.filter(fits).length;
    if (n < 2 || n > shapes - 2) continue;
    const fig = scene(r, stones.map((s) => F(s, turned ? { turn: turnOf(r), size: sizeOf(r) } : { size: pick(r, [0.75, 1]) })));
    return measureSpec(n, unit("count"), T(askKey, vars), T("way.countScene"), T("explain.countScene", { n }), fig, 1, 2);
  }
}

/** A rectilinear shape of unit cells on a dotted grid, outlined. */
function cellsFig(cells: number[], cols: number, rows: number): Prim[] {
  const cell = Math.min(150 / cols, 110 / rows);
  return [{ p: "grid", at: [100 - (cols * cell) / 2, 70 - (rows * cell) / 2], cols, rows, cell, fill: cells, dots: true }];
}

const crown: Maker[][] = [
  // 1: sides or corners, how many of a shape in a picture, how many with a property.
  [
    (r) => {
      const shape = pick(r, ["triangle", "square", "rectangle"] as Flat[]);
      const corners = r.int(0, 2) === 0;
      return measureSpec(sidesOf(shape), unit(corners ? "corner" : "side"), T(corners ? "ask.countCorners" : "ask.countSides"), T(corners ? "way.corners" : "way.sides"), T("explain.count", { shape: shapeT(shape), n: sidesOf(shape) }), bigStone(F(shape, { turn: turnOf(r) })), 1, 2);
    },
    (r) => {
      const target = pick(r, BASIC);
      return countScene(r, BASIC, (s) => s === target, "ask.countShape", { shape: shapeT(target) }, r.int(6, 10), false);
    },
    (r) => {
      const prop = pick(r, ["noCorner", "four", "three"] as const);
      const fits = (s: Flat) => (prop === "noCorner" ? isCurved(s) : prop === "four" ? sidesOf(s) === 4 : sidesOf(s) === 3);
      return countScene(r, BASIC, fits, `ask.countProp.${prop}`, {}, r.int(8, 11), true);
    },
  ],
  // 2: shapes turned and grown in a picture, a wall of cubes, a building two rows deep.
  [
    (r) => {
      const target = pick(r, [...BASIC, "disc"] as Flat[]);
      return countScene(r, [...BASIC, "disc"], (s) => s === target, "ask.countShape", { shape: shapeT(target) }, r.int(7, 11), true);
    },
    (r) => {
      const heights = [Array.from({ length: r.int(3, 6) }, () => r.int(1, 5))];
      return measureSpec(sum(heights[0]), unit("cube"), T("ask.countCubes"), T("way.cubes"), T("explain.cubes", { list: heights[0].join(" + "), n: sum(heights[0]) }), [{ p: "cubes", at: [100, 120], size: 18, heights }], 1, 2);
    },
    (r) => {
      const cols = r.int(3, 5);
      const back = Array.from({ length: cols }, () => r.int(1, 5));
      const front = back.map((h) => r.int(0, h));
      // The front row is lower than the back (so the back shows) but not empty.
      if (sum(front) === 0) {
        const tall = back.findIndex((h) => h > 1);
        if (tall >= 0) front[tall] = 1;
        else back[0] = 2;
        if (tall < 0) front[0] = 1;
      }
      const heights = [back, front];
      const n = sum(back) + sum(front);
      return measureSpec(n, unit("cube"), T("ask.countCubes2"), T("way.cubes2"), T("explain.cubes2", { a: sum(back), b: sum(front), n }), [{ p: "cubes", at: [100, 124], size: 16, heights }], 1, 5);
    },
  ],
  // 3: perimeter in units on a grid, in centimetres, faces, edges or corners of a solid.
  [
    (r) => {
      const cells = blob(r, 6, 0, 6, 0, 4, r.int(3, 7));
      const p = cellPerimeter(cells, 6);
      return measureSpec(p, unit("units"), T("ask.perimeterUnits"), T("way.perimeterUnits"), T("explain.perimeterUnits", { n: p }), cellsFig(cells, 6, 4), 1, 5);
    },
    (r) => {
      const shape = pick(r, ["triangle", "scalene", "rectangle", "irrPentagon", "irrQuad"] as Flat[]);
      const pts = fit(corners(shape));
      let sides: number[];
      for (;;) {
        if (shape === "rectangle") {
          const a = r.int(4, 16);
          const b = r.int(3, a);
          sides = [a, b, a, b];
        } else sides = pts.map(() => r.int(3, 16));
        // The longest side shorter than all the others together, or the shape could not close.
        if (2 * Math.max(...sides) < sum(sides)) break;
      }
      const p = sum(sides);
      return measureSpec(p, unit("cm"), T("ask.perimeterCm"), T("way.perimeterCm"), T("explain.perimeterCm", { list: sides.join(" + "), n: p }), [poly(pts), ...sideLabels(pts, sides.map(cm))], 1, 5);
    },
    (r) => {
      const solid = pick(r, ["cube", "rectPrism", "triPrism", "squarePrism"] as Solid[]);
      const what = pick(r, ["faces", "edges", "vertices"] as const);
      const n = SOLID_FACTS[solid][what];
      return measureSpec(n, unit(what === "faces" ? "face" : what === "edges" ? "edge" : "corner"), T(`ask.solidCount.${what}`, { solid: solidT(solid) }), T(`way.solidCount.${what}`), T("explain.solid", { solid: solidT(solid), ...SOLID_FACTS[solid] }), bigStone(S(solid)), 1, 2);
    },
  ],
  // 4: perimeter from equal sides, area in unit squares, an angle on the protractor.
  [
    (r) => {
      const shape = pick(r, ["square", "rectangle", "triangle", "isosceles"] as Flat[]);
      const pts = fit(corners(shape));
      const a = r.int(4, 19);
      const b = r.int(2, a);
      const base = Math.max(2, Math.min(2 * a - 1, r.int(2, 19)));
      // Corners as shapes.ts has them: the rectangle's top side is its long one, the isosceles' base its second side.
      const sides = shape === "square" ? [a, a, a, a] : shape === "rectangle" ? [a, b, a, b] : shape === "triangle" ? [a, a, a] : [a, base, a];
      const shown = shape === "square" || shape === "triangle" ? [cm(a), null, null, null].slice(0, sides.length) : shape === "rectangle" ? [cm(a), cm(b), null, null] : [cm(a), cm(base), null];
      const ticks: Prim[] = shape === "rectangle" ? [] : shape === "isosceles" ? [{ p: "tick", a: pts[0], b: pts[1], n: 1 }, { p: "tick", a: pts[2], b: pts[0], n: 1 }] : pts.map((pt, i) => ({ p: "tick" as const, a: pt, b: pts[(i + 1) % pts.length], n: 1 }));
      const p = sum(sides);
      return measureSpec(p, unit("cm"), T("ask.perimeterProps"), T(`way.perimeterProps.${shape}`), T("explain.perimeterCm", { list: sides.join(" + "), n: p }), [poly(pts), ...ticks, ...sideLabels(pts, shown)], 1, 5);
    },
    (r) => {
      const cells = blob(r, 7, 0, 7, 0, 5, r.int(6, 14));
      return measureSpec(cells.length, unit("sq"), T("ask.areaCount"), T("way.areaCount"), T("explain.areaCount", { n: cells.length }), cellsFig(cells, 7, 5), 1, 5);
    },
    (r) => {
      const a = 10 * r.int(1, 18);
      return measureSpec(a, unit("deg"), T("ask.protractor"), T("way.protractor"), T(a < 90 ? "explain.protractor.acute" : a === 90 ? "explain.protractor.right" : "explain.protractor.obtuse", { n: a }), protractorFig(a), 5, 10);
    },
  ],
  // 5: a rectangle's missing side, angles (triangle, supplementary, complementary), area against perimeter.
  [
    (r, n) => {
      const w = r.int(3, 15);
      const h = r.int(2, 12);
      if (n % 2 === 0) return measureSpec(h, unit("cm"), T("ask.rectSideArea", { a: w * h, w }), T("way.rectSideArea"), T("explain.rectSideArea", { a: w * h, w, h }), rectFig(w, h, { bottom: cm(w), right: "?" }));
      return measureSpec(h, unit("cm"), T("ask.rectSidePerimeter", { p: 2 * (w + h), w }), T("way.rectSidePerimeter"), T("explain.rectSidePerimeter", { p: 2 * (w + h), half: w + h, w, h }), rectFig(w, h, { bottom: cm(w), right: "?" }));
    },
    (r, n) => {
      const kind = n % 3;
      if (kind === 0) {
        for (;;) {
          const A = 5 * r.int(5, 22);
          const B = 5 * r.int(5, 22);
          const C = 180 - A - B;
          if (C < 20) continue;
          const fig = triangleFromAngles(A, B, false);
          const pts = (fig[0] as { pts: Pt[] }).pts;
          fig.push(...angleMark(pts[0], pts[1], pts[2], `${A}°`, 16), ...angleMark(pts[1], pts[2], pts[0], `${B}°`, 16), ...angleMark(pts[2], pts[0], pts[1], "x", 14));
          return measureSpec(C, unit("deg"), T("ask.triangleAngle"), T("way.triangleAngle"), T("explain.triangleAngle", { a: A, b: B, x: C }), fig, 1, 10);
        }
      }
      const theta = 5 * r.int(5, 17);
      if (kind === 1) {
        const o: Pt = [100, 96];
        const ray: Pt = [o[0] + Math.cos((theta * Math.PI) / 180) * 70, o[1] - Math.sin((theta * Math.PI) / 180) * 70];
        return measureSpec(180 - theta, unit("deg"), T("ask.supplement"), T("way.supplement"), T("explain.supplement", { a: theta, b: 180 - theta }), [{ p: "line", a: [16, 96], b: [184, 96], w: 3 }, { p: "line", a: o, b: ray, w: 3, tone: "mint" }, ...angleMark(o, [184, 96], ray, `${theta}°`, 20), ...angleMark(o, ray, [16, 96], "x", 24), { p: "dot", at: o }], 1, 10);
      }
      return measureSpec(90 - theta, unit("deg"), T("ask.complementX"), T("way.complement"), T("explain.complement", { a: theta, b: 90 - theta }), crossFig(theta, true), 1, 10);
    },
    (r, n) => {
      const w = r.int(3, 13);
      const h = r.int(2, 10);
      if (n % 2 === 0) return measureSpec(2 * (w + h), unit("cm"), T("ask.areaToPerimeter", { a: w * h, w }), T("way.areaToPerimeter"), T("explain.areaToPerimeter", { a: w * h, w, h, p: 2 * (w + h) }), rectFig(w, h, { bottom: cm(w) }));
      return measureSpec(w * h, unit("cm2"), T("ask.perimeterToArea", { p: 2 * (w + h), w }), T("way.perimeterToArea"), T("explain.perimeterToArea", { p: 2 * (w + h), w, h, a: w * h }), rectFig(w, h, { bottom: cm(w) }));
    },
  ],
  // 6: parallel lines, angles of polygons, areas and the circle (π as 3).
  [
    (r) => {
      const theta = 5 * r.int(8, 16);
      const given = r.int(1, 9);
      let asked = r.int(1, 9);
      while (asked === given) asked = r.int(1, 9);
      const value = (k: number) => ((k - 1) % 2 === 0 ? theta : 180 - theta);
      const same = value(given) === value(asked);
      return measureSpec(value(asked), unit("deg"), T("ask.parallelX"), T("way.parallelX"), T(same ? "explain.parallelSame" : "explain.parallelSupp", { a: value(given), x: value(asked) }), parallelFig(theta, { [given]: `${value(given)}°`, [asked]: "x" }, false), 1, 10);
    },
    (r, n) => {
      const kind = n % 3;
      if (kind === 0) {
        const k = pick(r, [3, 4, 5, 6, 8, 9, 10, 12]);
        return measureSpec(((k - 2) * 180) / k, unit("deg"), T("ask.regularInterior", { name: T(`polygon.${k}`) }), T("way.regularInterior"), T("explain.regularInterior", { n: k, sum: (k - 2) * 180, x: ((k - 2) * 180) / k }), ngon(k), 1, 10);
      }
      if (kind === 1) {
        const k = pick(r, [5, 6, 7, 8, 9, 10]);
        return measureSpec((k - 2) * 180, unit("deg"), T("ask.interiorSum", { n: k }), T("way.interiorSum"), T("explain.interiorSum", { n: k, t: k - 2, x: (k - 2) * 180 }), ngon(k), 10, 100);
      }
      for (;;) {
        const a = 5 * r.int(10, 30);
        const b = 5 * r.int(10, 30);
        const c = 5 * r.int(10, 30);
        const d = 360 - a - b - c;
        if (d < 40 || d > 170) continue;
        const pts = fit(corners("irrQuad"));
        const fig: Prim[] = [poly(pts), ...angleMark(pts[0], pts[3], pts[1], `${a}°`), ...angleMark(pts[1], pts[0], pts[2], `${b}°`), ...angleMark(pts[2], pts[1], pts[3], `${c}°`), ...angleMark(pts[3], pts[2], pts[0], "x")];
        return measureSpec(d, unit("deg"), T("ask.quadAngle"), T("way.quadAngle"), T("explain.quadAngle", { a, b, c, x: d }), fig, 1, 10);
      }
    },
    (r, n) => {
      const kind = n % 4;
      if (kind === 0) {
        const b = r.int(3, 15);
        const h = r.int(2, 10);
        const pts: Pt[] = [[60, 30], [170, 30], [140, 104], [30, 104]];
        return measureSpec(b * h, unit("cm2"), T("ask.parArea"), T("way.parArea"), T("explain.parArea", { b, h, a: b * h }), [poly(pts), { p: "line", a: [60, 30], b: [60, 104], dash: true, tone: "mint" }, { p: "right", c: [60, 104], a: [60, 30], b: [100, 104] }, label([85, 120], cm(b), { tone: "gold" }), label([74, 68], cm(h), { tone: "mint" })]);
      }
      if (kind === 1) {
        let b = r.int(3, 15);
        const h = r.int(2, 12);
        if ((b * h) % 2) b++;
        const pts: Pt[] = [[70, 22], [170, 108], [30, 108]];
        return measureSpec((b * h) / 2, unit("cm2"), T("ask.triArea"), T("way.triArea"), T("explain.triArea", { b, h, a: (b * h) / 2 }), [poly(pts), { p: "line", a: [70, 22], b: [70, 108], dash: true, tone: "mint" }, { p: "right", c: [70, 108], a: [70, 22], b: [110, 108] }, label([100, 124], cm(b), { tone: "gold" }), label([84, 70], cm(h), { tone: "mint" })]);
      }
      const radius = r.int(2, 13);
      if (kind === 2) {
        const byDiameter = r.int(0, 2) === 0;
        return measureSpec(6 * radius, unit("cm"), T(byDiameter ? "ask.circleD" : "ask.circleR"), T("way.circle"), T("explain.circleLength", { r: radius, d: 2 * radius, c: 6 * radius }), circleFig(byDiameter ? `${2 * radius} cm` : `${radius} cm`, byDiameter));
      }
      const angle = pick(r, [60, 90, 120, 180, 240].filter((a) => (6 * radius * a) % 360 === 0));
      if (angle === undefined) return crown[5][2](r, 2);
      return measureSpec((6 * radius * angle) / 360, unit("cm"), T("ask.arc", { a: angle }), T("way.arc"), T("explain.arc", { r: radius, c: 6 * radius, a: angle, x: (6 * radius * angle) / 360 }), [{ p: "circle", c: [100, 70], r: 50, dash: true }, { p: "sector", c: [100, 70], r: 50, from: 0, to: angle }, { p: "line", a: [100, 70], b: [150, 70], tone: "gold" }, label([125, 64], cm(radius), { tone: "gold" }), label([100, 132], `${angle}°`, { tone: "mint" })]);
    },
  ],
  // 7: the rhombus and the trapezoid, the disc and its sectors, prisms.
  [
    (r, n) => {
      if (n % 2 === 0) {
        const e = 2 * r.int(2, 10);
        const f = 2 * r.int(2, 10);
        const pts: Pt[] = [[100, 14], [160, 70], [100, 126], [40, 70]];
        return measureSpec((e * f) / 2, unit("cm2"), T("ask.rhombusArea"), T("way.rhombusArea"), T("explain.rhombusArea", { e, f, a: (e * f) / 2 }), [poly(pts), { p: "line", a: pts[0], b: pts[2], dash: true, tone: "mint" }, { p: "line", a: pts[1], b: pts[3], dash: true, tone: "mint" }, label([110, 46], cm(e), { tone: "gold" }), label([70, 62], cm(f), { tone: "gold" })]);
      }
      const a = r.int(3, 12);
      const c = r.int(a + 2, 20);
      let h = r.int(2, 12);
      if (((a + c) * h) % 2) h++;
      const pts: Pt[] = [[70, 28], [130, 28], [170, 106], [30, 106]];
      return measureSpec(((a + c) * h) / 2, unit("cm2"), T("ask.trapezoidArea"), T("way.trapezoidArea"), T("explain.trapezoidArea", { a, c, h, x: ((a + c) * h) / 2 }), [poly(pts), { p: "line", a: [70, 28], b: [70, 106], dash: true, tone: "mint" }, label([100, 20], cm(a), { tone: "gold" }), label([100, 122], cm(c), { tone: "gold" }), label([92, 68], cm(h), { tone: "mint" })]);
    },
    (r, n) => {
      const radius = r.int(2, 11);
      if (n % 2 === 0) return measureSpec(3 * radius * radius, unit("cm2"), T("ask.discArea"), T("way.discArea"), T("explain.discArea", { r: radius, a: 3 * radius * radius }), circleFig(cm(radius), false, true));
      const angle = pick(r, [30, 60, 90, 120, 180, 270].filter((a) => (3 * radius * radius * a) % 360 === 0));
      if (angle === undefined) return crown[6][1](r, 0);
      return measureSpec((3 * radius * radius * angle) / 360, unit("cm2"), T("ask.sectorArea", { a: angle }), T("way.sectorArea"), T("explain.sectorArea", { r: radius, d: 3 * radius * radius, a: angle, x: (3 * radius * radius * angle) / 360 }), [{ p: "circle", c: [100, 70], r: 50, dash: true }, { p: "sector", c: [100, 70], r: 50, from: 0, to: angle }, label([125, 64], cm(radius), { tone: "gold" }), label([100, 132], `${angle}°`, { tone: "mint" })]);
    },
    (r, n) => {
      const a = r.int(2, 12);
      const b = r.int(2, 9);
      const c = r.int(2, 10);
      const fig: Prim[] = [...boxFig([46, 52], 84, 56, 44), label([88, 122], cm(a), { tone: "gold" }), label([160, 42], cm(b), { tone: "gold" }), label([28, 80], cm(c), { tone: "gold" })];
      if (n % 2 === 0) return measureSpec(a * b * c, unit("cm3"), T("ask.prismVolume"), T("way.prismVolume"), T("explain.prismVolume", { a, b, c, v: a * b * c }), fig);
      const s = 2 * (a * b + b * c + a * c);
      return measureSpec(s, unit("cm2"), T("ask.prismSurface"), T("way.prismSurface"), T("explain.prismSurface", { ab: a * b, bc: b * c, ac: a * c, s }), fig);
    },
  ],
  // 8: Pythagoras, the third side, the cylinder (π as 3).
  [
    (r, n) => {
      const base = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [6, 8, 10]]);
      const k = base[2] <= 10 ? r.int(1, 4) : 1;
      const [a, b, c] = base.map((x) => x * k);
      const hyp = n % 2 === 0;
      const pts: Pt[] = [[40, 110], [160, 110], [40, 24]];
      const labels = hyp ? [cm(b), "?", cm(a)] : [cm(b), cm(c), "?"];
      return measureSpec(hyp ? c : a, unit("cm"), T(hyp ? "ask.hypotenuse" : "ask.leg"), T("way.pythagoras"), T(hyp ? "explain.hypotenuse" : "explain.leg", { a, b, c, a2: a * a, b2: b * b, c2: c * c }), [poly(pts), { p: "right", c: pts[0], a: pts[1], b: pts[2], s: 10 }, ...sideLabels(pts, labels)], 1, 5);
    },
    (r, n) => {
      const a = r.int(3, 15);
      const b = r.int(3, 15);
      const kind = n % 3;
      const pts: Pt[] = [[30, 104], [170, 104], [76, 30]];
      const fig: Prim[] = [poly(pts), ...sideLabels(pts, ["?", cm(b), cm(a)])];
      if (kind === 0) return measureSpec(a + b - 1, unit("cm"), T("ask.thirdMax", { a, b }), T("way.inequality"), T("explain.thirdMax", { a, b, s: a + b, x: a + b - 1 }), fig);
      if (kind === 1) return measureSpec(Math.abs(a - b) + 1, unit("cm"), T("ask.thirdMin", { a, b }), T("way.inequality"), T("explain.thirdMin", { a: Math.max(a, b), b: Math.min(a, b), d: Math.abs(a - b), x: Math.abs(a - b) + 1 }), fig);
      return measureSpec(2 * Math.min(a, b) - 1, unit("count"), T("ask.thirdCount", { a, b }), T("way.inequality"), T("explain.thirdCount", { a, b, lo: Math.abs(a - b) + 1, hi: a + b - 1, x: 2 * Math.min(a, b) - 1 }), fig);
    },
    (r, n) => {
      const radius = r.int(2, 8);
      const h = r.int(3, 15);
      const fig: Prim[] = [...cylinderFig(), label([120, 11], cm(radius), { tone: "gold" }), label([170, 72], cm(h), { tone: "gold" })];
      if (n % 2 === 0) return measureSpec(3 * radius * radius * h, unit("cm3"), T("ask.cylinderVolume"), T("way.cylinderVolume"), T("explain.cylinderVolume", { r: radius, h, base: 3 * radius * radius, v: 3 * radius * radius * h }), fig);
      return measureSpec(6 * radius * h, unit("cm2"), T("ask.cylinderSide"), T("way.cylinderSide"), T("explain.cylinderSide", { r: radius, h, c: 6 * radius, s: 6 * radius * h }), fig);
    },
  ],
];

function protractorFig(a: number): Prim[] {
  const o: Pt = [100, 112];
  const out: Prim[] = [{ p: "sector", c: o, r: 84, from: 0, to: 180, tone: "soft" }];
  for (let m = 0; m <= 18; m++) {
    const t = (m * 10 * Math.PI) / 180;
    const inner = m % 3 === 0 ? 70 : 76;
    out.push({ p: "line", a: [o[0] + inner * Math.cos(t), o[1] - inner * Math.sin(t)], b: [o[0] + 84 * Math.cos(t), o[1] - 84 * Math.sin(t)], tone: m % 3 === 0 ? "gold" : "mint", w: m % 3 === 0 ? 2 : 1 });
    // The numbers outside the scale, where the arm never covers them.
    if (m % 3 === 0) out.push(label([o[0] + 95 * Math.cos(t), o[1] - 95 * Math.sin(t)], `${m * 10}`, { size: 9 }));
  }
  const t = (a * Math.PI) / 180;
  out.push({ p: "line", a: o, b: [o[0] + 84, o[1]], w: 4, tone: "gold" }, { p: "line", a: o, b: [o[0] + 84 * Math.cos(t), o[1] - 84 * Math.sin(t)], w: 4, tone: "mint" }, { p: "dot", at: o });
  return out;
}
function circleFig(text: string, diameter: boolean, filled = false): Prim[] {
  const c: Pt = [100, 70];
  return [
    { p: "circle", c, r: 52, fill: filled },
    diameter ? { p: "line", a: [48, 70], b: [152, 70], tone: "gold", w: 2 } : { p: "line", a: c, b: [152, 70], tone: "gold", w: 2 },
    { p: "dot", at: c },
    label(diameter ? [100, 62] : [126, 62], text, { tone: "gold" }),
  ];
}
function cylinderFig(): Prim[] {
  return [
    poly([[60, 30], [140, 30], [140, 112], [60, 112]], { tone: "sky" }),
    { p: "ellipse", c: [100, 112], rx: 40, ry: 11, tone: "sky", fill: true },
    { p: "ellipse", c: [100, 30], rx: 40, ry: 11, tone: "mint", fill: true },
    { p: "line", a: [100, 30], b: [140, 30], tone: "gold", w: 2 },
    { p: "line", a: [150, 30], b: [150, 112], tone: "gold", dash: true },
  ];
}

const MENUS: Record<Room, Maker[][]> = { courtyard, bridge, mirror: mirrorRoom, crown };

/** The grade's task for a room at a difficulty; `n` is its place among the room's five. */
export function recipe(room: Room, grade: number, difficulty: 0 | 1 | 2, r: Random, n: number): Spec {
  const g = Math.min(8, Math.max(1, grade));
  return MENUS[room][g - 1][difficulty](r, n);
}

/** Whether lit cells answer a grid task. */
export function gridRight(g: GridSpec, lit: number[]): boolean {
  const cells = [...new Set(lit)].sort((a, b) => a - b);
  if (g.rule.k === "exact") return textId(cells) === textId(g.rule.cells);
  if (cells.length === 0) return false;
  const cs = cells.map((x) => x % g.cols);
  const rs = cells.map((x) => Math.floor(x / g.cols));
  const w = Math.max(...cs) - Math.min(...cs) + 1;
  const h = Math.max(...rs) - Math.min(...rs) + 1;
  if (w * h !== cells.length) return false;
  return (g.rule.area === undefined || g.rule.area === w * h) && (g.rule.perimeter === undefined || g.rule.perimeter === 2 * (w + h));
}

/** A Kotlin-app measure task drawn the same way as the castle's own (the run saved before keeps its task). */
export function classicFigure(kind: "edges" | "vertices" | "perimeter" | "area" | "triangle_area" | "angle", shape: Flat, w: number, h: number, answer: number): { figure: Prim[]; unit: Text } {
  if (kind === "edges" || kind === "vertices") return { figure: bigStone(F(shape)), unit: unit(kind === "edges" ? "side" : "corner") };
  if (kind === "angle") return { figure: protractorFig(answer), unit: unit("deg") };
  const units = (n: number) => T("unitsOf", { n });
  if (kind === "triangle_area") {
    const k = Math.min(110 / (2 * w), 90 / h);
    const pts: Pt[] = [[100, 66 - (h * k) / 2], [100 + w * k, 66 + (h * k) / 2], [100 - w * k, 66 + (h * k) / 2]];
    return { figure: [poly(pts), { p: "line", a: pts[0], b: [100, pts[1][1]], dash: true, tone: "mint" }, label([100, pts[1][1] + 13], units(2 * w)), label([112, 70], units(h))], unit: unit("sq") };
  }
  const fig = rectFig(w, h, {}, kind === "area");
  const pts = (fig[0] as Extract<Prim, { p: "poly" }>).pts;
  fig.push(label([100, pts[2][1] + 13], units(w)), label([pts[1][0] + 18, 68], units(h)));
  return { figure: fig, unit: unit(kind === "area" ? "sq" : "units") };
}

/**
 * The castle's shapes and solids: their corners on a unit square (y down) and the facts the tasks ask about. Shared by
 * the tasks (lib/geometry/content.ts) and the drawings (components/geometry), so a stone always looks as it is said to.
 */
export type Pt = [number, number];

export const FLATS = [
  "circle",
  "triangle",
  "square",
  "rectangle",
  "pentagon",
  "hexagon",
  "rhombus",
  "parallelogram",
  "trapezoid",
  "octagon",
  "disc",
  "isosceles",
  "scalene",
  "rightTri",
  "rightIso",
  "obtuseTri",
  "acuteTri",
  "irrQuad",
  "rightTrapezoid",
  "irrPentagon",
  "irrHexagon",
  "irrOctagon",
] as const;
export type Flat = (typeof FLATS)[number];

export const SOLIDS = ["cube", "squarePrism", "rectPrism", "triPrism", "pyramid", "cylinder", "cone", "sphere"] as const;
export type Solid = (typeof SOLIDS)[number];

const regular = (n: number, r = 0.38): Pt[] =>
  Array.from({ length: n }, (_, i): Pt => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r];
  });

const CORNERS: Record<Flat, Pt[]> = {
  circle: [],
  disc: [],
  triangle: regular(3, 0.42).map(([x, y]) => [x, y + 0.08]),
  square: [[0.22, 0.22], [0.78, 0.22], [0.78, 0.78], [0.22, 0.78]],
  rectangle: [[0.1, 0.32], [0.9, 0.32], [0.9, 0.68], [0.1, 0.68]],
  pentagon: regular(5),
  hexagon: regular(6),
  octagon: regular(8),
  rhombus: [[0.5, 0.2], [0.85, 0.5], [0.5, 0.8], [0.15, 0.5]],
  parallelogram: [[0.3, 0.28], [0.9, 0.28], [0.7, 0.72], [0.1, 0.72]],
  trapezoid: [[0.32, 0.24], [0.68, 0.24], [0.9, 0.76], [0.1, 0.76]],
  isosceles: [[0.5, 0.12], [0.76, 0.86], [0.24, 0.86]],
  scalene: [[0.3, 0.18], [0.9, 0.82], [0.1, 0.7]],
  rightTri: [[0.2, 0.15], [0.2, 0.85], [0.85, 0.85]],
  rightIso: [[0.18, 0.18], [0.18, 0.82], [0.82, 0.82]],
  obtuseTri: [[0.06, 0.72], [0.94, 0.72], [0.3, 0.42]],
  acuteTri: [[0.42, 0.15], [0.88, 0.8], [0.12, 0.8]],
  irrQuad: [[0.07, 0.5], [0.71, 0.19], [0.84, 0.82], [0.35, 0.77]],
  rightTrapezoid: [[0.18, 0.22], [0.6, 0.22], [0.86, 0.78], [0.18, 0.78]],
  // Irregular ones that can't pass for regular at a glance: a box with a corner cut off, an L.
  irrPentagon: [[0.1, 0.2], [0.62, 0.2], [0.9, 0.5], [0.9, 0.84], [0.1, 0.84]],
  irrHexagon: [[0.1, 0.12], [0.42, 0.12], [0.42, 0.5], [0.9, 0.5], [0.9, 0.88], [0.1, 0.88]],
  irrOctagon: [[0.15, 0.15], [0.85, 0.15], [0.85, 0.4], [0.62, 0.4], [0.62, 0.88], [0.38, 0.88], [0.38, 0.4], [0.15, 0.4]],
};

/** A shape's corners, in order round it; none for the circle and the disc. */
export const corners = (shape: Flat): Pt[] => CORNERS[shape];
/** Straight sides (the same as corners). */
export const sidesOf = (shape: Flat) => CORNERS[shape].length;
export const isCurved = (shape: Flat) => shape === "circle" || shape === "disc";

/** Lines of symmetry; a circle has endlessly many. */
export const SYMMETRY: Record<Flat, number> = {
  circle: Infinity,
  disc: Infinity,
  triangle: 3,
  square: 4,
  rectangle: 2,
  pentagon: 5,
  hexagon: 6,
  octagon: 8,
  rhombus: 2,
  parallelogram: 0,
  trapezoid: 1,
  isosceles: 1,
  scalene: 0,
  rightTri: 0,
  rightIso: 1,
  obtuseTri: 0,
  acuteTri: 0,
  irrQuad: 0,
  rightTrapezoid: 0,
  irrPentagon: 0,
  irrHexagon: 0,
  irrOctagon: 1,
};

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The angle at corner `i`, in degrees. */
export function cornerAngle(pts: Pt[], i: number) {
  const p = pts[i];
  const a = pts[(i + pts.length - 1) % pts.length];
  const b = pts[(i + 1) % pts.length];
  const u = [a[0] - p[0], a[1] - p[1]];
  const v = [b[0] - p[0], b[1] - p[1]];
  return (Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]))) * 180) / Math.PI;
}
/** Side `i` runs from corner `i` to the next. */
export const sideLength = (pts: Pt[], i: number) => dist(pts[i], pts[(i + 1) % pts.length]);
export const near = (a: number, b: number, tolerance = 0.02) => Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b));

export type BySides = "equilateral" | "isosceles" | "scalene";
export type ByAngles = "acute" | "right" | "obtuse";
/** A triangle by its sides and by its angles, read from how it is drawn. */
export function triangleKind(pts: Pt[]): { sides: BySides; angles: ByAngles } {
  const s = [0, 1, 2].map((i) => sideLength(pts, i));
  const equal = [near(s[0], s[1]), near(s[1], s[2]), near(s[0], s[2])].filter(Boolean).length;
  const big = Math.max(...[0, 1, 2].map((i) => cornerAngle(pts, i)));
  return { sides: equal === 3 ? "equilateral" : equal >= 1 ? "isosceles" : "scalene", angles: Math.abs(big - 90) < 1.5 ? "right" : big > 90 ? "obtuse" : "acute" };
}
export const TRIANGLES: Flat[] = ["triangle", "isosceles", "scalene", "rightTri", "rightIso", "obtuseTri", "acuteTri"];

/** What a quadrilateral has (MAT.4.3.2, MAT.6.3.3-4): sides, angles, parallel sides, diagonals. */
export interface QuadFacts {
  allSidesEqual: boolean;
  oppositeEqual: boolean;
  rightAngles: number;
  parallelPairs: number;
  diagonalsEqual: boolean;
  diagonalsBisect: boolean;
  diagonalsPerpendicular: boolean;
}
export const QUADS: Partial<Record<Flat, QuadFacts>> = {
  square: { allSidesEqual: true, oppositeEqual: true, rightAngles: 4, parallelPairs: 2, diagonalsEqual: true, diagonalsBisect: true, diagonalsPerpendicular: true },
  rectangle: { allSidesEqual: false, oppositeEqual: true, rightAngles: 4, parallelPairs: 2, diagonalsEqual: true, diagonalsBisect: true, diagonalsPerpendicular: false },
  rhombus: { allSidesEqual: true, oppositeEqual: true, rightAngles: 0, parallelPairs: 2, diagonalsEqual: false, diagonalsBisect: true, diagonalsPerpendicular: true },
  parallelogram: { allSidesEqual: false, oppositeEqual: true, rightAngles: 0, parallelPairs: 2, diagonalsEqual: false, diagonalsBisect: true, diagonalsPerpendicular: false },
  trapezoid: { allSidesEqual: false, oppositeEqual: false, rightAngles: 0, parallelPairs: 1, diagonalsEqual: true, diagonalsBisect: false, diagonalsPerpendicular: false },
  rightTrapezoid: { allSidesEqual: false, oppositeEqual: false, rightAngles: 2, parallelPairs: 1, diagonalsEqual: false, diagonalsBisect: false, diagonalsPerpendicular: false },
  irrQuad: { allSidesEqual: false, oppositeEqual: false, rightAngles: 0, parallelPairs: 0, diagonalsEqual: false, diagonalsBisect: false, diagonalsPerpendicular: false },
};

/** Faces, edges and corners of a solid (MAT.3.3.1): a curved face counts as a face, a curved rim as an edge. */
export const SOLID_FACTS: Record<Solid, { faces: number; edges: number; vertices: number }> = {
  cube: { faces: 6, edges: 12, vertices: 8 },
  squarePrism: { faces: 6, edges: 12, vertices: 8 },
  rectPrism: { faces: 6, edges: 12, vertices: 8 },
  triPrism: { faces: 5, edges: 9, vertices: 6 },
  pyramid: { faces: 5, edges: 8, vertices: 5 },
  cylinder: { faces: 3, edges: 2, vertices: 0 },
  cone: { faces: 2, edges: 1, vertices: 1 },
  sphere: { faces: 1, edges: 0, vertices: 0 },
};

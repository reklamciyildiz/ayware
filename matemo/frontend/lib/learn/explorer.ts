import type { Area } from "./catalog";

/**
 * A topic's concept explorer: a picture to play with on the topic page, before its lessons (Kotlin's
 * LearningConceptExplorer, UpperGradeConceptExplorer and UpperGradeConceptPolicy). Grades 1-4 move a mark along a number
 * line (numbers and operations) or turn a triangle into a rectangle (geometry); grades 5-8 step through examples of the
 * topic's idea. It only shows: no lesson is finished, no star given, nothing is locked (in Kotlin too).
 * (Selim, 7 December 2026: brought over from Kotlin.)
 */
export type ExplorerKind =
  | "line"
  | "shape"
  | "signedLine"
  | "fraction"
  | "angle"
  | "area"
  | "data"
  | "chance"
  | "linear"
  | "ratio"
  | "reflection"
  | "factors"
  | "squares"
  | "volume"
  | "multiples";

/** How many examples (positions) each explorer has; the line is 0-10, the shape two. */
export const EXPLORER_STEPS: Record<ExplorerKind, number> = {
  line: 11,
  shape: 2,
  signedLine: 9,
  fraction: 4,
  angle: 5,
  area: 4,
  data: 5,
  chance: 5,
  linear: 5,
  ratio: 4,
  reflection: 7,
  factors: 4,
  squares: 4,
  volume: 4,
  multiples: 5,
};

/** Where an explorer starts: the line on 4, as in Kotlin, the others on their first example. */
export const explorerStart = (kind: ExplorerKind) => (kind === "line" ? 4 : 0);

export const safeStep = (kind: ExplorerKind, step: number) => Math.min(EXPLORER_STEPS[kind] - 1, Math.max(0, Math.round(step)));

const UPPER: Record<string, ExplorerKind> = {
  numbers: "signedLine",
  fractions: "fraction",
  operations: "multiples",
  review: "multiples",
  measure: "area",
  data: "data",
  chance: "chance",
  prob: "chance",
  algebra: "linear",
  ratio: "ratio",
  transform: "reflection",
  factors: "factors",
  powers: "squares",
  solids: "volume",
};

/** The topic's explorer, or none (data and algebra topics of grades 1-4 have none, as in Kotlin). */
export function explorerFor(topic: { id: string; grade: number; area: Area }): ExplorerKind | null {
  if (topic.grade >= 5 && topic.grade <= 8) {
    const key = topic.id.replace(`g${topic.grade}_`, "");
    if (key === "geometry") return topic.grade >= 7 ? "reflection" : "angle";
    return UPPER[key] ?? null;
  }
  if (topic.grade > 4) return null;
  if (topic.area === "numbers" || topic.area === "operations") return "line";
  if (topic.area === "geometry") return "shape";
  return null;
}

/** The signed number line: grade 5 natural numbers 0-8, grade 6 integers −4…4, grade 7 halves −2…2. */
export const lineDenominator = (grade: number) => (grade === 7 ? 2 : 1);
export const lineNumerator = (grade: number, step: number) => safeStep("signedLine", step) - (grade === 5 ? 0 : 4);

/** A point of the signed line as written: "−3/2", "1", "0". */
export function lineLabel(grade: number, numerator: number): string {
  const sign = numerator < 0 ? "−" : "";
  const n = Math.abs(numerator);
  if (lineDenominator(grade) === 1 || n % 2 === 0) return sign + String(lineDenominator(grade) === 1 ? n : n / 2);
  return `${sign}${n}/2`;
}

/** The nine tick labels under the signed line. */
export const lineTicks = (grade: number) => Array.from({ length: 9 }, (_, i) => lineLabel(grade, grade === 5 ? i : i - 4));

export const angleDegrees = (step: number) => [30, 60, 90, 120, 150][safeStep("angle", step)];
export const angleKind = (degrees: number) => (degrees < 90 ? "acute" : degrees === 90 ? "right" : "obtuse");
export const factorNumber = (step: number) => [12, 18, 24, 30][safeStep("factors", step)];
export function factorsOf(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
}
export const pointX = (step: number) => safeStep("reflection", step) - 3;
export const reflectAcrossY = (x: number) => -x;
export const linearY = (x: number) => 2 * x + 3;
export function ratioAmounts(step: number): [number, number] {
  const factor = safeStep("ratio", step) + 1;
  return [2 * factor, 3 * factor];
}
/** n quarters of a whole, and the decimal Kotlin writes beside it. */
export function fractionParts(step: number): { n: number; d: number; decimal: string } {
  const n = safeStep("fraction", step) + 1;
  return { n, d: 4, decimal: ["0,25", "0,50", "0,75", "1,00"][n - 1] };
}
export const squareSide = (step: number) => safeStep("squares", step) + 1;
export const volumeLayers = (step: number) => safeStep("volume", step) + 1;
export const volumeCubes = (step: number) => 2 * 3 * volumeLayers(step);
export function chanceRed(step: number): { red: number; total: number } {
  return { red: safeStep("chance", step) + 1, total: 6 };
}
export const dataBars = (step: number): [number, number] => [safeStep("data", step) + 1, 3];
export const areaRows = (step: number) => safeStep("area", step) + 1;
export const multiplesPerGroup = (step: number) => safeStep("multiples", step) + 1;

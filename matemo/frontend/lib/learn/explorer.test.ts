import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import { topicsFor } from "./catalog";
import {
  angleDegrees,
  angleKind,
  chanceRed,
  EXPLORER_STEPS,
  explorerFor,
  explorerStart,
  factorNumber,
  factorsOf,
  fractionParts,
  lineNumerator,
  lineTicks,
  linearY,
  pointX,
  ratioAmounts,
  reflectAcrossY,
  safeStep,
  squareSide,
  volumeCubes,
  type ExplorerKind,
} from "./explorer";
import { fold, filterTopics, searchTopics } from "./search";

const kinds = (grade: number) => Object.fromEntries(topicsFor(grade).map((topic) => [topic.id, explorerFor(topic)]));

describe("which topic has which explorer (Kotlin's UpperGradeConceptPolicy)", () => {
  test("grades 1-4: the number line for numbers and operations, the shape for geometry, none for data", () => {
    expect(kinds(1)).toEqual({
      g1_count: "line",
      g1_compare: "line",
      g1_rhythm: "line",
      g1_addition: "line",
      g1_subtraction: "line",
      g1_shapes: "shape",
      g1_data: null,
    });
    expect(kinds(2).g2_time).toBe("shape");
  });

  test("grades 5-8 by the topic's key", () => {
    expect(kinds(5)).toEqual({
      g5_numbers: "signedLine",
      g5_fractions: "fraction",
      g5_operations: "multiples",
      g5_geometry: "angle",
      g5_measure: "area",
      g5_data: "data",
      g5_chance: "chance",
      g5_review: "multiples",
    });
    expect(kinds(6).g6_algebra).toBe("linear");
    expect(kinds(7).g7_geometry).toBeUndefined();
    expect(kinds(7).g7_transform).toBe("reflection");
    expect(kinds(7).g7_ratio).toBe("ratio");
    expect(kinds(7).g7_prob).toBe("chance");
    expect(kinds(8)).toMatchObject({ g8_factors: "factors", g8_powers: "squares", g8_solids: "volume", g8_geometry: "reflection" });
  });

  test("every explorer has its title", () => {
    for (let grade = 1; grade <= 8; grade++)
      for (const topic of topicsFor(grade)) {
        const kind = explorerFor(topic);
        if (kind) expect(`learn.explore.${kind}` in tr, kind).toBe(true);
      }
  });
});

describe("the examples", () => {
  test("steps are clamped, the line starts on 4", () => {
    for (const kind of Object.keys(EXPLORER_STEPS) as ExplorerKind[]) {
      expect(safeStep(kind, -3)).toBe(0);
      expect(safeStep(kind, 99)).toBe(EXPLORER_STEPS[kind] - 1);
    }
    expect(explorerStart("line")).toBe(4);
    expect(explorerStart("angle")).toBe(0);
  });

  test("the signed line: naturals in grade 5, integers in 6, halves in 7", () => {
    expect(lineTicks(5)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(lineTicks(6)).toEqual(["−4", "−3", "−2", "−1", "0", "1", "2", "3", "4"]);
    expect(lineTicks(7)).toEqual(["−2", "−3/2", "−1", "−1/2", "0", "1/2", "1", "3/2", "2"]);
    expect(lineNumerator(5, 3)).toBe(3);
    expect(lineNumerator(6, 0)).toBe(-4);
  });

  test("values as Kotlin's", () => {
    expect([0, 1, 2, 3, 4].map(angleDegrees)).toEqual([30, 60, 90, 120, 150]);
    expect([30, 90, 150].map(angleKind)).toEqual(["acute", "right", "obtuse"]);
    expect([0, 1, 2, 3].map(factorNumber)).toEqual([12, 18, 24, 30]);
    expect(factorsOf(12)).toEqual([1, 2, 3, 4, 6, 12]);
    expect(factorsOf(30)).toEqual([1, 2, 3, 5, 6, 10, 15, 30]);
    expect([0, 3, 6].map(pointX)).toEqual([-3, 0, 3]);
    expect(reflectAcrossY(-2)).toBe(2);
    expect([-2, 0, 2].map(linearY)).toEqual([-1, 3, 7]);
    expect(ratioAmounts(2)).toEqual([6, 9]);
    expect(fractionParts(1)).toEqual({ n: 2, d: 4, decimal: "0,50" });
    expect(squareSide(3)).toBe(4);
    expect(volumeCubes(2)).toBe(18);
    expect(chanceRed(4)).toEqual({ red: 5, total: 6 });
  });
});

describe("topic search and filters", () => {
  test("Turkish letters are folded", () => {
    expect(fold("  ÇARPMA  ve   Işık ")).toBe("carpma ve isik");
  });

  test("finds by title, area, outcome and lesson; every word must match", () => {
    expect(searchTopics(3, "")).toEqual([]);
    const fractions = searchTopics(3, "kesir").map((topic) => topic.id);
    expect(fractions).toContain("g3_fractions");
    expect(searchTopics(5, "geometri").every((topic) => topic.area === "geometry")).toBe(true);
    expect(searchTopics(4, "kesir xyzzy")).toEqual([]);
    expect(searchTopics(8, "karekok").map((topic) => topic.id)).toContain("g8_powers");
  });

  test("area and unfinished filters", () => {
    const topics = topicsFor(1);
    expect(filterTopics(topics, { area: null, left: false }, () => false)).toHaveLength(topics.length);
    expect(filterTopics(topics, { area: "geometry", left: false }, () => false).map((topic) => topic.id)).toEqual(["g1_shapes"]);
    expect(filterTopics(topics, { area: null, left: true }, () => true)).toEqual([]);
    const left = filterTopics(topics, { area: null, left: true }, (id) => id !== "g1_shapes");
    expect(left.map((topic) => topic.id)).toEqual(["g1_shapes"]);
  });
});

import type { MessageKey } from "../i18n";

/**
 * Öğren's library: every grade's curriculum topics, the short lessons under them and the journeys through them. Ported
 * from the Kotlin app's `learning/` (GradeCurriculumCatalog, Primary/SecondaryCurriculumTopics, LearningPathCatalog,
 * ExpandedLessonCatalog, TopicStarterCatalog, DeepLessonCatalog, LearningJourney*Catalog), with the same ids, the same
 * order inside a topic (first lessons, grade units, starters, second lessons, journey lessons) and the same teaching
 * pictures. What is not here: the premium gate (every lesson is open, as every game here) and the "not the whole
 * curriculum" notes the Kotlin screens wrote under everything.
 *
 * Texts are in `locales/learn.ts` under `topic.*`, `lesson.*`, `journey.*`.
 */
export const AREAS = ["numbers", "operations", "geometry", "data", "algebra", "review"] as const;
export type Area = (typeof AREAS)[number];

/** Which bank a lesson's questions and script come from; deep and journey lessons ask 8 questions, the rest 4. */
export type Bank = "legacy" | "extended" | "starter" | "deep" | "journey";

/** The teaching picture (Kotlin's TeachingVisual). `values` is its example, the same numbers the script talks about. */
export type Visual =
  | "steps"
  | "groups"
  | "equalGroups"
  | "takeAway"
  | "place"
  | "fraction"
  | "shape"
  | "clock"
  | "bars"
  | "area"
  | "perimeter"
  | "decimal"
  | "equation"
  | "factors"
  | "power"
  | "symmetry"
  | "rightTriangle"
  | "volume"
  | "angle"
  | "multiples";

/** The game a lesson or topic is practised in afterwards. */
export type GameId = "hunt" | "forest" | "operations" | "geometry" | "fractions" | "time" | "market" | "pattern";

export interface Lesson {
  id: string;
  bank: Bank;
  visual: Visual;
  values: number[];
  /** How many worked steps the script has (`s0`…). */
  steps: number;
  /** Where the script's texts are: `lesson.<id>` mostly, a shared block for the first lessons. */
  script: string;
  /** Values the shared script needs (the counting step). */
  scriptVars?: Record<string, number>;
  /** Grades 1-2 read a simpler explanation (`<script>.early`). */
  early: boolean;
  /** The caption under the finished picture. */
  caption: MessageKey;
  /** What a wrong answer to the concept check says. */
  checkHint: MessageKey;
  game?: GameId;
}

export interface Topic {
  /** `g<grade>_<key>`, the Kotlin id. */
  id: string;
  grade: number;
  area: Area;
  /** Where its texts are: `topic.<id>`, `topic.review` for the shared review topic. */
  text: string;
  lessons: string[];
  game?: GameId;
}

export interface Journey {
  id: string;
  /** The journey's own title, or the topic it walks. */
  title: MessageKey;
  lessons: string[];
}

const key = (k: string) => k as MessageKey;

function lesson(
  id: string,
  bank: Bank,
  visual: Visual,
  values: number[],
  options: Partial<Pick<Lesson, "steps" | "script" | "scriptVars" | "caption" | "checkHint" | "game">> = {},
): Lesson {
  const authored = bank === "starter" || bank === "journey";
  return {
    id,
    bank,
    visual,
    values,
    steps: options.steps ?? 3,
    script: options.script ?? `lesson.${id}`,
    scriptVars: options.scriptVars,
    // Starters and journey lessons explain with the lesson's own sentence at every age.
    early: !authored,
    // Starters' pictures are captioned with the lesson's example (Kotlin passes it as the caption).
    caption: options.caption ?? key(bank === "starter" ? `lesson.${id}.example` : `${options.script ?? `lesson.${id}`}.caption`),
    checkHint:
      options.checkHint ??
      key(
        authored
          ? `lesson.${id}.hint`
          : bank === "deep"
            ? "learn.check.hint.deep"
            : bank === "extended"
              ? "learn.check.hint.extended"
              : "learn.check.hint.legacy",
      ),
    game: options.game,
  };
}

const count = (step: number, game: GameId) =>
  lesson(`count_${step}`, "legacy", "steps", [0, step, 2 * step, 3 * step, 4 * step], {
    steps: 4,
    script: "lesson.count",
    scriptVars: { step, two: 2 * step, three: 3 * step, four: 4 * step },
    caption: key(`lesson.count_${step}.example`),
    checkHint: "learn.check.hint.count",
    game,
  });

const LESSON_LIST: Lesson[] = [
  // The first lessons (LearningPathCatalog's pilots).
  count(2, "hunt"),
  count(3, "hunt"),
  count(4, "forest"),
  lesson("add_10", "legacy", "groups", [3, 2], { checkHint: "learn.check.hint.add", game: "operations" }),
  lesson("add_20", "legacy", "groups", [8, 2, 3], { game: "operations" }),
  lesson("multiply_intro", "legacy", "equalGroups", [4, 4, 4], { steps: 4, script: "lesson.groups", checkHint: "learn.check.hint.multiply", game: "operations" }),
  lesson("multiply", "legacy", "equalGroups", [4, 4, 4], { steps: 4, script: "lesson.groups", checkHint: "learn.check.hint.multiply", game: "operations" }),
  lesson("divisible_15", "legacy", "steps", [0, 15, 30, 45, 60], { steps: 4, checkHint: "learn.check.hint.divisible", game: "operations" }),

  // Grade units (ExpandedLessonCatalog).
  lesson("g1_count20", "extended", "place", [1, 4], { game: "hunt" }),
  lesson("g1_takeaway", "extended", "takeAway", [7, 3], { game: "operations" }),
  lesson("g1_shapes", "extended", "shape", [3, 4], { game: "geometry" }),
  lesson("g2_place", "extended", "place", [3, 4], { game: "hunt" }),
  lesson("g2_half", "extended", "fraction", [1, 2], { game: "fractions" }),
  lesson("g2_clock", "extended", "clock", [3, 5], { game: "time" }),
  lesson("g3_third", "extended", "fraction", [1, 3], { game: "fractions" }),
  lesson("g3_money", "extended", "takeAway", [10, 7], { game: "market" }),
  lesson("g3_chart", "extended", "bars", [8, 5]),
  lesson("g4_fraction", "extended", "fraction", [3, 4], { game: "fractions" }),
  lesson("g4_perimeter", "extended", "perimeter", [5, 3], { game: "geometry" }),
  lesson("g4_chart", "extended", "bars", [4, 6, 3]),
  lesson("g5_decimal", "extended", "decimal", [3, 7]),
  lesson("g5_area", "extended", "area", [5, 3], { game: "geometry" }),
  lesson("g5_mean", "extended", "bars", [4, 6, 8]),
  lesson("g6_signed", "extended", "steps", [-6, -3, 0, 3], { steps: 4, checkHint: "learn.check.hint.line" }),
  lesson("g6_ratio", "extended", "bars", [2, 3, 4, 6]),
  lesson("g6_equation", "extended", "equation", [7, 19]),
  lesson("g7_rational", "extended", "fraction", [2, 3], { game: "fractions" }),
  lesson("g7_proportion", "extended", "bars", [2, 6, 4, 12]),
  lesson("g7_equation", "extended", "equation", [3, 5, 20]),
  lesson("g8_gcd", "extended", "factors", [12, 18]),
  lesson("g8_power", "extended", "power", [2, 2, 2]),
  lesson("g8_equation", "extended", "equation", [2, 3, 18]),

  // First lessons of the headings that had none (TopicStarterCatalog).
  lesson("g1_compare", "starter", "bars", [6, 4]),
  lesson("g1_sort_data", "starter", "bars", [4, 3, 2]),
  lesson("g2_corners", "starter", "shape", [3, 4], { game: "geometry" }),
  lesson("g2_simple_table", "starter", "bars", [4, 5, 3]),
  lesson("g3_three_digit", "starter", "equation", [2, 3, 4]),
  lesson("g3_rectangle", "starter", "perimeter", [4, 2], { game: "geometry" }),
  lesson("g4_large_place", "starter", "equation", [4, 2]),
  lesson("g4_time_units", "starter", "equation", [2, 6], { game: "time" }),
  lesson("g5_large_numbers", "starter", "equation", [5, 4]),
  lesson("g5_operation_order", "starter", "equation", [3, 2, 4]),
  lesson("g5_angles", "starter", "angle", [70, 90], { game: "geometry" }),
  lesson("g5_simple_chance", "starter", "fraction", [1, 4]),
  lesson("g6_polygon", "starter", "shape", [3, 4], { game: "geometry" }),
  lesson("g6_area_units", "starter", "area", [6, 4]),
  lesson("g6_data_range", "starter", "bars", [3, 5, 8]),
  lesson("g7_mirror", "starter", "symmetry", [3, 3], { game: "geometry" }),
  lesson("g7_area_compare", "starter", "area", [5, 3]),
  lesson("g7_median", "starter", "bars", [3, 5, 8]),
  lesson("g7_probability", "starter", "fraction", [2, 5]),
  lesson("g8_right_triangle", "starter", "rightTriangle", [3, 4, 5]),
  lesson("g8_prism_volume", "starter", "volume", [3, 2, 2]),
  lesson("g8_data_probability", "starter", "fraction", [2, 5]),

  // Second lessons in a subject (DeepLessonCatalog).
  lesson("g1_make_ten", "deep", "groups", [7, 3], { game: "operations" }),
  lesson("g1_compare_data", "deep", "bars", [6, 4]),
  lesson("g2_quarter", "deep", "fraction", [1, 4], { game: "fractions" }),
  lesson("g2_hundred_place", "deep", "equation", [9, 3]),
  lesson("g3_share_equal", "deep", "equalGroups", [6, 6, 6], { game: "operations" }),
  lesson("g3_quarter_of_set", "deep", "fraction", [1, 4], { game: "fractions" }),
  lesson("g4_same_denominator", "deep", "fraction", [3, 8], { game: "fractions" }),
  lesson("g4_two_step", "deep", "groups", [4, 4, 4, 5]),
  lesson("g5_parentheses", "deep", "groups", [3, 4, 3, 4]),
  lesson("g5_tenths_add", "deep", "decimal", [1, 2]),
  lesson("g6_absolute_value", "deep", "steps", [-8, -4, 0, 4, 8]),
  lesson("g6_pattern_rule", "deep", "steps", [2, 5, 8, 11, 14], { game: "pattern" }),
  lesson("g7_fraction_sum", "deep", "fraction", [5, 8], { game: "fractions" }),
  lesson("g7_percent_quarter", "deep", "fraction", [1, 4]),
  lesson("g8_lcm", "deep", "multiples", [12, 18]),
  lesson("g8_square_root", "deep", "area", [7, 7]),
  lesson("g8_linear_value", "deep", "equation", [3, 2, 14]),
  lesson("g8_coordinate_mirror", "deep", "symmetry", [3, 3], { game: "geometry" }),

  // Journey lessons (LearningJourneyLessonCatalog).
  lesson("g2_backward_count", "journey", "steps", [20, 16, 12, 8, 4], { game: "hunt" }),
  lesson("g2_inverse_ops", "journey", "equation", [7, 4, 11], { game: "operations" }),
  lesson("g3_story_two_step", "journey", "equalGroups", [4, 4, 4, 2]),
  lesson("g3_data_difference", "journey", "bars", [9, 5]),
  lesson("g4_round_tens", "journey", "steps", [1640, 1642, 1644, 1646, 1650]),
  lesson("g4_unit_fraction_compare", "journey", "fraction", [1, 3], { game: "fractions" }),
];

export const LESSONS: Record<string, Lesson> = Object.fromEntries(LESSON_LIST.map((l) => [l.id, l]));

export function questionCount(lesson: Lesson): number {
  return lesson.bank === "deep" || lesson.bank === "journey" ? 8 : 4;
}

/** [topic key, area, lessons, game] per grade, in the Kotlin catalogue's order. */
type Row = [string, Area, string[], GameId?];
const REVIEW: Row = ["review", "review", ["divisible_15", "multiply"], "operations"];
const GRADES: Record<number, Row[]> = {
  1: [
    ["count", "numbers", ["g1_count20"], "hunt"],
    ["compare", "numbers", ["g1_compare"], "hunt"],
    ["rhythm", "numbers", ["count_2"], "hunt"],
    ["addition", "operations", ["add_10", "g1_make_ten"], "operations"],
    ["subtraction", "operations", ["g1_takeaway"], "operations"],
    ["shapes", "geometry", ["g1_shapes"], "geometry"],
    ["data", "data", ["g1_sort_data", "g1_compare_data"]],
  ],
  2: [
    ["place", "numbers", ["g2_place", "g2_hundred_place"], "hunt"],
    ["rhythm", "numbers", ["count_3", "count_4", "g2_backward_count"], "hunt"],
    ["addition", "operations", ["add_20", "g2_inverse_ops"], "operations"],
    ["multiply", "operations", ["multiply_intro"], "operations"],
    ["fractions", "numbers", ["g2_half", "g2_quarter"], "fractions"],
    ["time", "geometry", ["g2_clock"], "time"],
    ["geometry", "geometry", ["g2_corners"], "geometry"],
    ["data", "data", ["g2_simple_table"]],
  ],
  3: [
    ["place", "numbers", ["g3_three_digit"], "hunt"],
    ["rhythm", "numbers", ["count_3", "count_4"], "pattern"],
    ["operations", "operations", ["multiply", "g3_share_equal", "g3_story_two_step"], "operations"],
    ["fractions", "numbers", ["g3_third", "g3_quarter_of_set"], "fractions"],
    ["geometry", "geometry", ["g3_rectangle"], "geometry"],
    ["time", "geometry", ["g3_money"], "market"],
    ["data", "data", ["g3_chart", "g3_data_difference"]],
  ],
  4: [
    ["place", "numbers", ["g4_large_place", "g4_round_tens"], "hunt"],
    ["operations", "operations", ["multiply", "g4_two_step"], "operations"],
    ["patterns", "numbers", ["count_3", "count_4"], "pattern"],
    ["fractions", "numbers", ["g4_fraction", "g4_same_denominator", "g4_unit_fraction_compare"], "fractions"],
    ["geometry", "geometry", ["g4_perimeter"], "geometry"],
    ["measure", "geometry", ["g4_time_units"], "time"],
    ["data", "data", ["g4_chart"]],
  ],
  5: [
    ["numbers", "numbers", ["g5_large_numbers"], "operations"],
    ["fractions", "numbers", ["g5_decimal", "g5_tenths_add"], "fractions"],
    ["operations", "operations", ["g5_operation_order", "g5_parentheses"], "operations"],
    ["geometry", "geometry", ["g5_angles"], "geometry"],
    ["measure", "geometry", ["g5_area"], "geometry"],
    ["data", "data", ["g5_mean"]],
    ["chance", "data", ["g5_simple_chance"]],
    REVIEW,
  ],
  6: [
    ["numbers", "numbers", ["g6_signed", "g6_absolute_value"], "hunt"],
    ["fractions", "numbers", ["g6_ratio"], "fractions"],
    ["algebra", "algebra", ["g6_equation", "g6_pattern_rule"], "pattern"],
    ["geometry", "geometry", ["g6_polygon"], "geometry"],
    ["measure", "geometry", ["g6_area_units"], "geometry"],
    ["data", "data", ["g6_data_range"]],
    REVIEW,
  ],
  7: [
    ["numbers", "numbers", ["g7_rational", "g7_fraction_sum"], "fractions"],
    ["algebra", "algebra", ["g7_equation"], "pattern"],
    ["ratio", "operations", ["g7_proportion", "g7_percent_quarter"], "market"],
    ["transform", "geometry", ["g7_mirror"], "geometry"],
    ["measure", "geometry", ["g7_area_compare"], "geometry"],
    ["data", "data", ["g7_median"]],
    ["prob", "data", ["g7_probability"]],
    REVIEW,
  ],
  8: [
    ["factors", "numbers", ["g8_gcd", "g8_lcm"]],
    ["powers", "numbers", ["g8_power", "g8_square_root"]],
    ["algebra", "algebra", ["g8_equation", "g8_linear_value"]],
    ["geometry", "geometry", ["g8_right_triangle", "g8_coordinate_mirror"], "geometry"],
    ["solids", "geometry", ["g8_prism_volume"], "geometry"],
    ["data", "data", ["g8_data_probability"]],
    REVIEW,
  ],
};

export function topicsFor(grade: number): Topic[] {
  const g = Math.min(8, Math.max(1, Math.round(grade)));
  return GRADES[g].map(([k, area, lessons, game]) => ({
    id: `g${g}_${k}`,
    grade: g,
    area,
    text: k === "review" ? "topic.review" : `topic.g${g}_${k}`,
    lessons,
    game,
  }));
}

/** The grade's lessons in topic order (a lesson in two topics counts once, where it first comes). */
export function lessonsFor(grade: number): Lesson[] {
  const seen = new Set<string>();
  const out: Lesson[] = [];
  for (const topic of topicsFor(grade))
    for (const id of topic.lessons)
      if (!seen.has(id)) {
        seen.add(id);
        out.push(LESSONS[id]);
      }
  return out;
}

export function topicById(id: string): Topic | undefined {
  const grade = Number(/^g(\d)_/.exec(id)?.[1]);
  return grade ? topicsFor(grade).find((topic) => topic.id === id) : undefined;
}

/** The topic a lesson sits in for this grade. */
export function topicOfLesson(grade: number, lessonId: string): Topic | undefined {
  return topicsFor(grade).find((topic) => topic.lessons.includes(lessonId));
}

const AUTHORED: Record<number, [string, string[]][]> = {
  2: [
    ["g2_count_route", ["g2_place", "count_3", "g2_backward_count"]],
    ["g2_operations_route", ["add_20", "g2_inverse_ops", "multiply_intro"]],
    ["g2_fractions_route", ["g2_half", "g2_quarter"]],
  ],
  3: [
    ["g3_operations_route", ["multiply", "g3_story_two_step", "g3_share_equal"]],
    ["g3_data_route", ["g3_chart", "g3_data_difference"]],
    ["g3_fractions_route", ["g3_third", "g3_quarter_of_set"]],
  ],
  4: [
    ["g4_numbers_route", ["g4_large_place", "g4_round_tens"]],
    ["g4_fractions_route", ["g4_fraction", "g4_unit_fraction_compare", "g4_same_denominator"]],
    ["g4_operations_route", ["multiply", "g4_two_step"]],
  ],
};

/**
 * Short connected routes through the grade's lessons: the ones written for grades 2-4, otherwise the grade's first
 * three topics, each its lessons in order (Kotlin's LearningJourneyCatalog).
 */
export function journeysFor(grade: number): Journey[] {
  const authored = AUTHORED[grade];
  if (authored) return authored.map(([id, lessons]) => ({ id, title: key(`journey.${id}`), lessons }));
  return topicsFor(grade)
    .filter((topic) => topic.area !== "review" && topic.lessons.length > 0)
    .slice(0, 3)
    .map((topic, i) => ({ id: `g${grade}_ready_route_${i + 1}`, title: key(`${topic.text}.title`), lessons: topic.lessons.slice(0, 3) }));
}

export function journeyById(grade: number, id: string | null): Journey | undefined {
  return id ? journeysFor(grade).find((journey) => journey.id === id) : undefined;
}

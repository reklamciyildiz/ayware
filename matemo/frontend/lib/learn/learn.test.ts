import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import { t, type MessageKey } from "../i18n";
import { adaptiveQuestion, complexity, focusOf, initialBand, nextBand, reviewAfter, supportQuestion } from "./adaptive";
import { AREAS, journeysFor, LESSONS, lessonsFor, questionCount, topicById, topicsFor } from "./catalog";
import { completed, dueLessons, nextLesson, opened, withSession, type LearnState } from "./progress";
import { question } from "./questions";

const has = (key: string) => key in tr;
const GRADES = [1, 2, 3, 4, 5, 6, 7, 8];
const SEEDS = Array.from({ length: 60 }, (_, i) => 1_700_000_000_000 + i * 7919);

/** Every `{name}` in a text has a value. */
function filled(key: MessageKey, vars?: Record<string, string | number>) {
  const text = t(key, vars);
  expect(text, key).not.toMatch(/\{[a-z]+\}/i);
  return text;
}

describe("the catalogue", () => {
  test("every grade has topics, each lesson in a topic exists, every topic has its texts", () => {
    for (const grade of GRADES) {
      const topics = topicsFor(grade);
      expect(topics.length).toBeGreaterThan(5);
      for (const topic of topics) {
        expect(AREAS).toContain(topic.area);
        for (const suffix of ["title", "summary", "a", "b"]) expect(has(`${topic.text}.${suffix}`), `${topic.text}.${suffix}`).toBe(true);
        for (const id of topic.lessons) expect(LESSONS[id], id).toBeDefined();
        expect(topicById(topic.id)?.id).toBe(topic.id);
      }
    }
  });

  test("every lesson sits in some grade's topic and has its title, teaching text, script and check", () => {
    const placed = new Set(GRADES.flatMap((g) => lessonsFor(g).map((l) => l.id)));
    for (const lesson of Object.values(LESSONS)) {
      expect(placed.has(lesson.id), lesson.id).toBe(true);
      for (const suffix of ["title", "teach", "example", "hint"]) expect(has(`lesson.${lesson.id}.${suffix}`), `${lesson.id}.${suffix}`).toBe(true);
      for (let s = 0; s < lesson.steps; s++) filled(`${lesson.script}.s${s}` as MessageKey, lesson.scriptVars);
      for (const part of ["check", "right", "wrong", "why"]) filled(`${lesson.script}.${part}` as MessageKey, lesson.scriptVars);
      expect(has(`${lesson.script}.s${lesson.steps}`), `${lesson.id} has more steps than it says`).toBe(false);
      filled(lesson.caption, lesson.scriptVars);
      filled(lesson.checkHint);
      if (lesson.bank !== "starter" && lesson.bank !== "journey") {
        filled(`${lesson.script}.headline` as MessageKey, lesson.scriptVars);
        filled(`${lesson.script}.explain` as MessageKey, lesson.scriptVars);
      }
    }
  });

  test("journeys walk real lessons of their grade", () => {
    for (const grade of GRADES) {
      const ids = new Set(lessonsFor(grade).map((l) => l.id));
      const journeys = journeysFor(grade);
      expect(journeys.length).toBe(3);
      for (const journey of journeys) {
        expect(has(journey.title), journey.title).toBe(true);
        expect(journey.lessons.length).toBeGreaterThan(0);
        for (const id of journey.lessons) expect(ids.has(id), `${journey.id}: ${id}`).toBe(true);
      }
    }
  });
});

describe("practice questions", () => {
  test("four different choices, the answer among them, every text filled, the same seed the same question", () => {
    for (const lesson of Object.values(LESSONS))
      for (const seed of SEEDS)
        for (let i = 0; i < questionCount(lesson); i++) {
          const q = question(lesson, seed, i);
          expect(q.choices.length, lesson.id).toBe(4);
          expect(new Set(q.choices).size, lesson.id).toBe(4);
          expect(q.choices, lesson.id).toContain(q.answer);
          for (const c of q.choices) expect(Number.isInteger(c), lesson.id).toBe(true);
          filled(q.prompt.key, q.prompt.vars);
          filled(q.explain.key, q.explain.vars);
          expect(question(lesson, seed, i)).toEqual(q);
        }
  });

  test("questions change with the seed", () => {
    for (const lesson of Object.values(LESSONS)) {
      // These ask the same sentence; their numbers are in the choices and the picture.
      if (["g1_shapes", "g2_corners", "divisible_15"].includes(lesson.id)) continue;
      const prompts = new Set(SEEDS.map((seed) => t(question(lesson, seed, 0).prompt.key, question(lesson, seed, 0).prompt.vars)));
      expect(prompts.size, lesson.id).toBeGreaterThan(3);
    }
  });

  test("bank rules: positive choices, 0-100 for place value, tens for rounding, real denominators", () => {
    for (const seed of SEEDS) {
      for (const id of ["g2_place", "g5_area", "g8_power"]) for (const c of question(LESSONS[id], seed, 0).choices) expect(c).toBeGreaterThan(0);
      for (let i = 0; i < 8; i++) {
        for (const c of question(LESSONS.g2_hundred_place, seed, i).choices) expect(c >= 0 && c <= 100).toBe(true);
        const round = question(LESSONS.g4_round_tens, seed, i);
        expect(round.answer % 10).toBe(0);
        for (const c of round.choices) expect(c % 10 === 0 && c >= 1000 && c <= 9999).toBe(true);
        for (const c of question(LESSONS.g4_unit_fraction_compare, seed, i).choices) expect(c >= 2 && c <= 20).toBe(true);
      }
    }
  });

  test("the answers are right", () => {
    for (const seed of SEEDS) {
      const count = question(LESSONS.count_3, seed, 0);
      expect(count.answer - Number(count.prompt.vars!.c)).toBe(3);
      const lcm = question(LESSONS.g8_lcm, seed, 0);
      const [a, b] = [Number(lcm.prompt.vars!.a), Number(lcm.prompt.vars!.b)];
      expect(lcm.answer % a).toBe(0);
      expect(lcm.answer % b).toBe(0);
      const round = question(LESSONS.g4_round_tens, seed, 0);
      expect(Math.abs(Number(round.prompt.vars!.value) - round.answer)).toBeLessThanOrEqual(5);
    }
  });
});

describe("adapting", () => {
  test("the starting band follows the last run", () => {
    expect(initialBand(0, 5, 5, 5)).toBe("core");
    expect(initialBand(1, 2, 0, 0)).toBe("supported");
    expect(initialBand(1, 0, 0, 1)).toBe("supported");
    expect(initialBand(2, 0, 0, 0)).toBe("extended");
    expect(initialBand(1, 0, 0, 0)).toBe("core");
    expect(nextBand("extended", 1, false, false)).toBe("supported");
    expect(nextBand("supported", 0, false, false)).toBe("core");
    expect(nextBand("core", 0, false, false)).toBe("extended");
  });

  test("an easier band gives a question no harder, a harder band no easier, and both stay put", () => {
    for (const lesson of Object.values(LESSONS)) {
      const core = complexity(adaptiveQuestion(lesson, SEEDS[0], 1, "core"));
      const easy = adaptiveQuestion(lesson, SEEDS[0], 1, "supported");
      expect(complexity(easy)).toBeLessThanOrEqual(core);
      expect(complexity(adaptiveQuestion(lesson, SEEDS[0], 1, "extended"))).toBeGreaterThanOrEqual(core);
      expect(adaptiveQuestion(lesson, SEEDS[0], 1, "supported")).toEqual(easy);
    }
  });

  test("a support question is another question", () => {
    for (const lesson of Object.values(LESSONS)) {
      if (lesson.id === "g1_shapes" || lesson.id === "g2_corners") continue;
      const q = question(lesson, SEEDS[1], 0);
      const s = supportQuestion(lesson, SEEDS[1], 0, q);
      expect(t(s.prompt.key, s.prompt.vars) !== t(q.prompt.key, q.prompt.vars) || s.answer !== q.answer, lesson.id).toBe(true);
    }
  });

  test("focus from the lesson id, as Kotlin", () => {
    expect(focusOf("g3_chart")).toBe("data");
    expect(focusOf("g4_round_tens")).toBe("rounding");
    expect(focusOf("count_2")).toBe("pattern");
    expect(focusOf("g2_half")).toBe("fractions");
    expect(focusOf("g6_signed")).toBe("signs");
    expect(focusOf("multiply")).toBe("grouping");
    expect(focusOf("add_10")).toBe("counting");
  });

  test("review days", () => {
    expect(reviewAfter({ wrong: 3, hints: 0, conceptErrors: 0, focusAttempts: 0 }, 0).days).toBe(1);
    expect(reviewAfter({ wrong: 1, hints: 0, conceptErrors: 0, focusAttempts: 0 }, 2)).toEqual({ days: 2, cleanStreak: 0 });
    expect(reviewAfter({ wrong: 0, hints: 0, conceptErrors: 0, focusAttempts: 0 }, 0)).toEqual({ days: 3, cleanStreak: 1 });
    expect(reviewAfter({ wrong: 0, hints: 0, conceptErrors: 0, focusAttempts: 0 }, 2)).toEqual({ days: 7, cleanStreak: 3 });
    expect(reviewAfter({ wrong: 1, hints: 0, conceptErrors: 0, focusAttempts: 2 }, 0).days).toBe(1);
  });
});

describe("progress", () => {
  const NOW = 1_800_000_000_000;

  test("open, answer, finish, review, open again", () => {
    let state: LearnState = { lessons: {} };
    state = opened(state, "add_10", NOW);
    expect(state.last).toBe("add_10");
    const seed = state.lessons.add_10.session!.seed;
    // Reopening keeps the run.
    state = withSession(state, "add_10", () => ({ stage: 2, index: 2, wrong: 1 }));
    state = opened(state, "add_10", NOW + 5);
    expect(state.lessons.add_10.session!.seed).toBe(seed);
    expect(state.lessons.add_10.session!.index).toBe(2);

    state = completed(state, "add_10", NOW);
    const rec = state.lessons.add_10;
    expect(rec.done).toBe(true);
    expect(rec.best).toBe(80);
    expect(rec.runs).toBe(1);
    expect(rec.reviewAt).toBe(NOW + 2 * 86_400_000);
    expect(completed(state, "add_10", NOW)).toBe(state);

    expect(dueLessons(state, 1, NOW)).toEqual([]);
    expect(dueLessons(state, 1, NOW + 3 * 86_400_000)).toEqual(["add_10"]);

    // A finished lesson starts over with new numbers, at the band its last run earned.
    state = opened(state, "add_10", NOW + 99);
    expect(state.lessons.add_10.session!.stage).toBe(0);
    expect(state.lessons.add_10.session!.seed).toBe(NOW + 99);
    expect(state.lessons.add_10.session!.bands[0]).toBe("core");
  });

  test("the next lesson: the unfinished one left open, else the first unfinished", () => {
    let state: LearnState = { lessons: {} };
    expect(nextLesson(state, 1)).toBe(lessonsFor(1)[0].id);
    state = opened(state, "g1_takeaway", NOW);
    expect(nextLesson(state, 1)).toBe("g1_takeaway");
    state = completed(state, "g1_takeaway", NOW);
    expect(nextLesson(state, 1)).toBe(lessonsFor(1)[0].id);
  });
});

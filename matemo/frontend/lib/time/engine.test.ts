import { describe, expect, test } from "bun:test";
import tr from "../../locales/tr";
import {
  addDays,
  advance,
  begin,
  beginEndless,
  check,
  classicTask,
  clock,
  correctOrder,
  currentTask,
  dateCode,
  explanation,
  handAngle,
  hint,
  initialMinute,
  isChoice,
  isValid,
  pushEvent,
  ready,
  score,
  setCursor,
  setDate,
  setPick,
  stars,
  STOPS,
  STOPS_PER_WORLD,
  specId,
  task,
  undoEvent,
  weekday,
  wellFormed,
  WORLDS,
  type Task,
  type Text,
  type TimeRun,
} from "./engine";

/** Gives the right answer to the task on the board. */
function answer(r: TimeRun, t: Task): TimeRun {
  if (t.world === "calendar") return setDate(r, t.answerDate);
  if (t.world === "route") return correctOrder(t).reduce(pushEvent, r);
  if (isChoice(t)) return setPick(r, t.right);
  return setCursor(r, t.answer);
}
/** Gives a wrong one (and takes back a wrong route, so the right one can follow). */
function slip(r: TimeRun, t: Task): TimeRun {
  if (t.world === "calendar") return check(setDate(r, addDays(t.answerDate, 1)));
  if (t.world === "route") {
    let after = check([...correctOrder(t)].reverse().reduce(pushEvent, r));
    while (after.route.length) after = undoEvent(after);
    return after;
  }
  if (isChoice(t)) return check(setPick(r, (t.right + 1) % t.choices.length));
  return check(setCursor(r, t.world === "train" ? t.start : t.answer + 1));
}
/** Every key a text uses, its own values' too. */
const keysOf = (text: Text | null | undefined): string[] =>
  text ? [text.key, ...Object.values(text.vars ?? {}).flatMap((v) => (typeof v === "object" ? keysOf(v) : []))] : [];
const textsOf = (t: Task) => [t.ask, t.way, t.explain, t.target, t.trip, ...t.choices, ...t.events.flatMap((e) => [e.label, e.shown])];

/** Answers every stop (wrong once on the first `slips`). */
function play(run: TimeRun, slips = 0) {
  let r = run;
  for (let guard = 0; !r.completed && guard < 200; guard++) {
    const t = currentTask(r)!;
    if (slips > 0) {
      r = slip(r, t);
      expect(r.solved).toBe(false);
      slips--;
    }
    r = check(answer(r, t));
    expect(r.solved).toBe(true);
    expect(isValid(r)).toBe(true);
    r = advance(r);
  }
  return r;
}

describe("time tower engine", () => {
  test("calendar arithmetic", () => {
    expect(addDays(dateCode(2024, 2, 28), 1)).toBe(dateCode(2024, 2, 29));
    expect(addDays(dateCode(2025, 2, 28), 1)).toBe(dateCode(2025, 3, 1));
    expect(addDays(dateCode(2026, 12, 31), 1)).toBe(dateCode(2027, 1, 1));
    expect(addDays(dateCode(2027, 1, 1), -1)).toBe(dateCode(2026, 12, 31));
    expect(weekday(dateCode(2000, 1, 1))).toBe(5);
    expect(weekday(dateCode(2026, 12, 6))).toBe(6);
  });

  test("a run saved before the grade's own tasks: the Kotlin app's tasks, in range, worlds in order", () => {
    for (let grade = 1; grade <= 8; grade++) {
      for (const d of [0, 1, 2] as const) {
        for (let seed = 1; seed <= 12; seed++) {
          for (let i = 0; i < STOPS; i++) {
            const t = classicTask(seed * 4099, grade, d, i);
            expect(t.world).toBe(WORLDS[Math.floor(i / 5)]);
            expect(tr[`time.${explanation(t).key}` as keyof typeof tr]).toBeDefined();
            if (t.world === "clock" || t.world === "read") {
              expect(t.answer % t.step).toBe(0);
              expect(t.answer).toBeGreaterThanOrEqual(300);
              expect(t.answer).toBeLessThan(23 * 60);
            } else if (t.world === "train") {
              expect(t.answer).toBe(t.start + t.elapsed);
              expect(t.elapsed % t.step).toBe(0);
              expect(t.range).toBeGreaterThan(t.elapsed);
            } else if (t.world === "calendar") {
              expect(addDays(t.firstDate, t.days)).toBe(t.answerDate);
            } else {
              expect(t.events.length).toBe(grade <= 2 ? 3 : grade <= 4 ? 4 : 5);
              expect(new Set(t.events.map((e) => e.minute)).size).toBe(t.events.length);
            }
          }
        }
      }
    }
  });

  test("a round is one world's five tasks, the tower's own", () => {
    WORLDS.forEach((world, w) => {
      let r = begin(808, 4, 1, w);
      for (let i = 0; i < STOPS_PER_WORLD; i++) {
        expect(currentTask(r)).toEqual(task(808, 4, 1, w * STOPS_PER_WORLD + i));
        const t = currentTask(r)!;
        expect(t.world).toBe(world);
        r = advance(check(answer(r, t)));
      }
      expect(r.completed).toBe(true);
      expect(r.index).toBe(STOPS_PER_WORLD);
      expect(currentTask(r)).toBeNull();
    });
  });

  test("a clean round is three stars; one slip still three, more cost them", () => {
    const clean = play(begin(777, 3, 1, 0));
    expect(clean.completed).toBe(true);
    expect(clean.clean).toBe(5);
    expect(clean.bestStreak).toBe(5);
    expect(stars(clean)).toBe(3);
    expect(score(clean)).toBe(100);
    expect(isValid(clean)).toBe(true);

    expect(stars(play(begin(777, 5, 2, 1), 1))).toBe(3);
    expect(stars(play(begin(777, 5, 2, 1), 2))).toBe(2);
    expect(stars(play(begin(777, 1, 0, 4), 3))).toBe(1);
    expect(play(hint(begin(9, 2, 0, 2))).clean).toBe(4);
  });

  test("the train stays on its rail and its step; check waits for a date and a full route", () => {
    const r = begin(31, 4, 1, 2);
    const t = currentTask(r)!;
    expect(t.world).toBe("train");
    expect(setCursor(r, t.start - 100).cursor).toBe(t.start);
    expect(setCursor(r, t.start + t.range + 500).cursor).toBe(t.start + t.range);
    expect((setCursor(r, t.start + t.step + 1).cursor - t.start) % t.step).toBe(0);

    const calendar = begin(31, 4, 1, 3);
    expect(currentTask(calendar)!.world).toBe("calendar");
    expect(ready(calendar)).toBe(false);
    expect(check(calendar)).toBe(calendar);
  });

  test("a saved run is checked; a broken one is refused", () => {
    const run = begin(55, 2, 0, 1);
    expect(isValid(run)).toBe(true);
    expect(isValid({ ...run, solved: true })).toBe(false);
    expect(isValid({ ...run, grade: 9 })).toBe(false);
    expect(isValid({ ...run, route: [1] })).toBe(false);
    expect(isValid({ ...run, world: 5 })).toBe(false);
    // A round saved before rounds were worlds (the whole tower, no world) is let go.
    expect(isValid({ ...run, world: undefined })).toBe(false);
    expect(isValid({ ...beginEndless(55, 2, 0), world: 0 })).toBe(false);
    expect(isValid(null)).toBe(false);
  });

  test("clock text", () => {
    expect(clock(7 * 60 + 5)).toBe("07:05");
    expect(clock(1440 + 30)).toBe("00:30");
  });
});

describe("endless round", () => {
  const right = (run: TimeRun) => advance(check(answer(run, currentTask(run)!)));
  const wrong = (run: TimeRun) => slip(run, currentTask(run)!);

  test("goes past the last stop, each lap with new tasks", () => {
    let run = beginEndless(42, 4, 1);
    for (let i = 0; i < STOPS + 2; i++) run = right(run);
    expect(run.completed).toBe(false);
    expect(run.index).toBe(STOPS + 2);
    expect(isValid(run)).toBe(true);
    expect(currentTask(run)!.world).toBe(task(42, 4, 1, 2).world);
    expect(currentTask(run)).not.toEqual(task(42, 4, 1, 2));
  });

  test("three wrong checks end it; no stars, the score is the right answers", () => {
    let run = beginEndless(9, 3, 0);
    for (let i = 0; i < 3; i++) run = right(run);
    run = wrong(run);
    run = wrong(run);
    expect(run.completed).toBe(false);
    run = wrong(run);
    expect(run.completed).toBe(true);
    expect(isValid(run)).toBe(true);
    expect(stars(run)).toBe(0);
    expect(score(run)).toBe(3);
  });
});

describe("grade × level follows the MEB programme", () => {
  const all = (grade: number, d: 0 | 1 | 2, world: number, seeds = 30) =>
    Array.from({ length: seeds }, (_, s) => Array.from({ length: STOPS_PER_WORLD }, (_, i) => task(s * 7919 + 13, grade, d, world * STOPS_PER_WORLD + i))).flat();
  const W = (name: (typeof WORLDS)[number]) => WORLDS.indexOf(name);
  const vars = (t: Task) => (t.ask?.vars ?? {}) as Record<string, number>;

  test("every task is whole, every text is in Turkish, the right answer is taken and a wrong one is not", () => {
    for (let grade = 1; grade <= 8; grade++)
      for (const d of [0, 1, 2] as const)
        WORLDS.forEach((_, w) => {
          const tasks = all(grade, d, w, 12);
          for (const t of tasks) {
            expect(wellFormed(t)).toBe(true);
            for (const key of textsOf(t).flatMap(keysOf)) expect(tr[`time.${key}` as keyof typeof tr]).toBeDefined();
          }
          for (let s = 0; s < 4; s++) {
            const done = play(begin(s * 31 + 7, grade, d, w), 1);
            expect(done.completed).toBe(true);
          }
        });
  }, 60_000);

  test("a round's five tasks are five different ones, not one question with its choices shuffled", () => {
    for (let grade = 1; grade <= 8; grade++)
      for (const d of [0, 1, 2] as const)
        WORLDS.forEach((_, w) => {
          for (let s = 1; s <= 10; s++) {
            const five = Array.from({ length: STOPS_PER_WORLD }, (_, i) => specId(task(s * 101, grade, d, w * STOPS_PER_WORLD + i)));
            expect(new Set(five).size).toBe(STOPS_PER_WORLD);
          }
        });
  }, 60_000);

  test("first grade: whole hours on the dial, the parts of the day, the days of the week", () => {
    for (const d of [0, 1, 2] as const) {
      for (const t of all(1, d, W("clock"))) {
        expect(t.twelve).toBe(true);
        expect(t.step).toBe(60);
        expect(t.answer % 60).toBe(0);
      }
      for (const t of all(1, d, W("read"))) expect(isChoice(t) && t.show % 60 === 0).toBe(true);
      for (const t of all(1, d, W("train"))) expect(t.elapsed % 60 === 0 && t.start + t.elapsed <= 12 * 60).toBe(true);
      for (const t of all(1, d, W("calendar"))) expect(Math.abs(t.days)).toBeLessThanOrEqual(7);
    }
    for (const t of all(1, 0, W("route"))) expect(t.events.every((e) => e.shown?.key.startsWith("dayPart."))).toBe(true);
  });

  test("second grade: whole and half hours, then quarters; durations from a minute to a year", () => {
    for (const t of all(2, 0, W("clock"))) expect([0, 30]).toContain(t.answer % 60);
    const quarters = all(2, 1, W("clock")).map((t) => t.answer % 60);
    expect(quarters.every((m) => m % 15 === 0)).toBe(true);
    expect(quarters.filter((m) => m === 15 || m === 45).length).toBeGreaterThan(quarters.length / 2);
    for (const t of all(2, 1, W("read"))) expect(t.show % 15).toBe(0);
    for (const t of all(2, 2, W("read"))) expect(isChoice(t)).toBe(false);
    for (const t of all(2, 2, W("route"))) expect(t.ask!.key).toBe("ask.orderLength");
  });

  test("third grade: to the minute on a Roman dial, then the 24-hour day", () => {
    for (const t of all(3, 1, W("clock"))) {
      expect(t.roman).toBe(true);
      expect(t.answer % 5).not.toBe(0);
    }
    const day = all(3, 2, W("clock"));
    expect(day.every((t) => !t.twelve)).toBe(true);
    expect(day.some((t) => t.answer >= 13 * 60)).toBe(true);
    expect(day.some((t) => t.answer < 12 * 60)).toBe(true);
    // Not twelve: the same dial in the other half of the day is wrong.
    const r = begin(5, 3, 2, W("clock"));
    const t = currentTask(r)!;
    expect(check(setCursor(r, (t.answer + 720) % 1440)).solved).toBe(false);
    for (const x of all(3, 2, W("train"))) expect(x.trip!.vars!.d).toMatchObject({ key: "dur.s" });
  });

  test("fourth grade: the hands' angle by its kind; journeys of several parts", () => {
    for (const d of [0, 1] as const)
      for (const t of all(4, d, W("read"))) {
        const a = handAngle(t.show);
        const kind = a < 90 ? "acute" : a === 90 ? "right" : a < 180 ? "obtuse" : "straight";
        expect(t.choices[t.right].key).toBe(`angle.${kind}`);
        if (a !== 90 && a !== 180) expect(Math.abs(a - 90)).toBeGreaterThanOrEqual(15);
      }
    for (const t of all(4, 0, W("train"))) expect(t.elapsed).toBe(vars(t).k * vars(t).a);
  });

  test("fifth grade: the time between two clock times, to the minute, across midnight", () => {
    for (const t of all(5, 1, W("read"))) {
      expect(isChoice(t)).toBe(true);
      expect(t.choices[t.right].key.startsWith("dur.")).toBe(true);
    }
    expect(all(5, 1, W("train")).every((t) => t.start + t.elapsed > 1440)).toBe(true);
    expect(all(5, 0, W("clock")).every((t) => t.step === 1)).toBe(true);
  });

  test("sixth grade: 30° between the numbers; the hands at every right time make the angle asked", () => {
    for (const t of all(6, 0, W("clock"))) for (const m of t.accept) expect(handAngle(m)).toBe(vars(t).a);
    for (const t of all(6, 1, W("clock"))) for (const m of t.accept) expect(handAngle(m)).toBe(vars(t).a);
    for (const t of all(6, 0, W("read"))) expect(t.choices[t.right].vars!.a).toBe(String(handAngle(t.show)));
    // Twelve: the same dial in the afternoon is right as well.
    const r = begin(8, 6, 0, W("clock"));
    const t = currentTask(r)!;
    expect(check(setCursor(r, t.accept[0] + 720)).solved).toBe(true);
    for (const x of all(6, 0, W("calendar"))) expect(x.days % vars(x).a === 0 && x.days % vars(x).b === 0).toBe(true);
  });

  test("seventh grade: unit rates (the programme's 5 km in 17 minutes), the way not a multiple", () => {
    for (const t of all(7, 0, W("train"))) {
      const { a, t: min, d } = vars(t);
      expect(t.elapsed * a).toBe(d * min);
      expect(d % a).not.toBe(0);
    }
    for (const t of all(7, 2, W("calendar"))) expect(t.ask!.key).toBe("ask.equation");
  });

  test("eighth grade: powers, square roots and linear functions of time", () => {
    for (const t of all(8, 1, W("train"))) {
      const { m, c, d } = vars(t);
      expect(m * t.elapsed + c).toBe(d);
    }
    for (const t of all(8, 0, W("calendar"))) expect([16, 25, 27, 32, 36, 49, 64, 81]).toContain(t.days);
    for (const t of all(8, 0, W("read"))) expect(t.choices[t.right].vars!.a).toBe(String(6 * (t.show % 60)));
  });

  test("each level asks something else: a level's tasks are not the next one's", () => {
    for (let grade = 1; grade <= 8; grade++)
      WORLDS.forEach((_, w) => {
        const ids = [0, 1, 2].map((d) => new Set(all(grade, d as 0 | 1 | 2, w, 20).map((t) => JSON.stringify([t.ask, t.target, t.show, t.choices, t.trip, t.start, t.elapsed, t.days, t.events]))));
        for (const [a, b] of [
          [0, 1],
          [1, 2],
        ]) {
          const shared = [...ids[a]].filter((x) => ids[b].has(x)).length;
          expect(shared / ids[a].size).toBeLessThan(0.1);
        }
      });
  }, 60_000);

  test("choices are picked, and picked again after a wrong check", () => {
    let r = begin(3, 4, 0, W("read"));
    const t = currentTask(r)!;
    expect(isChoice(t)).toBe(true);
    expect(r.cursor).toBe(-1);
    expect(ready(r)).toBe(false);
    expect(setCursor(r, 100)).toBe(r);
    r = check(setPick(r, (t.right + 1) % t.choices.length));
    expect(r.solved).toBe(false);
    expect(isValid(r)).toBe(true);
    expect(setPick(r, 99)).toBe(r);
    r = check(setPick(r, t.right));
    expect(r.solved).toBe(true);
    expect(isValid(r)).toBe(true);
    expect(advance(r).pick).toBe(-1);
  });

  test("the clock starts off every right time", () => {
    for (let grade = 1; grade <= 8; grade++)
      for (const d of [0, 1, 2] as const)
        for (let s = 1; s <= 20; s++) {
          const r = begin(s * 17, grade, d, 0);
          expect(check(r).solved).toBe(false);
        }
  });

  test("a run saved before keeps the Kotlin app's tasks", () => {
    const { v: _v, pick: _p, ...old } = begin(4242, 5, 1, 2);
    const run = { ...old, cursor: initialMinute(classicTask(4242, 5, 1, 2 * STOPS_PER_WORLD)) } as TimeRun;
    expect(isValid(run)).toBe(true);
    expect(currentTask(run)).toEqual(classicTask(4242, 5, 1, 2 * STOPS_PER_WORLD));
    const done = play(run);
    expect(done.completed).toBe(true);
    expect(done.v).toBeUndefined();
    expect(isValid({ ...run, pick: 0 })).toBe(false);
  });
});

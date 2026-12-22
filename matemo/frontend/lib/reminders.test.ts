import { describe, expect, test } from "bun:test";
import { planReminders, REMINDER_DAYS } from "./reminders";

describe("reminders", () => {
  test("today's while its hour is ahead and stops are left, then one a day for the week", () => {
    const plan = planReminders(new Date(2026, 11, 7, 10, 30), 19, 3);
    expect(plan.length).toBe(REMINDER_DAYS);
    expect(plan[0].at).toEqual(new Date(2026, 11, 7, 19, 0));
    expect(plan[0].left).toBe(3);
    expect(plan[1].at).toEqual(new Date(2026, 11, 8, 19, 0));
    expect(plan[1].left).toBeNull();
    expect(new Set(plan.map((r) => r.id)).size).toBe(plan.length);
  });

  test("no reminder today once the path is done or the hour has passed", () => {
    expect(planReminders(new Date(2026, 11, 7, 10), 19, 0)[0].at).toEqual(new Date(2026, 11, 8, 19, 0));
    const late = planReminders(new Date(2026, 11, 7, 19, 30), 19, 2);
    expect(late.length).toBe(REMINDER_DAYS - 1);
    expect(late[0].at).toEqual(new Date(2026, 11, 8, 19, 0));
  });

  test("across the end of the month", () => {
    const plan = planReminders(new Date(2026, 11, 30, 20), 18, 1);
    expect(plan.map((r) => r.at.getDate())).toEqual([31, 1, 2, 3, 4, 5]);
  });
});

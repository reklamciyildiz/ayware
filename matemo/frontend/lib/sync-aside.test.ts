import { describe, expect, test } from "bun:test";
import { arrive, depart, isPupilUid, notThePupils, type Link, type Stored } from "./sync-aside";

const parentLink: Link = { uid: "parent-1", childId: "c1", childName: "Ece", childGrade: 3, version: 7, syncedAt: 1 };

// A sibling's device: progress, the device's own things, a round in progress.
const sibling = {
  "mm.stars": '{"space.0":3}',
  "mm.name": '"Ece"',
  "mm.learn": '{"lessons":{"g3-a":{"done":true}}}',
  "mm.audio": '{"music":false}',
  "mm.space.run": '{"q":4}',
  "mm.sync": "{}",
};

describe("a pupil signs in on a device with someone's progress", () => {
  test("the progress goes aside as it is, with its sync times and tie, and leaves the screen", () => {
    const before: Stored = { times: { "mm.stars": 100 }, link: parentLink };
    const { stored, clear } = arrive(sibling, before, "school:p1");
    expect(clear.sort()).toEqual(["mm.learn", "mm.name", "mm.space.run", "mm.stars"]);
    expect(stored).toEqual({
      times: {},
      pupil: "school:p1",
      aside: {
        values: {
          "mm.stars": sibling["mm.stars"],
          "mm.name": sibling["mm.name"],
          "mm.learn": sibling["mm.learn"],
          "mm.space.run": sibling["mm.space.run"],
        },
        times: { "mm.stars": 100 },
        link: parentLink,
      },
    });
    // No tie yet: nothing of the sibling's can reach the school's account.
    expect(stored.link).toBeUndefined();
  });

  test("the device's own things stay", () => {
    const { clear } = arrive(sibling, { times: {} }, "school:p1");
    for (const key of ["mm.audio", "mm.sync"]) expect(clear).not.toContain(key);
  });

  test("a sibling's half round and result page go aside: the pupil can't finish them into the school's account", () => {
    const device = { ...sibling, "mm.maze.last": '{"stars":2}' };
    const { stored, clear } = arrive(device, { times: {} }, "school:p1");
    expect(clear).toContain("mm.space.run");
    expect(clear).toContain("mm.maze.last");
    expect(stored.aside?.values["mm.space.run"]).toBe(sibling["mm.space.run"]);
    expect(stored.aside?.times).toEqual({}); // rounds never travel: no sync time
  });

  test("an empty device sets aside nothing", () => {
    const { stored, clear } = arrive({ "mm.audio": "{}" }, { times: {} }, "school:p1");
    expect(clear).toEqual([]);
    expect(stored.aside).toEqual({ values: {}, times: {} });
  });

  test("a previous pupil whose leaving wasn't seen: its records are cleared, not set aside for the next", () => {
    const first = arrive(sibling, { times: {}, link: parentLink }, "school:p1").stored;
    const held: Stored = { ...first, times: { "mm.stars": 5 }, link: { ...parentLink, uid: "school:p1" } };
    const pupilsDevice = { "mm.stars": '{"maze.0":1}' };
    const { stored, clear } = arrive(pupilsDevice, held, "school:p2");
    expect(clear).toEqual(["mm.stars"]);
    expect(stored.aside).toEqual(first.aside);
    expect(stored.pupil).toBe("school:p2");
  });
});

describe("the pupil signs out", () => {
  test("its records go, the progress from before comes back with its tie", () => {
    const arrived = arrive(sibling, { times: { "mm.stars": 100 }, link: parentLink }, "school:p1").stored;
    const pupilsDevice = { "mm.stars": '{"maze.0":2}', "mm.wallet": '{"spent":3}', "mm.audio": "{}" };
    const held: Stored = { ...arrived, times: { "mm.stars": 9, "mm.wallet": 9 }, link: { ...parentLink, uid: "school:p1" } };
    const { stored, clear, restore } = depart(pupilsDevice, held);
    expect(clear).toEqual(["mm.wallet"]); // mm.stars is overwritten by the restore
    expect(restore).toEqual({
      "mm.stars": sibling["mm.stars"],
      "mm.name": sibling["mm.name"],
      "mm.learn": sibling["mm.learn"],
      "mm.space.run": sibling["mm.space.run"],
    });
    expect(stored).toEqual({ times: { "mm.stars": 100 }, link: parentLink });
  });

  test("the pupil's own half round leaves with it, not left for the next player", () => {
    const held: Stored = { times: {}, pupil: "school:p1", aside: { values: {}, times: {} } };
    const { clear } = depart({ "mm.time.run": '{"q":2}', "mm.time.last": "{}", "mm.audio": "{}" }, held);
    expect(clear.sort()).toEqual(["mm.time.last", "mm.time.run"]);
  });

  test("a device that had nothing is left with nothing and no tie", () => {
    const held: Stored = { times: { "mm.stars": 9 }, pupil: "school:p1", aside: { values: {}, times: {} } };
    const { stored, clear, restore } = depart({ "mm.stars": "{}", "mm.back": "[]" }, held);
    expect(clear).toEqual(["mm.stars"]);
    expect(restore).toEqual({});
    expect(stored).toEqual({ times: {} });
  });

  test("arriving and leaving gives the device back exactly", () => {
    const before: Stored = { times: { "mm.name": 3 }, link: parentLink };
    const { stored: held, clear } = arrive(sibling, before, "school:p1");
    const device: Record<string, string> = { ...sibling };
    for (const key of clear) delete device[key];
    device["mm.grade"] = "5"; // the pupil played
    const out = depart(device, { ...held, times: { "mm.grade": 1 } });
    for (const key of out.clear) delete device[key];
    Object.assign(device, out.restore);
    expect(device).toEqual(sibling);
    expect(out.stored).toEqual(before);
  });
});

describe("records that aren't the pupil's", () => {
  test("while a pupil holds the device, a synced record without a sync time is not sent", () => {
    const stored: Stored = { times: { "mm.stars": 1 }, pupil: "school:p1" };
    expect(notThePupils({ "mm.stars": "{}", "mm.wallet": "{}", "mm.audio": "{}" }, stored)).toEqual(["mm.wallet"]);
  });

  test("a parent's device is left alone", () => {
    expect(notThePupils({ "mm.wallet": "{}" }, { times: {}, link: parentLink })).toEqual([]);
  });

  test("a pupil's account is told by its uid", () => {
    expect(isPupilUid("school:7f3a")).toBe(true);
    expect(isPupilUid("Xb12firebase")).toBe(false);
  });
});

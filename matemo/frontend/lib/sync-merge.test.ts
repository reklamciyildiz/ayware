import { describe, expect, test } from "bun:test";
import { emptyDoc, isSynced, mergeDocs, toDoc, type SyncDoc } from "./sync-merge";

const doc = (values: Record<string, unknown>, times: Record<string, number> = {}): SyncDoc => ({
  format: 1,
  values: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === null ? null : JSON.stringify(v)])),
  times,
});

describe("which records travel", () => {
  test("progress does, the device's own things don't", () => {
    expect(isSynced("mm.stars")).toBe(true);
    expect(isSynced("mm.hunt.records")).toBe(true);
    expect(isSynced("mm.wallet")).toBe(true);
    for (const key of ["mm.account", "mm.sync", "mm.premium", "mm.premiumCode", "mm.audio", "mm.time.run", "mm.time.last", "other"]) {
      expect(isSynced(key)).toBe(false);
    }
  });

  test("a stored document drops what doesn't travel and broken times", () => {
    const read = toDoc({ values: { "mm.name": '"Ada"', "mm.premium": "{}", "mm.grade": 3 }, times: { "mm.name": 5, "mm.grade": 1, "mm.x": "a" } });
    expect(read.values).toEqual({ "mm.name": '"Ada"' });
    expect(read.times).toEqual({ "mm.name": 5 });
    expect(toDoc(null)).toEqual(emptyDoc());
  });
});

describe("meeting", () => {
  test("the later write wins, both ways", () => {
    const local = doc({ "mm.name": "Ada", "mm.wallet": { coins: 5 } }, { "mm.name": 20, "mm.wallet": 10 });
    const remote = doc({ "mm.name": "Can", "mm.wallet": { coins: 9 } }, { "mm.name": 15, "mm.wallet": 30 });
    const { doc: merged, toLocal, remoteChanged } = mergeDocs(local, remote);
    expect(merged.values["mm.name"]).toBe('"Ada"');
    expect(merged.values["mm.wallet"]).toBe('{"coins":9}');
    expect(toLocal).toEqual(["mm.wallet"]);
    expect(remoteChanged).toBe(true);
  });

  test("a record from before syncing (no time) gives way to the account's", () => {
    const { doc: merged, toLocal } = mergeDocs(doc({ "mm.grade": 2 }), doc({ "mm.grade": 4 }, { "mm.grade": 1 }));
    expect(merged.values["mm.grade"]).toBe("4");
    expect(toLocal).toEqual(["mm.grade"]);
  });

  test("records on one side only go to the other", () => {
    const { doc: merged, toLocal, remoteChanged } = mergeDocs(doc({ "mm.a.records": { x: 1 } }, { "mm.a.records": 3 }), doc({ "mm.b.records": { y: 2 } }, { "mm.b.records": 4 }));
    expect(Object.keys(merged.values).sort()).toEqual(["mm.a.records", "mm.b.records"]);
    expect(toLocal).toEqual(["mm.b.records"]);
    expect(remoteChanged).toBe(true);
  });

  test("nothing new: nothing to save, nothing to change", () => {
    const same = doc({ "mm.name": "Ada" }, { "mm.name": 3 });
    expect(mergeDocs(same, structuredClone(same))).toMatchObject({ toLocal: [], remoteChanged: false });
  });

  test("a removal travels as null and wins when later", () => {
    const local = doc({ "mm.review": null }, { "mm.review": 50 });
    const remote = doc({ "mm.review": { q: 1 } }, { "mm.review": 40 });
    const { doc: merged, toLocal, remoteChanged } = mergeDocs(local, remote);
    expect(merged.values["mm.review"]).toBeNull();
    expect(toLocal).toEqual([]);
    expect(remoteChanged).toBe(true);
  });

  test("stars and best results keep both devices' best", () => {
    const local = doc({ "mm.stars": { a: 3, b: 1 }, "mm.hunt.records": { l1: { runs: 4, bestStars: 2, bestScore: 80 } } }, { "mm.stars": 10, "mm.hunt.records": 10 });
    const remote = doc({ "mm.stars": { b: 2, c: 1 }, "mm.hunt.records": { l1: { runs: 2, bestStars: 3, bestScore: 60 }, l2: { runs: 1, bestStars: 1, bestScore: 10 } } }, { "mm.stars": 20, "mm.hunt.records": 20 });
    const { doc: merged, toLocal, remoteChanged } = mergeDocs(local, remote);
    expect(JSON.parse(merged.values["mm.stars"]!)).toEqual({ a: 3, b: 2, c: 1 });
    expect(JSON.parse(merged.values["mm.hunt.records"]!)).toEqual({
      l1: { runs: 4, bestStars: 3, bestScore: 80 },
      l2: { runs: 1, bestStars: 1, bestScore: 10 },
    });
    expect(toLocal.sort()).toEqual(["mm.hunt.records", "mm.stars"]);
    expect(remoteChanged).toBe(true);
  });

  test("the app's time keeps the larger of each day, not the later write and not the sum", () => {
    const local = doc({ "mm.time": { "2026-12-22": 600, "2026-12-23": 120 } }, { "mm.time": 50 });
    const remote = doc({ "mm.time": { "2026-12-23": 900, "2026-12-24": 60 } }, { "mm.time": 10 });
    const { doc: merged, toLocal, remoteChanged } = mergeDocs(local, remote);
    expect(JSON.parse(merged.values["mm.time"]!)).toEqual({ "2026-12-22": 600, "2026-12-23": 900, "2026-12-24": 60 });
    expect(toLocal).toEqual(["mm.time"]);
    expect(remoteChanged).toBe(true);
    // The same day met again changes nothing.
    const again = mergeDocs(doc({ "mm.time": { "2026-12-23": 900 } }, { "mm.time": 5 }), doc({ "mm.time": { "2026-12-23": 900 } }, { "mm.time": 5 }));
    expect(again).toMatchObject({ toLocal: [], remoteChanged: false });
  });

  test("the time game's records are not the app's time", () => {
    expect(isSynced("mm.time")).toBe(true);
    expect(isSynced("mm.time.run")).toBe(false);
  });
});

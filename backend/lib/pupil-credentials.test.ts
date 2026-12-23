import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MAX_TRIES, type PupilLookup, WINDOW_MS, checkPupilCard, forgetTries } from "./pupil-credentials";
import { hashPassword } from "./school-accounts";

let lookup: PupilLookup;

beforeAll(async () => {
  const hash = await hashPassword("kedi47");
  lookup = {
    schoolByCode: async (code) => (code === "ABC234" ? { id: "school-1" } : null),
    pupil: async (schoolId, username) => (schoolId === "school-1" && username === "ali.y" ? { user_id: "pupil-1", password_hash: hash } : null),
  };
});

beforeEach(() => forgetTries());

const card = (password: string, username = "ali.y", code = "abc-234") => ({ code, username, password });

describe("checkPupilCard", () => {
  it("finds the card's pupil, whatever the case and spaces", async () => {
    expect(await checkPupilCard(card(" KEDI47 ", " Ali.Y "), lookup)).toEqual({ ok: true, schoolId: "school-1", pupilUserId: "pupil-1" });
  });

  it("refuses a wrong password, username or code alike", async () => {
    expect(await checkPupilCard(card("kedi48"), lookup)).toEqual({ ok: false, error: "wrong_credentials" });
    expect(await checkPupilCard(card("kedi47", "veli.k"), lookup)).toEqual({ ok: false, error: "wrong_credentials" });
    expect(await checkPupilCard(card("kedi47", "ali.y", "ZZZ999"), lookup)).toEqual({ ok: false, error: "wrong_credentials" });
    expect(await checkPupilCard(card(""), lookup)).toEqual({ ok: false, error: "wrong_credentials" });
  });

  it("holds back guessing, even the right password, until the window passes", async () => {
    const now = Date.parse("2026-12-23T10:00:00Z");
    for (let i = 0; i < MAX_TRIES; i++) expect((await checkPupilCard(card(`yanlis${i}`), lookup, now)).ok).toBe(false);
    expect(await checkPupilCard(card("kedi47"), lookup, now + 1000)).toEqual({ ok: false, error: "too_many_tries" });
    expect((await checkPupilCard(card("kedi47"), lookup, now + WINDOW_MS + 1)).ok).toBe(true);
  });

  it("is one count for every caller: the sign-in's misses hold back a parent's linking, and the other way round", async () => {
    // Both endpoints call this same function, so they share the tries; half from one, half from the other.
    const now = Date.parse("2026-12-23T10:00:00Z");
    const signIn = (p: string) => checkPupilCard(card(p), lookup, now);
    const link = (p: string) => checkPupilCard(card(p, "ALI.Y", "ABC234"), lookup, now);
    for (let i = 0; i < MAX_TRIES / 2; i++) await signIn(`a${i}`);
    for (let i = 0; i < MAX_TRIES / 2; i++) await link(`b${i}`);
    expect(await link("kedi47")).toEqual({ ok: false, error: "too_many_tries" });
    expect(await signIn("kedi47")).toEqual({ ok: false, error: "too_many_tries" });
  });

  it("holds back a school code tried with many usernames", async () => {
    const now = Date.parse("2026-12-23T10:00:00Z");
    for (let i = 0; i < MAX_TRIES; i++) await checkPupilCard(card("kedi47", `kim${i}`), lookup, now);
    expect(await checkPupilCard(card("kedi47"), lookup, now)).toEqual({ ok: false, error: "too_many_tries" });
  });
});

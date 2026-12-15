import { describe, expect, it } from "vitest";
import {
  USERNAME_PATTERN,
  hashPassword,
  newPassword,
  newSchoolCode,
  normalizeSchoolCode,
  pupilName,
  uniqueUsername,
  verifyPassword,
} from "./school-accounts";

describe("pupilName", () => {
  it("keeps the first name and the surname's initial", () => {
    expect(pupilName("Ali Yılmaz")).toEqual({ displayName: "Ali Y.", username: "ali.y" });
  });

  it("folds Turkish letters and joins two first names", () => {
    expect(pupilName("  ayşe nur   ÇELİK ")).toEqual({ displayName: "Ayşe Nur Ç.", username: "aysenur.c" });
  });

  it("takes one word as it is", () => {
    expect(pupilName("Şule")).toEqual({ displayName: "Şule", username: "sule" });
  });

  it("drops numbers and marks from a pasted list", () => {
    expect(pupilName("12. Mehmet Öz")).toEqual({ displayName: "Mehmet Ö.", username: "mehmet.o" });
  });

  it("refuses a line with no letters", () => {
    expect(pupilName(" 42 ")).toBeNull();
  });

  it("makes usernames the sign-in accepts", () => {
    for (const line of ["Ali Yılmaz", "Ayşe Nur Çelik", "Şule", "Ömer Faruk Ünal"]) {
      expect(pupilName(line)!.username).toMatch(USERNAME_PATTERN);
    }
  });
});

describe("uniqueUsername", () => {
  it("numbers the second and third", () => {
    const taken = new Set(["ali.y"]);
    expect(uniqueUsername("ali.y", taken)).toBe("ali.y2");
    expect(uniqueUsername("ali.y", taken)).toBe("ali.y3");
    expect(uniqueUsername("ayse.k", taken)).toBe("ayse.k");
  });
});

describe("codes and passwords", () => {
  it("makes a six-letter school code without look-alikes", () => {
    const code = newSchoolCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(normalizeSchoolCode(` ${code.slice(0, 3).toLowerCase()}-${code.slice(3)} `)).toBe(code);
  });

  it("makes a word and two digits", () => {
    expect(newPassword()).toMatch(/^[a-z]+\d{2}$/);
  });

  it("checks a password against its hash", async () => {
    const hash = await hashPassword("kedi47");
    expect(hash.startsWith("scrypt$")).toBe(true);
    await expect(verifyPassword("kedi47", hash)).resolves.toBe(true);
    await expect(verifyPassword("kedi48", hash)).resolves.toBe(false);
    await expect(verifyPassword("kedi47", "plain")).resolves.toBe(false);
  });
});

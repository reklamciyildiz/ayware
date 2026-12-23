import { describe, expect, it } from "vitest";
import { linkedSchoolView } from "./child-link";

describe("what a parent sees of a linked school", () => {
  it("gives only the school's name, the class's, the pupil's and its progress", () => {
    const view = linkedSchoolView({
      // Rows as they might come back, with more than asked for.
      school: { name: "Işık Koleji", code: "ABC234", id: "sc" } as { name: string },
      theClass: { name: "3-A", school_id: "sc" } as { name: string },
      pupil: { display_name: "  Ali Y. ", username: "ali.y", password_hash: "x" } as { display_name: string },
      linkedAt: "2026-12-23T10:00:00Z",
      progress: { summary: null, updatedAt: null, extra: 1 } as { summary: null; updatedAt: null },
    });
    expect(view).toEqual({
      name: "Işık Koleji",
      className: "3-A",
      pupilName: "Ali Y.",
      linkedAt: "2026-12-23T10:00:00Z",
      progress: { summary: null, updatedAt: null },
    });
    expect(JSON.stringify(view)).not.toMatch(/ABC234|ali\.y|password|school_id/);
  });

  it("has no class when the pupil sits in none, and a plain name when it has none", () => {
    const view = linkedSchoolView({
      school: { name: "Işık Koleji" },
      theClass: null,
      pupil: { display_name: null },
      linkedAt: "2026-12-23T10:00:00Z",
      progress: { summary: null, updatedAt: null },
    });
    expect(view?.className).toBeNull();
    expect(view?.pupilName).toBe("Öğrenci");
  });

  it("is no school when the school is gone", () => {
    expect(
      linkedSchoolView({ school: null, theClass: null, pupil: null, linkedAt: "2026-12-23T10:00:00Z", progress: { summary: null, updatedAt: null } }),
    ).toBeNull();
  });
});

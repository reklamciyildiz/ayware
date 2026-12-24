import type { ProgressSummary } from "./progress-summary";

/**
 * What a parent sees of the school account its child is linked to (`GET /matemo/children/:id/school`): the school's
 * name, the class's, the pupil's name there and the pupil's own progress. Built from picked fields only, so nothing
 * else of the rows read (the school's code, other pupils, its team) can slip into the answer. Tested in
 * `child-link.test.ts`.
 */

export interface LinkedSchool {
  /** The school's name. */
  name: string;
  /** The pupil's class there; null when it sits in none. */
  className: string | null;
  /** The pupil as the school knows it: "Ali Y.". */
  pupilName: string;
  /** When the parent linked it (ISO time). */
  linkedAt: string;
  /** The school account's own progress: its summary and when it was saved, both null before its first save. */
  progress: { summary: ProgressSummary | null; updatedAt: string | null };
}

export function linkedSchoolView(input: {
  school: { name: string } | null;
  theClass: { name: string } | null;
  pupil: { display_name: string | null } | null;
  linkedAt: string;
  progress: { summary: ProgressSummary | null; updatedAt: string | null };
}): LinkedSchool | null {
  if (!input.school) return null;
  return {
    name: input.school.name,
    className: input.theClass?.name ?? null,
    pupilName: (input.pupil?.display_name ?? "").trim() || "Öğrenci",
    linkedAt: input.linkedAt,
    progress: { summary: input.progress.summary, updatedAt: input.progress.updatedAt },
  };
}

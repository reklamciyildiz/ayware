import { api } from "encore.dev/api";
import { type ProgressSummary, savedProgress } from "../lib/progress-summary";
import { failed, matemoDb, schoolsDb } from "./db";
import { access } from "./model";

/**
 * How a school's pupils are doing in Matemo. A pupil's app saves its progress to the pupil's own account (the
 * `matemo` service, with `lib/progress-summary.ts` read out of it at every save); the team of the school reads that
 * summary here. Nothing but the summary leaves: the document of records stays with the account.
 */

export interface PupilProgress {
  pupilId: string;
  /** The summary as of this save (ISO time). */
  savedAt: string;
  summary: ProgressSummary;
}

interface ProgressList {
  /** Only pupils whose app has saved once; the others have not played since signing in (or ever). */
  pupils: PupilProgress[];
}

interface StateRow {
  user_id: string;
  child_states: unknown;
}

export const listProgress = api(
  { expose: true, auth: true, method: "GET", path: "/schools/:id/progress" },
  async ({ id }: { id: string }): Promise<ProgressList> => {
    await access(id);
    const { data: pupils, error } = await schoolsDb().from("pupils").select("user_id").eq("school_id", id);
    if (error) failed("read_pupils", error);
    const ids = (pupils as { user_id: string }[]).map((p) => p.user_id);

    const out: PupilProgress[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error: stateError } = await matemoDb()
        .from("children")
        .select("user_id, child_states(summary, updated_at)")
        .in("user_id", ids.slice(i, i + 100));
      if (stateError) failed("read_progress", stateError);
      for (const row of data as unknown as StateRow[]) {
        const { summary, updatedAt } = savedProgress(row.child_states);
        if (summary && updatedAt) out.push({ pupilId: row.user_id, savedAt: updatedAt, summary });
      }
    }
    return { pupils: out };
  },
);

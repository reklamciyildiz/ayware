import { api, APIError } from "encore.dev/api";
import { requireCaller } from "../lib/auth";
import { schoolsDb } from "./db";

/**
 * What a school pupil's teacher gave it to do: the open assignments of its class and of its whole school. The team
 * writes them in the panel (`schools/assignments.ts`); the app shows them with the lessons it knows by id and marks the
 * ones the pupil has finished.
 */

export interface PupilAssignment {
  id: string;
  lessons: string[];
  dueOn: string | null;
  note: string | null;
  createdAt: string;
}

interface AssignmentList {
  assignments: PupilAssignment[];
}

/** Today in Turkey, `YYYY-MM-DD`. */
const today = () => new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const listAssignments = api(
  { expose: true, auth: true, method: "GET", path: "/matemo/assignments" },
  async (): Promise<AssignmentList> => {
    const { userID, kind } = requireCaller();
    if (kind !== "school") return { assignments: [] };

    const { data: pupil, error } = await schoolsDb().from("pupils").select("school_id, class_id").eq("user_id", userID).maybeSingle();
    if (error) {
      console.error("[matemo] read_pupil failed:", error);
      throw APIError.internal("read_pupil_failed");
    }
    if (!pupil) return { assignments: [] };
    const day = today();

    // Filtered here, not in the query: two `or`s in one request are not worth trusting.
    const query = schoolsDb()
      .from("assignments")
      .select("id, class_id, lessons, due_on, note, created_at")
      .eq("school_id", pupil.school_id)
      .eq("app", "matemo")
      .order("created_at", { ascending: false })
      .limit(100);

    const { data, error: listError } = await query;
    if (listError) {
      console.error("[matemo] read_assignments failed:", listError);
      throw APIError.internal("read_assignments_failed");
    }
    return {
      assignments: (data as { id: string; class_id: string | null; lessons: string[]; due_on: string | null; note: string | null; created_at: string }[])
        .filter((r) => (r.class_id === null || r.class_id === pupil.class_id) && (r.due_on === null || r.due_on >= day))
        .slice(0, 50)
        .map((r) => ({ id: r.id, lessons: r.lessons, dueOn: r.due_on, note: r.note, createdAt: r.created_at })),
    };
  },
);

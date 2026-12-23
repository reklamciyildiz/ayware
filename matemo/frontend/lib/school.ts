/**
 * What went wrong in a pupil's sign-in, from Ayware's answer to `POST /auth/school`
 * (`apps/ayware/backend/schools/sign-in.ts`), so each is told to the child on its own (locales: `school.problem.*`).
 * Pure (school.test.ts).
 */

export type PupilSignInProblem =
  /** The code, the username or the password isn't right. */
  | "wrong"
  /** Too many wrong tries: a pause. */
  | "tooMany"
  /** No connection, or the server doesn't answer. */
  | "unreachable"
  /** Sign-in isn't open on the server yet. */
  | "closed"
  /** Anything else. */
  | "failed";

/** `status` 0 is a call that never reached the server (lib/ayware.ts). */
export function pupilSignInProblem(status: number, code: string): PupilSignInProblem {
  if (code === "wrong_credentials" || status === 401) return "wrong";
  if (code === "too_many_tries" || status === 429) return "tooMany";
  if (code === "school_sign_in_not_configured") return "closed";
  if (status === 0 || status === 502 || status === 503 || status === 504) return "unreachable";
  return "failed";
}

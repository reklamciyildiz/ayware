import { api, APIError } from "encore.dev/api";
import { secret } from "encore.dev/config";
import { createCustomToken, parseServiceAccount } from "../lib/firebase-custom-token";
import { checkPupilCard, schoolsLookup } from "../lib/pupil-credentials";
import { schoolAuthId } from "../lib/school-accounts";
import { failed, schoolsDb } from "./db";

/**
 * A pupil's sign-in: the school's code, the username and the password from the card. Answers a Firebase custom token,
 * like `/auth/speys`; the app signs in with it and from then on is an ordinary signed-in account (kind `school`).
 *
 * The card is checked, and guessing held back, by `lib/pupil-credentials.ts`: the same check and the same tries as a
 * parent linking a child to the pupil (`matemo/school-link.ts`).
 */

const firebaseServiceAccount = secret("FirebaseServiceAccount");

interface SchoolSignInParams {
  code: string;
  username: string;
  password: string;
}

interface SchoolSignInResponse {
  /** Firebase custom token: `signInWithCustomToken`. */
  firebaseToken: string;
}

export const signInPupil = api(
  { expose: true, auth: false, method: "POST", path: "/auth/school" },
  async ({ code, username, password }: SchoolSignInParams): Promise<SchoolSignInResponse> => {
    const account = parseServiceAccount(firebaseServiceAccount());
    if (!account) throw APIError.unavailable("school_sign_in_not_configured");

    const checked = await checkPupilCard({ code, username, password }, schoolsLookup(schoolsDb, failed));
    if (!checked.ok) {
      throw checked.error === "too_many_tries" ? APIError.resourceExhausted("too_many_tries") : APIError.unauthenticated("wrong_credentials");
    }

    await schoolsDb().from("pupils").update({ last_sign_in_at: new Date().toISOString() }).eq("user_id", checked.pupilUserId);
    return { firebaseToken: createCustomToken(account, schoolAuthId(checked.pupilUserId)) };
  },
);

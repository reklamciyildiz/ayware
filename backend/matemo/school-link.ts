import { api, APIError } from "encore.dev/api";
import { type LinkedSchool, linkedSchoolView } from "../lib/child-link";
import { checkPupilCard, schoolsLookup } from "../lib/pupil-credentials";
import { matemoDb, schoolsDb, usersTable } from "./db";
import { failed, linkedPupil, ownChild, savedOf } from "./parent";

/**
 * A parent links a child to the child's school account (`matemo.child_links`), with what is on the pupil's card: the
 * school's code, the username and the password. The card is checked by `lib/pupil-credentials.ts`, the pupil's
 * sign-in's own check, with the same tries: guessing here is held back there too, and the other way round. The
 * password is only compared; it is neither kept nor logged.
 *
 * Linked, the parent sees the school's name, the class's, the pupil's name there and the pupil's progress, apart from
 * the child's own (the two accounts' progress are never added together), and the school's assignments
 * (`assignments.ts`). Nothing of other pupils, the school's team or its code is handed out.
 */

export interface ChildSchool {
  /** Null: the child is not linked. */
  school: LinkedSchool | null;
}

async function childSchool(childId: string): Promise<ChildSchool> {
  const link = await linkedPupil(childId);
  if (!link) return { school: null };
  const [school, theClass, user, progress] = await Promise.all([
    schoolsDb().from("schools").select("name").eq("id", link.schoolId).maybeSingle(),
    link.classId ? schoolsDb().from("classes").select("name").eq("id", link.classId).maybeSingle() : Promise.resolve({ data: null, error: null }),
    usersTable().select("display_name").eq("id", link.pupilUserId).maybeSingle(),
    savedOf({ userId: link.pupilUserId }),
  ]);
  if (school.error) failed("read_school", school.error);
  if (theClass.error) failed("read_class", theClass.error);
  if (user.error) failed("read_pupil", user.error);
  return {
    school: linkedSchoolView({
      school: school.data as { name: string } | null,
      theClass: theClass.data as { name: string } | null,
      pupil: user.data as { display_name: string | null } | null,
      linkedAt: link.linkedAt,
      progress,
    }),
  };
}

export const getChildSchool = api(
  { expose: true, auth: true, method: "GET", path: "/matemo/children/:id/school" },
  async ({ id }: { id: string }): Promise<ChildSchool> => {
    await ownChild(id);
    return childSchool(id);
  },
);

interface LinkParams {
  id: string;
  /** The school's code on the card. */
  code: string;
  username: string;
  password: string;
}

export const linkChildSchool = api(
  { expose: true, auth: true, method: "POST", path: "/matemo/children/:id/school" },
  async ({ id, code, username, password }: LinkParams): Promise<ChildSchool> => {
    await ownChild(id);
    const checked = await checkPupilCard({ code, username, password }, schoolsLookup(schoolsDb, failed));
    // Not `unauthenticated`: the parent is signed in, only the card is wrong.
    if (!checked.ok) {
      throw checked.error === "too_many_tries" ? APIError.resourceExhausted("too_many_tries") : APIError.invalidArgument("wrong_credentials");
    }
    const { error } = await matemoDb()
      .from("child_links")
      .upsert({ child_id: id, pupil_user_id: checked.pupilUserId, created_at: new Date().toISOString() }, { onConflict: "child_id" });
    if (error) failed("link_school", error);
    return childSchool(id);
  },
);

export const unlinkChildSchool = api(
  { expose: true, auth: true, method: "DELETE", path: "/matemo/children/:id/school" },
  async ({ id }: { id: string }): Promise<void> => {
    await ownChild(id);
    const { error } = await matemoDb().from("child_links").delete().eq("child_id", id);
    if (error) failed("unlink_school", error);
  },
);

import { api, APIError } from "encore.dev/api";
import { requireCaller } from "../lib/auth";
import { newSchoolCode } from "../lib/school-accounts";
import { PG_UNIQUE_VIOLATION } from "../lib/supabase";
import { failed, schoolsDb, usersTable } from "./db";
import { access, cleanText, isUuid, loadDetail, requireText, type SchoolDetail } from "./model";

/**
 * What only Ayware's admins do: open a school, change its name, sell it a licence, close it. Its team and pupils are
 * run by the school itself (`api.ts`, `pupils.ts`); admins can do that too.
 */

/** The apps a licence can be for, and what it opens there. */
const LICENSABLE: Record<string, readonly string[]> = { matemo: ["premium"] };

interface NewSchoolParams {
  name: string;
  city?: string | null;
}

interface NewSchool {
  id: string;
}

export const createSchool = api(
  { expose: true, auth: true, method: "POST", path: "/admin/schools" },
  async ({ name, city }: NewSchoolParams): Promise<NewSchool> => {
    adminOnly();
    const row = { name: requireText(name, 120, "invalid_name"), city: cleanText(city, 60, "invalid_city") };
    // The code is random: try again on the rare clash.
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data, error } = await schoolsDb()
        .from("schools")
        .insert({ ...row, code: newSchoolCode() })
        .select("id")
        .single();
      if (!error) return { id: data.id as string };
      if (error.code !== PG_UNIQUE_VIOLATION) failed("create_school", error);
    }
    throw APIError.unavailable("code_clash");
  },
);

function adminOnly(): void {
  if (!requireCaller().admin) throw APIError.permissionDenied("not_admin");
}

interface SchoolParams {
  id: string;
}

interface UpdateSchoolParams extends SchoolParams {
  name: string;
  city?: string | null;
}

export const updateSchool = api(
  { expose: true, auth: true, method: "PUT", path: "/admin/schools/:id" },
  async ({ id, name, city }: UpdateSchoolParams): Promise<SchoolDetail> => {
    const caller = await access(id, "admin");
    const { error } = await schoolsDb()
      .from("schools")
      .update({ name: requireText(name, 120, "invalid_name"), city: cleanText(city, 60, "invalid_city") })
      .eq("id", id);
    if (error) failed("update_school", error);
    return loadDetail(id, caller.role, caller.userID);
  },
);

/** A new code: the old one stops working for sign-in at once (a code that got around). */
export const renewSchoolCode = api(
  { expose: true, auth: true, method: "POST", path: "/admin/schools/:id/code" },
  async ({ id }: SchoolParams): Promise<SchoolDetail> => {
    const caller = await access(id, "admin");
    for (let attempt = 0; attempt < 5; attempt++) {
      const { error } = await schoolsDb().from("schools").update({ code: newSchoolCode() }).eq("id", id);
      if (!error) return loadDetail(id, caller.role, caller.userID);
      if (error.code !== PG_UNIQUE_VIOLATION) failed("renew_code", error);
    }
    throw APIError.unavailable("code_clash");
  },
);

/** The school goes with its pupils' accounts and everything the apps kept for them. Its team's accounts stay. */
export const deleteSchool = api(
  { expose: true, auth: true, method: "DELETE", path: "/admin/schools/:id" },
  async ({ id }: SchoolParams): Promise<void> => {
    await access(id, "admin");
    const { data, error } = await schoolsDb().from("pupils").select("user_id").eq("school_id", id);
    if (error) failed("read_pupils", error);
    const ids = (data as { user_id: string }[]).map((p) => p.user_id);
    for (let i = 0; i < ids.length; i += 200) {
      const { error: usersError } = await usersTable().delete().in("id", ids.slice(i, i + 200)).eq("kind", "school");
      if (usersError) failed("delete_pupils", usersError);
    }
    const { error: schoolError } = await schoolsDb().from("schools").delete().eq("id", id);
    if (schoolError) failed("delete_school", schoolError);
  },
);

interface LicenceParams extends SchoolParams {
  app: string;
  entitlement: string;
  seats: number;
  /** `YYYY-MM-DD`, both days included. */
  startsOn: string;
  endsOn: string;
  note?: string | null;
}

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

export const addLicence = api(
  { expose: true, auth: true, method: "POST", path: "/admin/schools/:id/licences" },
  async ({ id, app, entitlement, seats, startsOn, endsOn, note }: LicenceParams): Promise<SchoolDetail> => {
    const caller = await access(id, "admin");
    if (!LICENSABLE[app]?.includes(entitlement)) throw APIError.invalidArgument("unknown_entitlement");
    if (!Number.isInteger(seats) || seats < 1 || seats > 100_000) throw APIError.invalidArgument("invalid_seats");
    if (!isDay(startsOn) || !isDay(endsOn) || endsOn < startsOn) throw APIError.invalidArgument("invalid_dates");
    const { error } = await schoolsDb()
      .from("licences")
      .insert({ school_id: id, app, entitlement, seats, starts_on: startsOn, ends_on: endsOn, note: cleanText(note, 200, "invalid_note") });
    if (error) failed("add_licence", error);
    return loadDetail(id, caller.role, caller.userID);
  },
);

interface LicenceIdParams extends SchoolParams {
  licenceId: string;
}

/** Taken back, not deleted: the school's history keeps what it was sold. */
export const revokeLicence = api(
  { expose: true, auth: true, method: "DELETE", path: "/admin/schools/:id/licences/:licenceId" },
  async ({ id, licenceId }: LicenceIdParams): Promise<SchoolDetail> => {
    const caller = await access(id, "admin");
    if (!isUuid(licenceId)) throw APIError.notFound("licence_not_found");
    const { error } = await schoolsDb()
      .from("licences")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", licenceId)
      .eq("school_id", id)
      .is("revoked_at", null);
    if (error) failed("revoke_licence", error);
    return loadDetail(id, caller.role, caller.userID);
  },
);


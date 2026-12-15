import type { ActiveEntitlement } from "../lib/entitlements";
import { failed, ms, schoolsDb } from "./db";

/**
 * What a school's licence opens for its pupils (`schools` service, 14 December 2026): a pupil's account (kind
 * `school`) holds the entitlements its school's active licences give for this app, until the licence's last day.
 * Read here, where the app asks what it holds (`POST /purchases/:app/sync`).
 */

/** Today in Turkey, `YYYY-MM-DD` (as `schools/model.ts` counts a licence's days). */
const today = () => new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

export async function schoolEntitlements(app: string, userId: string): Promise<Record<string, ActiveEntitlement>> {
  const { data: pupil, error } = await schoolsDb().from("pupils").select("school_id").eq("user_id", userId).maybeSingle();
  if (error) failed("read_pupil", error);
  if (!pupil) return {};

  const day = today();
  const { data, error: licencesError } = await schoolsDb()
    .from("licences")
    .select("id, entitlement, ends_on")
    .eq("school_id", pupil.school_id)
    .eq("app", app)
    .is("revoked_at", null)
    .lte("starts_on", day)
    .gte("ends_on", day);
  if (licencesError) failed("read_licences", licencesError);

  const open: Record<string, ActiveEntitlement> = {};
  for (const l of data as { id: string; entitlement: string; ends_on: string }[]) {
    // Open through the last day, Turkish time.
    const expiresAt = ms(`${l.ends_on}T23:59:59+03:00`);
    const held = open[l.entitlement];
    if (!held || (expiresAt ?? 0) > (held.expiresAt ?? 0)) {
      open[l.entitlement] = { expiresAt, willRenew: null, source: "school", sourceId: l.id, store: null, productId: null };
    }
  }
  return open;
}

/** The later end wins, as between purchases and grants. */
export function withSchool(own: Record<string, ActiveEntitlement>, school: Record<string, ActiveEntitlement>): Record<string, ActiveEntitlement> {
  const out = { ...own };
  for (const [key, e] of Object.entries(school)) {
    const held = out[key];
    if (!held || (held.expiresAt !== null && (e.expiresAt === null || e.expiresAt > held.expiresAt))) out[key] = e;
  }
  return out;
}

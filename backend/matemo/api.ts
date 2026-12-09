import { api, APIError } from "encore.dev/api";
import { requireCaller } from "../lib/auth";
import { matemoDb } from "./db";

/** A child's state is the app's local records; this is far above what the app keeps today. */
const MAX_STATE_BYTES = 512 * 1024;

export interface Child {
  id: string;
  name: string;
  grade: number | null;
  createdAt: string;
}

interface ChildRow {
  id: string;
  name: string;
  grade: number | null;
  created_at: string;
}

const CHILD_COLUMNS = "id, name, grade, created_at";

function toChild(row: ChildRow): Child {
  return { id: row.id, name: row.name, grade: row.grade, createdAt: row.created_at };
}

function cleanChildName(name: string): string {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean || clean.length > 40) throw APIError.invalidArgument("invalid_name");
  return clean;
}

function checkGrade(grade: number | null | undefined): number | null {
  if (grade === null || grade === undefined) return null;
  if (!Number.isInteger(grade) || grade < 1 || grade > 8) throw APIError.invalidArgument("invalid_grade");
  return grade;
}

function failed(what: string, error: unknown): never {
  console.error(`[matemo] ${what} failed:`, error);
  throw APIError.internal(`${what}_failed`);
}

/** Only personal accounts (a parent's) hold children; school pupils come with the school panel. */
function parent() {
  const auth = requireCaller();
  if (auth.kind !== "personal") throw APIError.permissionDenied("personal_account_required");
  return auth;
}

// ---------- children ----------

interface ChildList {
  children: Child[];
}

export const listChildren = api(
  { expose: true, auth: true, method: "GET", path: "/matemo/children" },
  async (): Promise<ChildList> => {
    const { userID } = parent();
    const { data, error } = await matemoDb()
      .from("children")
      .select(CHILD_COLUMNS)
      .eq("user_id", userID)
      .order("created_at");
    if (error) failed("list_children", error);
    return { children: (data as ChildRow[]).map(toChild) };
  },
);

interface CreateChildParams {
  name: string;
  grade?: number | null;
}

export const createChild = api(
  { expose: true, auth: true, method: "POST", path: "/matemo/children" },
  async ({ name, grade }: CreateChildParams): Promise<Child> => {
    const { userID } = parent();
    const { data, error } = await matemoDb()
      .from("children")
      .insert({ user_id: userID, name: cleanChildName(name), grade: checkGrade(grade) })
      .select(CHILD_COLUMNS)
      .single();
    if (error) failed("create_child", error);
    return toChild(data as ChildRow);
  },
);

interface UpdateChildParams {
  id: string;
  name?: string;
  grade?: number | null;
}

export const updateChild = api(
  { expose: true, auth: true, method: "PATCH", path: "/matemo/children/:id" },
  async ({ id, name, grade }: UpdateChildParams): Promise<Child> => {
    const { userID } = parent();
    const changes: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (name !== undefined) changes.name = cleanChildName(name);
    if (grade !== undefined) changes.grade = checkGrade(grade);

    const { data, error } = await matemoDb()
      .from("children")
      .update(changes)
      .eq("id", id)
      .eq("user_id", userID)
      .select(CHILD_COLUMNS)
      .maybeSingle();
    if (error) failed("update_child", error);
    if (!data) throw APIError.notFound("child_not_found");
    return toChild(data as ChildRow);
  },
);

interface ChildIdParams {
  id: string;
}

export const deleteChild = api(
  { expose: true, auth: true, method: "DELETE", path: "/matemo/children/:id" },
  async ({ id }: ChildIdParams): Promise<void> => {
    const { userID } = parent();
    const { data, error } = await matemoDb().from("children").delete().eq("id", id).eq("user_id", userID).select("id");
    if (error) failed("delete_child", error);
    if (!data?.length) throw APIError.notFound("child_not_found");
  },
);

// ---------- progress ----------

export interface ChildState {
  /** The app's local records. Empty object and version 0 when nothing was saved yet. */
  state: Record<string, unknown>;
  version: number;
  updatedAt: string | null;
}

export const getChildState = api(
  { expose: true, auth: true, method: "GET", path: "/matemo/children/:id/state" },
  async ({ id }: ChildIdParams): Promise<ChildState> => {
    const { userID } = parent();
    const { data, error } = await matemoDb()
      .from("children")
      .select("id, child_states(state, version, updated_at)")
      .eq("id", id)
      .eq("user_id", userID)
      .maybeSingle();
    if (error) failed("get_state", error);
    if (!data) throw APIError.notFound("child_not_found");

    const stored = data.child_states as unknown as
      | { state: Record<string, unknown>; version: number; updated_at: string }
      | null;
    return stored
      ? { state: stored.state, version: stored.version, updatedAt: stored.updated_at }
      : { state: {}, version: 0, updatedAt: null };
  },
);

interface SaveChildStateParams {
  id: string;
  state: Record<string, unknown>;
  /** The version the app last loaded or saved. */
  baseVersion: number;
}

export interface SaveChildStateResponse {
  /** False when another device saved first: load the state again, merge, save with the new version. */
  saved: boolean;
  version: number;
}

export const saveChildState = api(
  { expose: true, auth: true, method: "PUT", path: "/matemo/children/:id/state" },
  async ({ id, state, baseVersion }: SaveChildStateParams): Promise<SaveChildStateResponse> => {
    const { userID } = parent();
    if (state === null || typeof state !== "object" || Array.isArray(state)) throw APIError.invalidArgument("invalid_state");
    if (Buffer.byteLength(JSON.stringify(state)) > MAX_STATE_BYTES) throw APIError.resourceExhausted("state_too_large");
    if (!Number.isInteger(baseVersion) || baseVersion < 0) throw APIError.invalidArgument("invalid_base_version");

    const { data, error } = await matemoDb().rpc("save_state", {
      p_user_id: userID,
      p_child_id: id,
      p_base_version: baseVersion,
      p_state: state,
    });
    if (error?.code === "P0002") throw APIError.notFound("child_not_found");
    if (error) failed("save_state", error);

    const row = (data as { saved: boolean; version: number }[])[0];
    return { saved: row.saved, version: row.version };
  },
);

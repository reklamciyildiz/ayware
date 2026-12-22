"use client";

/**
 * Ayware's backend (`apps/ayware`): one account system for Ayware's apps. Matemo's account (a grown-up's, optional)
 * lives there; the app signs in with Firebase (`lib/account.ts`) and sends the ID token with every call.
 *
 * The address: `NEXT_PUBLIC_AYWARE_API`, and on the dev server the local backend (`bun run dev` in
 * `apps/ayware/backend`, port 8010). Empty otherwise, and then the account isn't offered at all: the backend has no
 * cloud environment yet, and the privacy text still says nothing leaves the device (9 December 2026). When both
 * change, the cloud address goes here as the default.
 */
export const AYWARE_API = (
  process.env.NEXT_PUBLIC_AYWARE_API || (process.env.NODE_ENV === "development" ? "http://localhost:8010" : "")
).replace(/\/$/, "");

export const accountOffered = () => AYWARE_API !== "";

export class AywareError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`Ayware ${status} ${code}`);
  }
}

/** A call to the backend with the account's token; `null` only for signing in (`/auth/speys`). */
export async function aywareFetch<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${AYWARE_API}${path}`, {
      ...init,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new AywareError(0, "unreachable");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new AywareError(res.status, body?.message ?? "failed");
  }
  return res.status === 204 ? (undefined as T) : ((await res.json().catch(() => undefined)) as T);
}

/** `GET /me`: also opens the account on its first call. */
export interface AywareMe {
  id: string;
  kind: "personal" | "school";
  displayName: string | null;
  email: string | null;
  createdAt: string;
}

/** Matemo's children on the account (`/matemo/children`); a child's progress is one document (lib/sync.ts). */
export interface AywareChild {
  id: string;
  name: string;
  grade: number | null;
  createdAt: string;
}

export interface AywareChildState {
  state: Record<string, unknown>;
  version: number;
  updatedAt: string | null;
}

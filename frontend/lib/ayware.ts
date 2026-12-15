/**
 * Ayware's backend (`apps/ayware/backend`, `bun run dev` on 8010 locally). `NEXT_PUBLIC_AYWARE_API` names another one;
 * the backend has no cloud address yet (10 December 2026), so outside the dev server it must be set.
 */
export const AYWARE_API = (
  process.env.NEXT_PUBLIC_AYWARE_API || (process.env.NODE_ENV === "development" ? "http://localhost:8010" : "")
).replace(/\/$/, "");

/** The backend's error code (`not_admin`, `unknown_entitlement`…), or `unreachable`. */
export class AywareError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** A call with the signed-in admin's Firebase ID token. */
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
    throw new AywareError(res.status, body?.message ?? `status_${res.status}`);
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
  /** Runs Ayware: the panel opens only for these (`bun run admin <e-mail>`). */
  admin: boolean;
}

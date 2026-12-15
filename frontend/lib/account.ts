"use client";

import type { Auth, User } from "firebase/auth";
import { useSyncExternalStore } from "react";
import { aywareFetch, type AywareMe } from "./ayware";
import { firebaseConfig } from "./firebase-config";

/**
 * Signing in to the panel: an Ayware account, as in Matemo (`apps/matematik-macerasi/frontend/lib/account.ts`, the
 * web half of it). Firebase in Ayware's project; Google and Apple in Firebase's popup, "Speys ile giriş" through
 * Speys' consent screen (PKCE): Speys returns a code to `/auth/speys`, Ayware's backend trades it for a Firebase custom
 * token (`POST /auth/speys`, client `ayware-panel`). Speys gives the panel the same person id as Matemo, so it is the
 * same account whichever way it was opened (Selim, 10 December 2026: "Speys ile, Google, hepsi olsun; yöneticiler
 * Speys ile girmek zorunda olmasınlar"). Who may use the panel is the backend's to say (`admin`, `GET /me`).
 */

/**
 * Speys' backend; the one Ayware's backend asks (`backend/lib/speys.ts`). Staging, locally too (Selim, 14 December 2026:
 * "Speys ile giriş local değil staging'i açsın"); `NEXT_PUBLIC_SPEYS_API=http://localhost:8000` for Speys' own dev server.
 */
const SPEYS_API = (
  process.env.NEXT_PUBLIC_SPEYS_API ||
  "https://staging-mini-apps-center-8u7i.encr.app"
).replace(/\/$/, "");
/** Our client at Speys (`speys/backend/assistant/oauth.ts` → `SIGN_IN_CLIENTS`) and at Ayware (`backend/lib/speys.ts`). */
const SPEYS_CLIENT = "ayware-panel";
const SPEYS_RETURN_PATH = "/auth/speys";
/** Where Speys may send the code; the same list at Speys and at Ayware. */
const SPEYS_RETURN_ORIGINS = ["http://localhost:5250", "http://localhost:5180", "http://localhost:5190"];
/** The Speys sign-in under way: its `state`, PKCE verifier, return address and when it left. */
const SPEYS_PENDING_KEY = "ayware.panel.speys";
const PENDING_TTL_MS = 10 * 60 * 1000;

export type Provider = "speys" | "google" | "apple";

export interface AccountUser {
  uid: string;
  email: string | null;
  name: string | null;
}

export interface AccountState {
  /** Whether Firebase has said who is signed in. */
  ready: boolean;
  user: AccountUser | null;
}

const START: AccountState = { ready: false, user: null };
let state: AccountState = START;
const listeners = new Set<() => void>();

function update(next: Partial<AccountState>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

export function useAccount(): AccountState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => START,
  );
}

let authPromise: Promise<Auth> | null = null;
function webAuth(): Promise<Auth> {
  authPromise ??= (async () => {
    const [{ getApps, initializeApp }, { getAuth }] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
    return getAuth(getApps()[0] ?? initializeApp(firebaseConfig));
  })();
  return authPromise;
}

let started = false;
/** Asks Firebase who is signed in and follows it from then on. Safe to call more than once. */
export function startAccount(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  void (async () => {
    const auth = await webAuth();
    const { onAuthStateChanged } = await import("firebase/auth");
    onAuthStateChanged(auth, (user: User | null) =>
      update({ ready: true, user: user ? { uid: user.uid, email: user.email, name: user.displayName } : null }),
    );
  })().catch(() => update({ ready: true }));
}

export type SignInResult = "done" | "browser" | "canceled" | "failed";

const isCanceled = (error: unknown) => {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  return /popup-closed|cancelled-popup|cancel/i.test(`${String(code ?? "")} ${String(message ?? "")}`);
};

export async function signIn(provider: Provider): Promise<SignInResult> {
  startAccount();
  try {
    if (provider === "speys") {
      await openSpeys();
      return "browser";
    }
    const [auth, firebaseAuth] = await Promise.all([webAuth(), import("firebase/auth")]);
    if (provider === "apple") {
      const apple = new firebaseAuth.OAuthProvider("apple.com");
      apple.addScope("email");
      apple.addScope("name");
      await firebaseAuth.signInWithPopup(auth, apple);
    } else {
      const google = new firebaseAuth.GoogleAuthProvider();
      google.setCustomParameters({ prompt: "select_account" });
      await firebaseAuth.signInWithPopup(auth, google);
    }
    return "done";
  } catch (error) {
    if (isCanceled(error)) return "canceled";
    console.error("[account] sign-in failed", error);
    return "failed";
  }
}

const base64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

function randomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Speys' consent screen, in this tab; it comes back to `/auth/speys`. */
async function openSpeys(): Promise<void> {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const here = window.location.origin;
  const redirectUri = `${SPEYS_RETURN_ORIGINS.includes(here) ? here : SPEYS_RETURN_ORIGINS[0]}${SPEYS_RETURN_PATH}`;
  const state = randomId();
  localStorage.setItem(SPEYS_PENDING_KEY, JSON.stringify({ state, verifier, redirectUri, at: Date.now() }));
  const query = new URLSearchParams({
    client_id: SPEYS_CLIENT,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identity",
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
  });
  window.location.assign(`${SPEYS_API}/oauth/authorize?${query}`);
}

/** The verifier of the sign-in this browser started, if `state` is its and it is recent. Used once. */
function takeSpeysPending(returned: string | null): { verifier: string; redirectUri: string } | null {
  const raw = localStorage.getItem(SPEYS_PENDING_KEY);
  localStorage.removeItem(SPEYS_PENDING_KEY);
  if (!raw || !returned) return null;
  try {
    const pending = JSON.parse(raw) as { state?: string; verifier?: string; redirectUri?: string; at?: number };
    if (pending.state !== returned || !(Date.now() - Number(pending.at) < PENDING_TTL_MS)) return null;
    if (typeof pending.verifier !== "string" || typeof pending.redirectUri !== "string") return null;
    return { verifier: pending.verifier, redirectUri: pending.redirectUri };
  } catch {
    return null;
  }
}

/** Speys' answer on `/auth/speys`: the code goes to Ayware with the verifier, the custom token that comes back signs in. */
export async function finishSpeysSignIn(code: string | null, returned: string | null, error: string | null): Promise<"done" | "denied" | "failed"> {
  const pending = takeSpeysPending(returned);
  if (error === "access_denied") return "denied";
  if (!code || !pending) return "failed";
  startAccount();
  try {
    const { firebaseToken } = await aywareFetch<{ firebaseToken: string }>("/auth/speys", null, {
      method: "POST",
      body: JSON.stringify({ client: SPEYS_CLIENT, code, verifier: pending.verifier, redirectUri: pending.redirectUri }),
    });
    const [auth, firebaseAuth] = await Promise.all([webAuth(), import("firebase/auth")]);
    await firebaseAuth.signInWithCustomToken(auth, firebaseToken);
    return "done";
  } catch (err) {
    console.error("[account] Speys sign-in failed", err);
    return "failed";
  }
}

/** The Firebase ID token for Ayware's backend; null when nobody is signed in. */
export async function accountToken(): Promise<string | null> {
  try {
    const auth = await webAuth();
    return auth.currentUser ? await auth.currentUser.getIdToken() : null;
  } catch {
    return null;
  }
}

/** The account at Ayware (opened on its first call), with whether it runs Ayware. */
export async function loadMe(): Promise<AywareMe | null> {
  const token = await accountToken();
  return token ? aywareFetch<AywareMe>("/me", token) : null;
}

export async function signOutAccount(): Promise<void> {
  const [auth, { signOut }] = await Promise.all([webAuth(), import("firebase/auth")]);
  await signOut(auth);
}

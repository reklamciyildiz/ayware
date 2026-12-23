"use client";

import { Capacitor } from "@capacitor/core";
import type { Auth, User } from "firebase/auth";
import { useSyncExternalStore } from "react";
import { AywareError, aywareFetch, type AywareMe } from "./ayware";
import { firebaseConfig } from "./firebase-config";
import { pupilSignInProblem, type PupilSignInProblem } from "./school";
import { isPupilUid } from "./sync-aside";

/**
 * The grown-up's account (optional; plan: `docs/selim/ayware-hesap-plani.md`). Sign-in is Firebase's, in Ayware's own
 * project, the way Speys signs in (9 December 2026, Selim: "giriş sistemi Speys'teki gibi olsun, callback'li"):
 *
 * - iPhone: the native Firebase SDK through `@capacitor-firebase/authentication` (Google's and Apple's own sheets).
 * - Android: Google in the system browser (a Custom Tab), not in the WebView, where Google refuses to sign in. Google
 *   returns to `https://matematik.speys.site/auth/callback`, which hands the ID token back to the app at
 *   `com.yigit033.matematikmacarasi://auth`; the app signs in to Firebase with it. Speys does the same
 *   (`speys/frontend/app/(auth)/sso-callback`). Unlike Speys, the `state` sent out is checked when the token comes
 *   back, so another app opening our address can't push its own token in. No SHA-1 needed: it is Google's web client.
 * - Web: Firebase's popup.
 *
 * "Speys ile giriş" (10 December 2026) on top: Firebase doesn't know Speys, so Speys' consent screen (PKCE) returns a
 * code to `matematik.speys.site/auth/speys`; in the app that page hands it back at `…://auth`, on the web it finishes
 * there. Ayware's backend trades the code at Speys and answers with a Firebase custom token (`POST /auth/speys`,
 * `apps/ayware/backend/accounts/speys.ts`); the app signs in to Firebase with it, and from then on it is like Google.
 *
 * Every call to Ayware's backend carries the Firebase ID token (`accountToken`); the backend opens the account on the
 * first one. Firebase is loaded only once someone has signed in on this device or opens the account page: a child
 * without an account never downloads it.
 */

const APP_ID = "com.yigit033.matematikmacarasi";
/** Google's web client of the `ayware` project (google-services.json, client_type 3). */
const GOOGLE_WEB_CLIENT_ID = "129407718371-d46mbkts4aclcq8934rs2jtjor50j9cd.apps.googleusercontent.com";
/** Must be in that client's "Authorized redirect URIs" (Google Cloud → Credentials). */
export const GOOGLE_CALLBACK_URL = "https://matematik.speys.site/auth/callback";
/** The app's return address; registered in AndroidManifest.xml. */
export const APP_RETURN_URL = `${APP_ID}://auth`;
/** `state` values meant for the app start with this; the callback page forwards only those. */
export const APP_STATE_PREFIX = "app.";
/** Speys' `state` for a sign-in started on the web: its return page finishes it in place. */
export const WEB_STATE_PREFIX = "web.";

/**
 * Speys' backend; must be the one Ayware's backend asks (`apps/ayware/backend/lib/speys.ts`): staging, locally too
 * (14 December 2026); `NEXT_PUBLIC_SPEYS_API=http://localhost:8000` for Speys' own dev server.
 */
const SPEYS_API = (
  process.env.NEXT_PUBLIC_SPEYS_API ||
  "https://staging-mini-apps-center-8u7i.encr.app"
).replace(/\/$/, "");
/** Our client at Speys (`speys/backend/assistant/oauth.ts` → `SIGN_IN_CLIENTS`). */
const SPEYS_CLIENT = "matemo";
const SPEYS_RETURN_PATH = "/auth/speys";
/** Where Speys may send the code; the same list at Speys and at Ayware. The app always uses the live site. */
const SPEYS_RETURN_ORIGINS = [
  "https://matematik.speys.site",
  "http://localhost:5150",
  "http://localhost:5180",
  "http://localhost:5190",
];

/** Someone signed in on this device: start Firebase when the app opens. */
const TRACE_KEY = "mm.account";
/** The Android sign-in under way: its `state` and when it left. */
const PENDING_KEY = "mm.account.pending";
/** The Speys sign-in under way: its `state`, PKCE verifier, return address and when it left. */
const SPEYS_PENDING_KEY = "mm.account.speys";
const PENDING_TTL_MS = 10 * 60 * 1000;

export type Provider = "speys" | "google" | "apple";

export interface AccountUser {
  uid: string;
  email: string | null;
  name: string | null;
  /** A school pupil's account (the school opened it; `/auth/school`): one child, its own, and the school manages it. */
  pupil: boolean;
}

export interface AccountState {
  /** Whether Firebase has said who is signed in. */
  ready: boolean;
  user: AccountUser | null;
  /** The last sign-in from the browser (Android) came back unusable. */
  failed: boolean;
}

const START: AccountState = { ready: false, user: null, failed: false };
let state: AccountState = START;
const listeners = new Set<() => void>();

function update(next: Partial<AccountState>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

/** The account as it is now, outside React (lib/sync.ts). */
export const currentAccount = () => state;

/** Called on every change of the account, outside React; returns the way to stop. */
export function onAccountChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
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

const isNative = () => Capacitor.isNativePlatform();
const isIOS = () => isNative() && Capacitor.getPlatform() === "ios";
export const isAndroidApp = () => isNative() && Capacitor.getPlatform() === "android";

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const hasAccountTrace = () => storage()?.getItem(TRACE_KEY) === "1";

function rememberUser(user: AccountUser | null) {
  if (user) storage()?.setItem(TRACE_KEY, "1");
  else storage()?.removeItem(TRACE_KEY);
  update({ ready: true, user, ...(user ? { failed: false } : {}) });
}

function toUser(user: { uid: string; email?: string | null; displayName?: string | null }): AccountUser {
  return { uid: user.uid, email: user.email ?? null, name: user.displayName ?? null, pupil: isPupilUid(user.uid) };
}

// ---------- Firebase ----------

const nativeAuth = async () => (await import("@capacitor-firebase/authentication")).FirebaseAuthentication;

let webAuthPromise: Promise<Auth> | null = null;
/** Firebase's JS SDK (web and Android). In the phone's WebView without the popup machinery: there is no popup there. */
function webAuth(): Promise<Auth> {
  webAuthPromise ??= (async () => {
    const [{ getApps, initializeApp }, firebaseAuth] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
    const app = getApps()[0] ?? initializeApp(firebaseConfig);
    if (!isNative()) return firebaseAuth.getAuth(app);
    return firebaseAuth.initializeAuth(app, {
      persistence: [firebaseAuth.indexedDBLocalPersistence, firebaseAuth.browserLocalPersistence],
    });
  })();
  return webAuthPromise;
}

let started = false;
/** Asks Firebase who is signed in and follows it from then on. Safe to call more than once. */
export function startAccount(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  if (isIOS()) {
    void (async () => {
      const auth = await nativeAuth();
      await auth.addListener("authStateChange", ({ user }) => rememberUser(user ? toUser(user) : null));
      const { user } = await auth.getCurrentUser();
      rememberUser(user ? toUser(user) : null);
    })().catch(() => update({ ready: true }));
    return;
  }
  void (async () => {
    const auth = await webAuth();
    const { onAuthStateChanged } = await import("firebase/auth");
    onAuthStateChanged(auth, (user: User | null) => rememberUser(user ? toUser(user) : null));
  })().catch(() => update({ ready: true }));
}

// ---------- signing in ----------

/**
 * `browser`: the sign-in went on in the browser (Google on Android, Speys everywhere); the result arrives through
 * `listenForBrowserReturn` in the app, through `/auth/speys` on the web.
 */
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
    if (isIOS()) {
      const auth = await nativeAuth();
      const result = provider === "apple" ? await auth.signInWithApple() : await auth.signInWithGoogle();
      return result.user ? "done" : "canceled";
    }
    if (isAndroidApp()) {
      if (provider !== "google") return "failed";
      await openGoogleInBrowser();
      return "browser";
    }
    const [auth, firebaseAuth] = await Promise.all([webAuth(), import("firebase/auth")]);
    const chosen =
      provider === "apple" ? new firebaseAuth.OAuthProvider("apple.com") : new firebaseAuth.GoogleAuthProvider();
    if (chosen instanceof firebaseAuth.OAuthProvider) {
      chosen.addScope("email");
      chosen.addScope("name");
    } else {
      chosen.setCustomParameters({ prompt: "select_account" });
    }
    await firebaseAuth.signInWithPopup(auth, chosen);
    return "done";
  } catch (error) {
    if (isCanceled(error)) return "canceled";
    console.error("[account] sign-in failed", error);
    return "failed";
  }
}

function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function openGoogleInBrowser(): Promise<void> {
  const id = randomId();
  storage()?.setItem(PENDING_KEY, JSON.stringify({ id, at: Date.now() }));
  update({ failed: false });
  const query = new URLSearchParams({
    client_id: GOOGLE_WEB_CLIENT_ID,
    redirect_uri: GOOGLE_CALLBACK_URL,
    response_type: "id_token",
    scope: "openid email profile",
    nonce: randomId(),
    state: `${APP_STATE_PREFIX}${id}`,
    prompt: "select_account",
  });
  const { Browser } = await import("@capacitor/browser");
  await Browser.open({ url: `https://accounts.google.com/o/oauth2/v2/auth?${query}` });
}

// ---------- Speys ----------

const base64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

function speysReturnUrl(): string {
  const here = typeof window !== "undefined" ? window.location.origin : "";
  const origin = !isNative() && SPEYS_RETURN_ORIGINS.includes(here) ? here : SPEYS_RETURN_ORIGINS[0];
  return `${origin}${SPEYS_RETURN_PATH}`;
}

/** Speys' consent screen: in the browser from the app, in this tab on the web (its return page is ours). */
async function openSpeys(): Promise<void> {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const state = `${isNative() ? APP_STATE_PREFIX : WEB_STATE_PREFIX}${randomId()}`;
  const redirectUri = speysReturnUrl();
  storage()?.setItem(SPEYS_PENDING_KEY, JSON.stringify({ state, verifier, redirectUri, at: Date.now() }));
  update({ failed: false });
  const query = new URLSearchParams({
    client_id: SPEYS_CLIENT,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identity",
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
  });
  const url = `${SPEYS_API}/oauth/authorize?${query}`;
  if (!isNative()) {
    window.location.assign(url);
    return;
  }
  const { Browser } = await import("@capacitor/browser");
  await Browser.open({ url });
}

/** The verifier of the Speys sign-in this device started, if `state` is its and it is recent. Used once. */
function takeSpeysPending(returnedState: string | null): { verifier: string; redirectUri: string } | null {
  const raw = storage()?.getItem(SPEYS_PENDING_KEY);
  storage()?.removeItem(SPEYS_PENDING_KEY);
  if (!raw || !returnedState) return null;
  try {
    const pending = JSON.parse(raw) as { state?: string; verifier?: string; redirectUri?: string; at?: number };
    if (pending.state !== returnedState || !(Date.now() - Number(pending.at) < PENDING_TTL_MS)) return null;
    if (typeof pending.verifier !== "string" || typeof pending.redirectUri !== "string") return null;
    return { verifier: pending.verifier, redirectUri: pending.redirectUri };
  } catch {
    return null;
  }
}

/**
 * Speys' answer, from the return page (web) or the app's return address: the code goes to Ayware with the verifier,
 * the Firebase custom token that comes back signs in. `error` (the grown-up said no at Speys) ends it quietly.
 */
export async function finishSpeysSignIn(code: string | null, state: string | null, error?: string | null): Promise<boolean> {
  const pending = takeSpeysPending(state);
  if (error === "access_denied") return false;
  if (!code || !pending) {
    update({ failed: true });
    return false;
  }
  startAccount();
  try {
    const { firebaseToken } = await aywareFetch<{ firebaseToken: string }>("/auth/speys", null, {
      method: "POST",
      body: JSON.stringify({ client: SPEYS_CLIENT, code, verifier: pending.verifier, redirectUri: pending.redirectUri }),
    });
    await signInWithToken(firebaseToken);
    return true;
  } catch (err) {
    console.error("[account] Speys sign-in failed", err);
    update({ failed: true });
    return false;
  }
}

// ---------- a school pupil ----------

/** Signs in with a Firebase custom token from Ayware (Speys' sign-in and the pupil's). */
async function signInWithToken(firebaseToken: string): Promise<void> {
  if (isIOS()) await (await nativeAuth()).signInWithCustomToken({ token: firebaseToken });
  else {
    const [auth, firebaseAuth] = await Promise.all([webAuth(), import("firebase/auth")]);
    await firebaseAuth.signInWithCustomToken(auth, firebaseToken);
  }
}

/**
 * A pupil's sign-in with the card the school gave: the school's code, the username, the password. Ayware checks them
 * (`POST /auth/school`) and answers a Firebase custom token, as for Speys. Null when signed in, else what went wrong.
 */
export async function signInPupil(code: string, username: string, password: string): Promise<PupilSignInProblem | null> {
  startAccount();
  let firebaseToken: string;
  try {
    ({ firebaseToken } = await aywareFetch<{ firebaseToken: string }>("/auth/school", null, {
      method: "POST",
      body: JSON.stringify({ code, username, password }),
    }));
  } catch (error) {
    if (error instanceof AywareError) return pupilSignInProblem(error.status, error.code);
    return "failed";
  }
  try {
    await signInWithToken(firebaseToken);
    return null;
  } catch (error) {
    console.error("[account] pupil sign-in failed", error);
    return /network/i.test(String((error as { code?: unknown })?.code ?? "")) ? "unreachable" : "failed";
  }
}

/** The token is good only for the sign-in this device started, and only for a while. */
function takePending(returnedState: string | null): boolean {
  const raw = storage()?.getItem(PENDING_KEY);
  storage()?.removeItem(PENDING_KEY);
  if (!raw || !returnedState) return false;
  try {
    const pending = JSON.parse(raw) as { id?: string; at?: number };
    return returnedState === `${APP_STATE_PREFIX}${pending.id}` && Date.now() - Number(pending.at) < PENDING_TTL_MS;
  } catch {
    return false;
  }
}

async function finishBrowserSignIn(url: string): Promise<void> {
  void import("@capacitor/browser").then(({ Browser }) => Browser.close()).catch(() => {});
  const fragment = new URLSearchParams(url.includes("#") ? url.slice(url.indexOf("#") + 1) : "");
  if (fragment.get("provider") === "speys") {
    await finishSpeysSignIn(fragment.get("code"), fragment.get("state"), fragment.get("error"));
    return;
  }
  const token = fragment.get("id_token");
  if (!token || !takePending(fragment.get("state"))) {
    update({ failed: true });
    return;
  }
  startAccount();
  try {
    const [auth, firebaseAuth] = await Promise.all([webAuth(), import("firebase/auth")]);
    await firebaseAuth.signInWithCredential(auth, firebaseAuth.GoogleAuthProvider.credential(token));
  } catch (error) {
    console.error("[account] browser sign-in failed", error);
    update({ failed: true });
  }
}

/** The app: catches the browser's return (Google on Android, Speys on both; `AccountHost`, once when the app opens). */
export function listenForBrowserReturn(): () => void {
  if (!isNative()) return () => {};
  let stopped = false;
  let remove: (() => void) | undefined;
  void import("@capacitor/app").then(async ({ App }) => {
    const listener = await App.addListener("appUrlOpen", ({ url }) => {
      if (url === APP_RETURN_URL || url.startsWith(`${APP_RETURN_URL}#`) || url.startsWith(`${APP_RETURN_URL}?`)) {
        void finishBrowserSignIn(url);
      }
    });
    if (stopped) void listener.remove();
    else remove = () => void listener.remove();
  });
  return () => {
    stopped = true;
    remove?.();
  };
}

// ---------- the signed-in account ----------

/** The Firebase ID token for Ayware's backend; null when nobody is signed in. */
export async function accountToken(): Promise<string | null> {
  try {
    if (isIOS()) {
      const { token } = await (await nativeAuth()).getIdToken();
      return token || null;
    }
    const auth = await webAuth();
    return auth.currentUser ? await auth.currentUser.getIdToken() : null;
  } catch (error) {
    console.warn("[account] no token", error);
    return null;
  }
}

/** The account at Ayware; its first call opens it. */
export async function loadMe(): Promise<AywareMe | null> {
  const token = await accountToken();
  return token ? aywareFetch<AywareMe>("/me", token) : null;
}

export async function signOutAccount(): Promise<void> {
  if (isIOS()) await (await nativeAuth()).signOut();
  else {
    const [auth, { signOut }] = await Promise.all([webAuth(), import("firebase/auth")]);
    await signOut(auth);
  }
  rememberUser(null);
}

/**
 * Deletes the account at Ayware (and everything kept for it there), then the Firebase user. The progress on this
 * device stays. If Firebase wants a fresh sign-in before deleting its user, the Ayware account is gone anyway and the
 * device is signed out: signing in again would only open a new, empty account.
 */
export async function deleteAccount(): Promise<void> {
  const token = await accountToken();
  if (!token) throw new Error("not signed in");
  await aywareFetch<void>("/me", token, { method: "DELETE" });
  try {
    if (isIOS()) await (await nativeAuth()).deleteUser();
    else await (await webAuth()).currentUser?.delete();
  } catch (error) {
    console.warn("[account] Firebase user not deleted", error);
  }
  await signOutAccount().catch(() => rememberUser(null));
}

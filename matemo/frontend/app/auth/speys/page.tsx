"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { APP_RETURN_URL, APP_STATE_PREFIX, finishSpeysSignIn, WEB_STATE_PREFIX } from "@/lib/account";
import { t } from "@/lib/i18n";

/**
 * Where Speys returns after "Speys ile giriş" (`lib/account.ts`), with `?code=…&state=…` (or `error=…`). Listed at Speys
 * (`speys/backend/assistant/oauth.ts` → `SIGN_IN_CLIENTS`) and at Ayware (`apps/ayware/backend/lib/speys.ts`).
 *
 * - Started in the app (`state` `app.…`): hands the code back at `com.yigit033.matematikmacarasi://auth`, in the
 *   fragment, like `/auth/callback` does for Google; after a moment a button, the browser may want a tap.
 * - Started on the web (`web.…`): finishes the sign-in here, then goes to the account page.
 *
 * The code is useless without the verifier the device kept, so it is no secret; it still leaves the address bar at once.
 */
export default function SpeysReturnPage() {
  const router = useRouter();
  const [appUrl, setAppUrl] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const state = query.get("state") ?? "";
    const code = query.get("code");
    const error = query.get("error");
    window.history.replaceState(null, "", window.location.pathname);

    if (state.startsWith(WEB_STATE_PREFIX)) {
      void finishSpeysSignIn(code, state, error).then((done) => {
        if (done || error === "access_denied") router.replace("/profile/account");
        else setFailed(true);
      });
      return;
    }
    if (!state.startsWith(APP_STATE_PREFIX)) {
      setLost(true);
      return;
    }
    const back = new URLSearchParams({ provider: "speys", state });
    if (code) back.set("code", code);
    if (error) back.set("error", error);
    const url = `${APP_RETURN_URL}#${back.toString()}`;
    window.location.replace(url);
    const timer = window.setTimeout(() => setAppUrl(url), 1200);
    return () => window.clearTimeout(timer);
  }, [router]);

  return (
    <main className="world flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      {lost || failed ? (
        <>
          <p className="font-extrabold">{t(failed ? "account.failed" : "account.callbackLost")}</p>
          <a href={failed ? "/profile/account" : "/"} className="press font-bold text-ink-soft underline underline-offset-2">
            {t(failed ? "account.callbackAccount" : "account.callbackHome")}
          </a>
        </>
      ) : appUrl ? (
        <>
          <p className="font-extrabold">{t("account.callbackDone")}</p>
          <a href={appUrl} className="press flex min-h-14 items-center rounded-2xl bg-accent px-6 text-lg font-extrabold text-accent-ink">
            {t("account.callbackBack")}
          </a>
        </>
      ) : (
        <p className="font-bold text-ink-soft">{t("account.callbackWait")}</p>
      )}
    </main>
  );
}

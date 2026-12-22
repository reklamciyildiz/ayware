"use client";

import { useEffect, useState } from "react";
import { APP_RETURN_URL, APP_STATE_PREFIX } from "@/lib/account";
import { t } from "@/lib/i18n";

/**
 * Where Google returns after the Android app's sign-in in the browser (`lib/account.ts`): it hands the ID token back to
 * the app at `com.yigit033.matematikmacarasi://auth`, in the fragment so it stays out of server logs. Must be served on
 * `matematik.speys.site` and listed in the web client's redirect URIs. Speys has the same bridge
 * (`speys/frontend/app/(auth)/sso-callback`).
 *
 * The browser may not open an app address without a tap, so after a moment the page offers a button for it.
 */
export default function AuthCallbackPage() {
  const [appUrl, setAppUrl] = useState<string | null>(null);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const state = fragment.get("state") ?? "";
    // The token leaves the address bar and the history at once.
    window.history.replaceState(null, "", window.location.pathname);
    if (!state.startsWith(APP_STATE_PREFIX)) {
      setLost(true);
      return;
    }
    const back = new URLSearchParams({ state });
    const token = fragment.get("id_token");
    if (token) back.set("id_token", token);
    const error = fragment.get("error");
    if (error) back.set("error", error);
    const url = `${APP_RETURN_URL}#${back.toString()}`;
    window.location.replace(url);
    const timer = window.setTimeout(() => setAppUrl(url), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main className="world flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      {lost ? (
        <>
          <p className="font-extrabold">{t("account.callbackLost")}</p>
          <a href="/" className="press font-bold text-ink-soft underline underline-offset-2">
            {t("account.callbackHome")}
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

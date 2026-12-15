"use client";

import { useState } from "react";
import { signIn, type Provider } from "@/lib/account";
import { useTranslations } from "@/lib/i18n";
import { BrandMark } from "./Shell";
import SpeysLogo from "./SpeysLogo";

const button =
  "flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-app-border bg-app-surface px-4 text-sm font-bold text-app-text disabled:opacity-50";

/** Signed out: Speys first (with its logo, as every Speys sign-in), then Google and Apple. */
export function SignIn() {
  const t = useTranslations("panel");
  const [busy, setBusy] = useState<Provider | null>(null);
  const [failed, setFailed] = useState(false);

  const start = async (provider: Provider) => {
    setBusy(provider);
    setFailed(false);
    const result = await signIn(provider);
    if (result === "failed") setFailed(true);
    if (result !== "browser") setBusy(null);
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-6">
      <div className="w-full max-w-xs">
        <div className="mb-6 flex flex-col items-center gap-3">
          <BrandMark size={44} />
          <h1 className="text-center text-xl font-black tracking-tight">{t("signIn.title")}</h1>
        </div>
        <div className="flex flex-col gap-2.5">
          <button type="button" disabled={busy !== null} onClick={() => void start("speys")} className={button}>
            <SpeysLogo size={22} className="shrink-0" />
            {t("signIn.speys")}
          </button>
          <button type="button" disabled={busy !== null} onClick={() => void start("google")} className={button}>
            <GoogleMark />
            {t("signIn.google")}
          </button>
          <button type="button" disabled={busy !== null} onClick={() => void start("apple")} className={button}>
            <AppleMark />
            {t("signIn.apple")}
          </button>
        </div>
        {failed && <p className="mt-4 text-center text-sm font-bold text-app-muted">{t("signIn.failed")}</p>}
      </div>
    </main>
  );
}

/** Google's mark, untouched (its brand rules). */
function GoogleMark() {
  return (
    <svg className="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg className="size-5 shrink-0" viewBox="0 0 384 512" fill="currentColor" aria-hidden>
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4.1 190.1 4.1 270.7c0 45.4 17.1 113 54 165.5 19.3 27.2 41.2 55 70.8 55s40.2-22.1 76-22.1c35.2 0 45.1 22.1 75.1 22.1s52-25.1 70.3-52.1c25.4-36.5 35.8-71.8 36-73.4-.6-.4-69.6-26.4-69.8-106.1zm-82.5-171.7c17.1-20.7 28.5-49.4 25.3-78-24.8 1.1-54.7 16.5-72.5 37.5-16.1 18.9-30.2 48.8-26.4 76.5 27.7 2.1 56.5-15.3 73.6-36z" />
    </svg>
  );
}

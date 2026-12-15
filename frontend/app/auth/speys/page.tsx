"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { finishSpeysSignIn } from "@/lib/account";
import { useTranslations } from "@/lib/i18n";

/**
 * Where Speys returns after "Speys ile giriş" (`lib/account.ts`), with `?code=…&state=…` (or `error=…`). Listed at
 * Speys (`SIGN_IN_CLIENTS` → `ayware-panel`) and at Ayware (`backend/lib/speys.ts`). The code is useless without the
 * verifier this browser kept; it still leaves the address bar at once.
 */
/**
 * One finish per page load. React runs the effect twice in development; the second run found the address already
 * cleared and showed "tamamlanmadı" while the first had signed in (14 December 2026).
 */
let finishing: ReturnType<typeof finishSpeysSignIn> | null = null;

function finishOnce(): ReturnType<typeof finishSpeysSignIn> {
  if (!finishing) {
    const query = new URLSearchParams(window.location.search);
    window.history.replaceState(null, "", window.location.pathname);
    finishing = finishSpeysSignIn(query.get("code"), query.get("state"), query.get("error"));
  }
  return finishing;
}

export default function SpeysReturnPage() {
  const t = useTranslations("panel");
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void finishOnce().then((result) => {
      if (!live) return;
      finishing = null;
      if (result === "failed") setFailed(true);
      else router.replace("/");
    });
    return () => {
      live = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      {failed ? (
        <>
          <p className="font-bold">{t("signIn.speysFailed")}</p>
          <a href="/" className="text-sm font-bold text-app-muted underline underline-offset-2">
            {t("signIn.again")}
          </a>
        </>
      ) : (
        <p className="text-sm font-bold text-app-muted">{t("signIn.waiting")}</p>
      )}
    </main>
  );
}

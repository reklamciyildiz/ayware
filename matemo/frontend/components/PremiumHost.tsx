"use client";

import { useEffect } from "react";
import { useLegacyPending } from "@/components/LegacyImport";
import { refreshPremium } from "@/lib/billing";
import { refreshCode } from "@/lib/premium-code";
import { syncPurchases } from "@/lib/purchases";
import { claimDailyBonus } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * Asks Google Play what this device bought, and checks (and when due renews) a premium code's licence, when the app
 * opens and each time it comes back (a purchase finished in Play, a refund, a subscription ended, a code revoked), then
 * gives Premium's daily stars. Where Ayware's backend is offered, the purchases go there too and its answer is kept
 * (lib/purchases.ts; Premium given from Speys' panel arrives this way). Draws nothing; on the web the stores aren't asked.
 *
 * Not before the Kotlin app's data has moved in (LegacyImport): on the first launch after the update the code's licence
 * is only there once the move is done, and a check that ran first would leave Premium off until the next launch.
 */
export function PremiumHost() {
  const hydrated = useHydrated();
  const pending = useLegacyPending();
  const ready = hydrated && !pending;
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      void Promise.allSettled([refreshPremium(), refreshCode(), syncPurchases()]).finally(() => claimDailyBonus());
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [ready]);
  return null;
}

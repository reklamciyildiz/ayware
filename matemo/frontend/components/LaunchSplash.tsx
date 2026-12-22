"use client";

import { useEffect, useState } from "react";
import { useLegacyPending } from "@/components/LegacyImport";
import { t } from "@/lib/i18n";
import { LAUNCH_SEEN } from "@/lib/launch";
import { useHydrated } from "@/lib/storage";

/**
 * The launch art (the Kotlin app's BrandedLaunchSplash, the same picture `public/launch/splash.webp`): after the system
 * splash (the brand mark on navy, android/.../styles.xml), the illustrated screen with "Yükleniyor..." and a gold light
 * that sweeps the bar (no made-up percentage), then a soft fade into the app.
 *
 * Only on a cold launch of the phone app: the head script (`LAUNCH_SCRIPT`, lib/launch.ts, in app/layout.tsx) marks `<html data-splash>`
 * before the first paint, so the art is there from the first frame (it is in the static HTML; CSS hides it unless
 * marked). Not on the web, not again after a reload in the same run (an OTA update, a full navigation).
 *
 * Held as Kotlin held it (950 ms), and on the first launch after the update until the Kotlin app's data has moved in
 * (LegacyImport), so the child sees the art rather than the plain blue of the move; never longer than `CAP`.
 */
const HOLD = 950;
const FADE = 460;
const CAP = 6000;

export function LaunchSplash() {
  const hydrated = useHydrated();
  const pending = useLegacyPending();
  const [phase, setPhase] = useState<"on" | "fading" | "off">("on");

  useEffect(() => {
    if (!hydrated || phase !== "on") return;
    const root = document.documentElement;
    if (!root.hasAttribute("data-splash")) {
      setPhase("off");
      return;
    }
    // performance.now() counts from the page's start, so the hold includes the time the page took to load.
    const wait = (pending ? CAP : HOLD) - performance.now();
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(LAUNCH_SEEN, "1");
      } catch {
        // Not kept: the art may show again on a reload, nothing more.
      }
      setPhase("fading");
    }, Math.max(0, wait));
    return () => window.clearTimeout(timer);
  }, [hydrated, pending, phase]);

  useEffect(() => {
    if (phase !== "fading") return;
    const timer = window.setTimeout(() => {
      document.documentElement.removeAttribute("data-splash");
      setPhase("off");
    }, FADE);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === "off") return null;
  return (
    <div className="launch-splash" data-fading={phase === "fading" ? "" : undefined} aria-hidden>
      <p className="launch-text">{t("launch.loading")}</p>
      <div className="launch-bar">
        <span />
      </div>
    </div>
  );
}

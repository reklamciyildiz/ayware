"use client";

import { Capacitor } from "@capacitor/core";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { backToLayer } from "@/lib/back-layers";
import { phoneBackTarget, recordVisit } from "@/lib/nav";

/** Writes every page shown on the back stack (lib/nav.ts), in one place, so pages needn't. Draws nothing. */
function Track() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => recordVisit(search ? `${pathname}?${search}` : pathname), [pathname, search]);
  return null;
}

/**
 * The phone's own back (Android), through @capacitor/app: listening to it turns off the WebView's history, so the
 * back stack answers it as the screen's back button does. The layer on top first (an open sheet closes, a running game
 * pauses, the page's back button), then the stack, and on the home page the app goes to the background.
 */
function PhoneBack() {
  const router = useRouter();
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let off: (() => void) | undefined;
    let gone = false;
    void import("@capacitor/app").then(({ App }) =>
      App.addListener("backButton", () => {
        if (backToLayer()) return;
        const target = phoneBackTarget(`${window.location.pathname}${window.location.search}`);
        if (target) router.replace(target);
        else void App.minimizeApp();
      }).then((handle) => {
        if (gone) void handle.remove();
        else off = () => void handle.remove();
      }),
    );
    return () => {
      gone = true;
      off?.();
    };
  }, [router]);
  return null;
}

export function BackTracker() {
  // useSearchParams needs a Suspense boundary in a static export.
  return (
    <>
      <Suspense fallback={null}>
        <Track />
      </Suspense>
      <PhoneBack />
    </>
  );
}

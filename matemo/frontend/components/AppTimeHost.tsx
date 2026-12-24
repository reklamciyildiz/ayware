"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { addAppTime, APP_TIME_KEY, frontMs, readAppTime } from "@/lib/app-time";
import { localDay } from "@/lib/assignments";
import { readStored, writeStored } from "@/lib/storage";

/** How often the clock looks while the app is in front. */
const TICK_MS = 15 * 1000;
/** How often what was counted is written (and so goes to the account); going to the back writes at once. */
const WRITE_MS = 60 * 1000;

/**
 * Counts the app's time in front into `mm.time` (lib/app-time.ts). The page being visible is the app being in front:
 * the WebView turns hidden in the background and with the screen off, and on the phone the app's own state says the
 * same (either one stops the clock). A gap with the timers stopped (the device asleep) counts nothing.
 */
export function AppTimeHost() {
  useEffect(() => {
    let since: number | null = document.visibilityState === "visible" ? Date.now() : null;
    let unsaved = 0;
    let wroteAt = Date.now();

    const look = () => {
      if (since === null) return;
      const now = Date.now();
      unsaved += frontMs(since, now, TICK_MS);
      since = now;
    };
    const save = () => {
      wroteAt = Date.now();
      const whole = Math.floor(unsaved / 1000);
      if (whole <= 0) return;
      unsaved -= whole * 1000;
      writeStored(APP_TIME_KEY, addAppTime(readAppTime(readStored<unknown>(APP_TIME_KEY, null)), localDay(), whole));
    };
    const front = () => {
      if (since === null) since = Date.now();
    };
    const back = () => {
      look();
      since = null;
      save();
    };
    const onVisibility = () => (document.visibilityState === "visible" ? front() : back());

    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return back();
      look();
      if (Date.now() - wroteAt >= WRITE_MS) save();
    }, TICK_MS);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", back);
    const native = Capacitor.isNativePlatform()
      ? App.addListener("appStateChange", ({ isActive }) => (isActive && document.visibilityState === "visible" ? front() : back()))
      : null;

    return () => {
      back();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", back);
      void native?.then((listener) => listener.remove());
    };
  }, []);
  return null;
}

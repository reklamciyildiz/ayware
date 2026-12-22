"use client";

import { useSyncExternalStore } from "react";

/**
 * The panel's theme: dark (the default) or light, kept in this browser. Set on <html> as `data-theme`; the script in
 * app/layout.tsx sets it before the first paint so a light panel doesn't flash dark.
 */

export type Theme = "dark" | "light";

export const THEME_KEY = "ayware-panel-theme";

const listeners = new Set<() => void>();

function current(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage off (private window): the choice lasts until the page closes.
  }
  for (const listener of listeners) listener();
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    current,
    () => "dark",
  );
}

/** Runs in <head> before the page paints. */
export const themeScript = `try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="light")document.documentElement.dataset.theme="light"}catch(e){}`;

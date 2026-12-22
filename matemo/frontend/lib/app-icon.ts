"use client";

import { Capacitor, registerPlugin } from "@capacitor/core";

/**
 * The launcher icon (Kotlin's IconSelectorActivity, Selim, 7 December 2026): the app's own plugin
 * (`android/.../AppIconPlugin.java`) turns on one of four activity-aliases. Only on Android; Android is the one that
 * says which is on, so an icon picked in the Kotlin app is still the picked one here.
 */
export const APP_ICONS = ["brand", "classic", "robot", "space"] as const;
export type AppIcon = (typeof APP_ICONS)[number];

interface AppIconPlugin {
  get(): Promise<{ icon: AppIcon }>;
  set(options: { icon: AppIcon }): Promise<void>;
}

const AppIcon = registerPlugin<AppIconPlugin>("AppIcon");

export const canChangeIcon = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

export async function currentIcon(): Promise<AppIcon | null> {
  if (!canChangeIcon()) return null;
  try {
    return (await AppIcon.get()).icon;
  } catch {
    return null;
  }
}

/** True once Android took it; the launcher may take a moment to show the new icon. */
export async function setIcon(icon: AppIcon): Promise<boolean> {
  if (!canChangeIcon()) return false;
  try {
    await AppIcon.set({ icon });
    return true;
  } catch {
    return false;
  }
}

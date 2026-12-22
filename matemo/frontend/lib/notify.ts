"use client";

import { Capacitor } from "@capacitor/core";
import { readTodayPath, stopDone } from "./daily";
import { t } from "./i18n";
import { readGrade } from "./profile";
import { planReminders, readReminders, REMINDER_IDS } from "./reminders";

/**
 * The phone's side of the reminders (`lib/reminders.ts`), through @capacitor/local-notifications. Nothing on the web.
 * Android asks the grown-up for permission the first time something is scheduled; that waits until the child has
 * picked a grade, so the very first screen isn't a system dialog.
 */
export const canNotify = () => Capacitor.isNativePlatform();

const plugin = async () => (await import("@capacitor/local-notifications")).LocalNotifications;
const CHANNEL = "reminders";

/** Cancels this app's reminders and sets the week's again from today's path and the settings. */
export async function syncReminders(now = new Date()): Promise<void> {
  if (!canNotify() || readGrade() === null) return;
  const notifications = await plugin();
  try {
    await notifications.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) });
    const settings = readReminders();
    if (!settings.on) return;
    await notifications.createChannel({ id: CHANNEL, name: t("reminders.channel"), importance: 3 });
    const left = readTodayPath(now).stops.filter((s) => !stopDone(s)).length;
    await notifications.schedule({
      notifications: planReminders(now, settings.hour, left).map((r) => ({
        id: r.id,
        channelId: CHANNEL,
        title: t("reminders.title"),
        body: r.left === null ? t("reminders.newDay") : t("reminders.left", { n: r.left }),
        schedule: { at: r.at, allowWhileIdle: true },
        smallIcon: "ic_brand_monochrome",
        iconColor: "#0874BA",
        extra: { to: "/daily" },
      })),
    });
  } catch {
    // Permission refused or the system said no: the app works the same without reminders.
  }
}

/** Whether Android lets the app show notifications ("granted", "denied", or "prompt" before it was asked). */
export async function notifyPermission(): Promise<string | null> {
  if (!canNotify()) return null;
  try {
    return (await (await plugin()).checkPermissions()).display;
  } catch {
    return null;
  }
}

/** Opens the page a tapped reminder points to. */
export async function onReminderTap(open: (to: string) => void): Promise<() => void> {
  if (!canNotify()) return () => {};
  const handle = await (await plugin()).addListener("localNotificationActionPerformed", (action) => {
    const to = action.notification.extra?.to;
    if (typeof to === "string") open(to);
  });
  return () => void handle.remove();
}

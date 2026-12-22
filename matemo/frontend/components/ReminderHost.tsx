"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { onReminderTap, syncReminders } from "@/lib/notify";

/**
 * Sets the week's reminders when the app opens and every time it is left (so today's counts the stops just played),
 * and opens the day's path when a reminder is tapped. Draws nothing; on the web it does nothing.
 */
export function ReminderHost() {
  const router = useRouter();
  useEffect(() => {
    const sync = () => void syncReminders();
    sync();
    document.addEventListener("visibilitychange", sync);
    let stop = () => {};
    void onReminderTap((to) => router.push(to)).then((off) => (stop = off));
    return () => {
      document.removeEventListener("visibilitychange", sync);
      stop();
    };
  }, [router]);
  return null;
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { setGameplay, sounds } from "@/lib/sound";

/**
 * The music's lifecycle, as the Kotlin app's (Application owns it, navigation never stops it): the first touch
 * anywhere opens audio and starts the theme; on a game's play screen the theme drops to about half.
 */
export function AudioHost() {
  const path = usePathname();
  useEffect(() => {
    setGameplay(/^\/games\/[^/]+\/play/.test(path ?? ""));
  }, [path]);
  useEffect(() => {
    const first = () => sounds.unlock();
    window.addEventListener("pointerdown", first, { once: true });
    return () => window.removeEventListener("pointerdown", first);
  }, []);
  return null;
}

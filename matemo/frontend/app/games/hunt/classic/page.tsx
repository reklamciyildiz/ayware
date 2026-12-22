"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * The classic atlas had its own page; Kumsal Koyu, Gizemli Orman and Antik Tapınak are now listed in Sayı Avı's lobby
 * under each difficulty (Selim, 7 December 2026). An old link lands there.
 */
export default function HuntClassicPage() {
  const router = useRouter();
  useEffect(() => router.replace("/games/hunt"), [router]);
  return <main className="hunt world min-h-dvh" />;
}

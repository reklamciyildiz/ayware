"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { DailyPathView, sceneName } from "@/components/daily/DailyPath";
import { TopBar } from "@/components/game/GameParts";
import { StarFilledIcon } from "@/components/icons";
import { starsOf, useHistory } from "@/lib/daily";
import { t } from "@/lib/i18n";
import { useHydrated } from "@/lib/storage";

/** A past day's path, as it was left (`/daily/day?d=2026-12-06`): to look back at, and to open a chest left shut. */
export default function PastDayPage() {
  return (
    <Suspense fallback={<main className="world min-h-dvh" />}>
      <PastDay />
    </Suspense>
  );
}

function PastDay() {
  const router = useRouter();
  const hydrated = useHydrated();
  const day = useSearchParams().get("d") ?? "";
  const path = useHistory().find((p) => p.day === day);

  useEffect(() => {
    if (hydrated && !path) router.replace("/daily");
  }, [hydrated, path, router]);

  if (!hydrated || !path) return <main className="world min-h-dvh" />;
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long" });

  return (
    <main className="world min-h-dvh">
      <div className="pb-safe-6 mx-auto max-w-md px-4">
        <TopBar
          title={t("daily.history")}
          back="/daily"
          right={
            <span className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-card px-3 font-extrabold">
              <span className="text-gold">
                <StarFilledIcon size={20} />
              </span>
              {t("daily.dayEarned", { n: starsOf(path) })}
            </span>
          }
        />
        <h2 className="text-2xl font-black">{sceneName(path.day)}</h2>
        <p className="mt-0.5 mb-4 font-bold text-ink-soft">{date}</p>
        <DailyPathView path={path} past />
      </div>
    </main>
  );
}

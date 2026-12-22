"use client";

import { DailyPathView, sceneName } from "@/components/daily/DailyPath";
import { DailyHistory } from "@/components/daily/History";
import { TopBar } from "@/components/game/GameParts";
import { StarFilledIcon } from "@/components/icons";
import { CHEST, chestWaiting, pathDone, starsOf, useDailyPath, useHistory } from "@/lib/daily";
import { t } from "@/lib/i18n";
import { useHydrated } from "@/lib/storage";

/** The day's path, whole: its scene and date, what it gives, the road with its stops and the chest; under it the days played. */
export default function DailyPage() {
  const hydrated = useHydrated();
  const path = useDailyPath();
  const history = useHistory();
  const date = new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });

  return (
    <main className="world min-h-dvh">
      <div className="pb-safe-6 mx-auto max-w-md px-4">
        <TopBar
          title={t("daily.title")}
          back="/"
          right={
            hydrated ? (
              <span className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-card px-3 font-extrabold">
                <span className="text-gold">
                  <StarFilledIcon size={20} />
                </span>
                {t("daily.earned", { n: starsOf(path) })}
              </span>
            ) : null
          }
        />
        {hydrated && (
          <>
            <h2 className="text-2xl font-black">{sceneName(path.day)}</h2>
            <p className="mt-0.5 font-bold text-ink-soft">{date}</p>
            <p className="mt-2 mb-4 text-sm text-ink-soft">{chestWaiting(path) ? t("daily.rewardOpen", { n: CHEST }) : pathDone(path) ? t("daily.finished") : t("daily.reward", { n: CHEST })}</p>
            <DailyPathView path={path} />
            <DailyHistory history={history} />
          </>
        )}
      </div>
    </main>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { ResultView } from "@/components/game/GameParts";
import { MissIcon, StreakIcon, TargetIcon } from "@/components/icons";
import { GalaxyScene } from "@/components/space/GalaxyScene";
import { t } from "@/lib/i18n";
import { readGrade } from "@/lib/profile";
import { begin, beginEndless, score, stars } from "@/lib/space/engine";
import { BoardNote } from "@/components/game/Board";
import { SPACE_BOARD as BOARD, type Goal } from "@/lib/space/board";
import { spaceStore } from "@/lib/space/store";
import { planetName, tierName } from "@/lib/space/text";
import { useHydrated } from "@/lib/storage";

export default function SpaceResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = spaceStore.useLastResult();
  const records = spaceStore.useRecords();
  const goal = useMemo(() => (result && !result.endless ? BOARD.next(records, result.planet, result.tier) : null), [records, result]);
  // The endless flight's record: the farthest flight, this one included (finish() wrote it before this page opened).
  const farthest = result ? BOARD.farthest(records, result.tier) : 0;
  // This flight finished the difficulty's fifth galaxy for the first time: its endless flight just opened.
  const opened = !!result && !result.endless && BOARD.justOpened(records, result.planet, result.tier);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/space");
  }, [hydrated, result, router]);

  // The map opens on the next goal, so "Haritaya dön" then "Kalkış" flies it; once every star is in, on the endless flight.
  useEffect(() => {
    if (!goal) return;
    if (opened) spaceStore.saveChoice({ planet: result!.planet, tier: result!.tier, endless: true });
    else spaceStore.saveChoice(goal.kind === "all" ? { planet: result!.planet, tier: result!.tier, endless: true } : { planet: goal.place, tier: goal.tier });
  }, [goal, opened, result]);

  if (!result) return <main className="space world min-h-dvh" />;

  if (result.endless) {
    return (
      <main className="space world flex min-h-dvh flex-col">
        <ResultView
          art={<GalaxyScene planet={result.planet} compact />}
          level={`${tierName(result.tier)} · ${t("space.endless.name")}`}
          title={t("space.endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("space.endless.count", { n: result.stage })}
          counts={[
            { icon: <TargetIcon size={22} />, value: result.firstTry, label: t("result.firstTry") },
            { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
            { icon: <StreakIcon size={22} />, value: result.bestCombo, label: t("result.combo") },
          ]}
          onAgain={() => {
            spaceStore.saveRun(beginEndless(Date.now(), result.tier, readGrade()));
            router.replace("/games/space/play");
          }}
          back="/games/space"
          more={
            hydrated ? (
              <BoardNote className="mt-4">
                {result.stage > 0 && result.stage >= farthest ? t("space.endless.record") : t("space.endless.goal", { n: farthest })}
              </BoardNote>
            ) : null
          }
        />
      </main>
    );
  }

  return (
    <main className="space world flex min-h-dvh flex-col">
      <ResultView
        art={<GalaxyScene planet={result.planet} compact />}
        level={planetName(result.planet)}
        title={t("space.done")}
        stars={stars(result)}
        score={score(result)}
        counts={[
          { icon: <TargetIcon size={22} />, value: result.stage, label: t("space.hits") },
          { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
          { icon: <StreakIcon size={22} />, value: result.bestCombo, label: t("result.combo") },
        ]}
        onAgain={() => {
          spaceStore.saveRun(begin(Date.now(), result.planet, result.tier, readGrade()));
          router.replace("/games/space/play");
        }}
        back="/games/space"
        more={
          hydrated && goal ? (
            <BoardNote className="mt-4">{opened ? t("space.endless.opened", { tier: tierName(result.tier) }) : goalText(goal)}</BoardNote>
          ) : null
        }
      />
    </main>
  );
}

function goalText(goal: Goal): string {
  switch (goal.kind) {
    case "again":
      return t("space.goal.again", { planet: planetName(goal.place) });
    case "place":
      return t("space.goal.planet", { planet: planetName(goal.place) });
    case "tier":
      return t("space.goal.tier", { tier: tierName(goal.done), next: tierName(goal.tier) });
    case "all":
      return t("space.allDone");
  }
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ForestTile } from "@/components/forest/ForestTile";
import { ResultView } from "@/components/game/GameParts";
import { tierName } from "@/components/game/RoundBoard";
import { BulbIcon, MissIcon, TargetIcon } from "@/components/icons";
import { begin, beginEndless, score, STAGES, stars, totalErrors, totalHints, type Stage } from "@/lib/forest/engine";
import { FOREST_BOARD as BOARD, forestStore, stageName } from "@/lib/forest/store";
import { t } from "@/lib/i18n";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

export default function ForestResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = forestStore.useLastResult();
  const records = forestStore.useRecords();
  const place = result && !result.endless ? STAGES[result.part ?? 0] : null;
  const goal = useMemo(() => (result && place ? BOARD.next(records, place, result.difficulty) : null), [records, result, place]);
  // This round finished the difficulty's fourth stage for the first time: its endless round just opened.
  const opened = !!result && !!place && BOARD.justOpened(records, place, result.difficulty);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/forest");
  }, [hydrated, result, router]);

  // The lobby opens on the next goal, so "back" then start plays it; once every star is in, on the endless round.
  useEffect(() => {
    if (!goal || !result || !place) return;
    if (opened || goal.kind === "all") forestStore.saveChoice({ difficulty: result.difficulty, part: result.part, endless: true });
    else forestStore.saveChoice({ difficulty: goal.tier, part: STAGES.indexOf(goal.place) });
  }, [goal, opened, result, place]);

  if (!result) return <main className="woods world min-h-dvh" />;
  const helped = totalErrors(result) > 0 || totalHints(result) > 0;
  const art = (
    <div className="h-24 w-full overflow-hidden rounded-[22px]">
      <ForestTile className="block size-full" />
    </div>
  );
  const review = (
    <Link href="/games/forest/review" className="press flex min-h-12 items-center justify-center rounded-2xl border border-line font-bold">
      {t("review.open")}
    </Link>
  );

  if (result.endless) {
    const right = result.right ?? 0;
    return (
      <main className="woods world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${tierName(result.difficulty)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("endless.count", { n: right })}
          counts={[
            { icon: <TargetIcon size={22} />, value: result.lap ?? 0, label: t("forest.endless.laps") },
            { icon: <MissIcon size={22} />, value: totalErrors(result), label: t("result.misses") },
            { icon: <BulbIcon size={22} />, value: totalHints(result), label: t("play.hint") },
          ]}
          more={
            <div className="mt-4 flex w-full flex-col gap-2.5">
              {hydrated && <BoardNote className="">{endlessResultText(right, BOARD.farthest(records, result.difficulty))}</BoardNote>}
              {review}
            </div>
          }
          onAgain={() => {
            forestStore.saveRun(beginEndless(Date.now(), result.difficulty, readGrade() ?? result.grade ?? null));
            router.replace("/games/forest/play");
          }}
          back="/games/forest"
        />
      </main>
    );
  }

  const part = result.part ?? 0;
  return (
    <main className="woods world flex min-h-dvh flex-col">
      <ResultView
        art={art}
        level={`${stageName(part)} · ${tierName(result.difficulty)}`}
        // The last stage wakes the old tree: the forest is saved.
        title={part === STAGES.length - 1 ? t("forest.done") : t("forest.stageDone")}
        stars={stars(result)}
        score={score(result)}
        counts={[
          { icon: <MissIcon size={22} />, value: totalErrors(result), label: t("result.misses") },
          { icon: <BulbIcon size={22} />, value: totalHints(result), label: t("play.hint") },
        ]}
        more={
          <div className="mt-4 flex w-full flex-col gap-2.5">
            {hydrated && goal && (
              <BoardNote className="">{opened ? t("endless.opened", { tier: tierName(result.difficulty) }) : goalText(goal, tierName, (p: Stage) => stageName(STAGES.indexOf(p)))}</BoardNote>
            )}
            <p className="text-ink-soft">{t(helped ? "forest.advice.again" : "forest.advice.next")}</p>
            {review}
          </div>
        }
        onAgain={() => {
          forestStore.saveRun(begin(Date.now(), result.difficulty, part, readGrade() ?? result.grade ?? null));
          router.replace("/games/forest/play");
        }}
        back="/games/forest"
      />
    </main>
  );
}

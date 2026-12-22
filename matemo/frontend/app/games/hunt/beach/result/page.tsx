"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { HuntTile } from "@/components/hunt/HuntTile";
import { BulbIcon, MissIcon, TargetIcon } from "@/components/icons";
import { advice, begin, beginEndless, rightMoves, score, STAGES, stars, totalErrors, totalHints, type Stage } from "@/lib/hunt/beach";
import { BEACH_BOARD as BOARD } from "@/lib/hunt/classic-board";
import { beachStore, classicStageName, updateClassicChoice } from "@/lib/hunt/classic-store";
import { t, type MessageKey } from "@/lib/i18n";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * A Kumsal Koyu round's result: one stage (Selim, 7 December 2026: a round is one stage, as in Orman Keşfi), its stars,
 * the next goal on the board; again plays the same stage.
 */
export default function BeachResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = beachStore.useLastResult();
  const records = beachStore.useRecords();
  const place = result && !result.endless ? STAGES[result.part ?? 0] : null;
  const goal = useMemo(() => (result && place ? BOARD.next(records, place, result.difficulty) : null), [records, result, place]);
  // This round finished the difficulty's last stage for the first time: its endless round just opened.
  const opened = !!result && !!place && BOARD.justOpened(records, place, result.difficulty);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/hunt");
  }, [hydrated, result, router]);

  // The sheet opens on the next goal, so start then plays it; once every star is in, on the endless round. The choice
  // is shared with the other region, so only this one's part of it changes.
  useEffect(() => {
    if (!goal || !result || !place) return;
    if (opened || goal.kind === "all") updateClassicChoice({ difficulty: result.difficulty, beachPart: result.part, endless: "beach" });
    else updateClassicChoice({ difficulty: goal.tier, beachPart: STAGES.indexOf(goal.place), endless: undefined });
  }, [goal, opened, result, place]);

  if (!result) return <main className="hunt world min-h-dvh" />;
  const tierName = (d: number) => t(`tier.${d}` as MessageKey);
  const review = (
    <Link href="/games/hunt/beach/review" className="press flex min-h-12 items-center justify-center rounded-2xl border border-line font-bold">
      {t("review.open")}
    </Link>
  );

  if (result.endless) {
    const count = rightMoves(result);
    return (
      <main className="hunt world flex min-h-dvh flex-col">
        <ResultView
          art={
            <div className="h-24 w-full overflow-hidden rounded-[22px]">
              <HuntTile className="block size-full" />
            </div>
          }
          level={`${t("classic.beach")} · ${tierName(result.difficulty)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={count}
          scoreText={t("endless.count", { n: count })}
          counts={[
            { icon: <TargetIcon size={22} />, value: result.lap ?? 0, label: t("classic.endless.laps") },
            { icon: <MissIcon size={22} />, value: totalErrors(result), label: t("result.misses") },
            { icon: <BulbIcon size={22} />, value: totalHints(result), label: t("play.hint") },
          ]}
          more={
            <div className="mt-4 flex w-full flex-col gap-2.5">
              {hydrated && <BoardNote className="">{endlessResultText(count, BOARD.farthest(records, result.difficulty))}</BoardNote>}
              {review}
            </div>
          }
          onAgain={() => {
            beachStore.saveRun(beginEndless(Date.now(), result.difficulty, readGrade() ?? result.grade ?? null));
            router.replace("/games/hunt/beach");
          }}
          back="/games/hunt"
        />
      </main>
    );
  }

  const part = result.part ?? 0;
  return (
    <main className="hunt world flex min-h-dvh flex-col">
      <ResultView
        art={
          <div className="h-24 w-full overflow-hidden rounded-[22px]">
            <HuntTile className="block size-full" />
          </div>
        }
        level={`${classicStageName("beach", part)} · ${tierName(result.difficulty)}`}
        // The seal opens the treasure: the cove is explored.
        title={part === STAGES.length - 1 ? t("beach.done") : t("beach.stageDone")}
        stars={stars(result)}
        score={score(result)}
        counts={[
          { icon: <MissIcon size={22} />, value: totalErrors(result), label: t("result.misses") },
          { icon: <BulbIcon size={22} />, value: totalHints(result), label: t("play.hint") },
        ]}
        more={
          <div className="mt-4 flex w-full flex-col gap-2.5">
            <p className="text-ink-soft">{t(advice(result) as MessageKey)}</p>
            {hydrated && goal && (
              <BoardNote className="">{opened ? t("endless.opened", { tier: tierName(result.difficulty) }) : goalText(goal, tierName, (p: Stage) => classicStageName("beach", STAGES.indexOf(p)))}</BoardNote>
            )}
            {review}
          </div>
        }
        onAgain={() => {
          beachStore.saveRun(begin(Date.now(), result.difficulty, part, readGrade() ?? result.grade ?? null));
          router.replace("/games/hunt/beach");
        }}
        back="/games/hunt"
      />
    </main>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { BulbIcon, MissIcon, TargetIcon } from "@/components/icons";
import { TEMPLE_BOARD as BOARD } from "@/lib/hunt/classic-board";
import { classicStageName, templeStore, updateClassicChoice } from "@/lib/hunt/classic-store";
import { begin, beginEndless, rightMoves, RITUALS, score, stars, totalErrors, totalHints, type Ritual } from "@/lib/hunt/temple";
import { t, type MessageKey } from "@/lib/i18n";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * An Antik Tapınak round's result: one room (Selim, 7 December 2026: a round is one room, as a stage in Orman Keşfi),
 * its stars, the next goal on the board; again plays the same room.
 */
export default function TempleResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = templeStore.useLastResult();
  const records = templeStore.useRecords();
  const place = result && !result.endless ? RITUALS[result.part ?? 0] : null;
  const goal = useMemo(() => (result && place ? BOARD.next(records, place, result.difficulty) : null), [records, result, place]);
  // This round finished the difficulty's last room for the first time: its endless round just opened.
  const opened = !!result && !!place && BOARD.justOpened(records, place, result.difficulty);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/hunt");
  }, [hydrated, result, router]);

  // The sheet opens on the next goal, so start then plays it; once every star is in, on the endless round. The choice
  // is shared with the other region, so only this one's part of it changes.
  useEffect(() => {
    if (!goal || !result || !place) return;
    if (opened || goal.kind === "all") updateClassicChoice({ difficulty: result.difficulty, templePart: result.part, endless: "temple" });
    else updateClassicChoice({ difficulty: goal.tier, templePart: RITUALS.indexOf(goal.place), endless: undefined });
  }, [goal, opened, result, place]);

  if (!result) return <main className="hunt world min-h-dvh" />;
  const tierName = (d: number) => t(`tier.${d}` as MessageKey);
  const review = (
    <Link href="/games/hunt/temple/review" className="press flex min-h-12 items-center justify-center rounded-2xl border border-line font-bold">
      {t("review.open")}
    </Link>
  );

  if (result.endless) {
    const count = rightMoves(result);
    return (
      <main className="hunt world flex min-h-dvh flex-col">
        <ResultView
          art={
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/hunt/temple-hero.svg" alt="" className="h-24 w-full rounded-[22px] object-cover" />
          }
          level={`${t("classic.temple")} · ${tierName(result.difficulty)} · ${t("endless.name")}`}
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
            templeStore.saveRun(beginEndless(Date.now(), result.difficulty, readGrade() ?? result.grade ?? null));
            router.replace("/games/hunt/temple");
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
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/hunt/temple-hero.svg" alt="" className="h-24 w-full rounded-[22px] object-cover" />
        }
        level={`${classicStageName("temple", part)} · ${tierName(result.difficulty)}`}
        // The mirror lights the temple up again.
        title={part === RITUALS.length - 1 ? t("temple.done") : t("temple.stageDone")}
        stars={stars(result)}
        score={score(result)}
        counts={[
          { icon: <MissIcon size={22} />, value: totalErrors(result), label: t("result.misses") },
          { icon: <BulbIcon size={22} />, value: totalHints(result), label: t("play.hint") },
        ]}
        more={
          <div className="mt-4 flex w-full flex-col gap-2.5">
            <p className="text-sm text-ink-soft tabular-nums">{t("temple.roomCount", { a: result.attempts[part], e: result.errors[part] })}</p>
            {hydrated && goal && (
              <BoardNote className="">{opened ? t("endless.opened", { tier: tierName(result.difficulty) }) : goalText(goal, tierName, (p: Ritual) => classicStageName("temple", RITUALS.indexOf(p)))}</BoardNote>
            )}
            {review}
          </div>
        }
        onAgain={() => {
          templeStore.saveRun(begin(Date.now(), result.difficulty, part, readGrade() ?? result.grade ?? null));
          router.replace("/games/hunt/temple");
        }}
        back="/games/hunt"
      />
    </main>
  );
}

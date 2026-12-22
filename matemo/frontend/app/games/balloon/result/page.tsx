"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { SkyScene } from "@/components/balloon/BalloonArt";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { MissIcon, StreakIcon, TargetIcon } from "@/components/icons";
import { balloonBoard } from "@/lib/balloon/board";
import { begin, beginEndless, score, solved, stars } from "@/lib/balloon/engine";
import { balloonStore, realmName, tierName } from "@/lib/balloon/store";
import { readGrade } from "@/lib/profile";
import { t } from "@/lib/i18n";
import { useHydrated } from "@/lib/storage";

export default function BalloonResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = balloonStore.useLastResult();
  const records = balloonStore.useRecords();
  // The board of the flight's grade (a flight saved before grades counts every realm).
  const BOARD = useMemo(() => balloonBoard(result?.grade), [result]);
  const goal = useMemo(() => (result && !result.endless ? BOARD.next(records, result.realm, result.tier) : null), [BOARD, records, result]);
  // This flight finished the difficulty's fifth realm for the first time: its endless flight just opened.
  const opened = !!result && !result.endless && BOARD.justOpened(records, result.realm, result.tier);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/balloon");
  }, [hydrated, result, router]);

  // The map opens on the next goal, so "Haritaya dön" then start plays it; once every star is in, on the endless flight.
  useEffect(() => {
    if (!goal || !result) return;
    const { realm, tier, pace } = result;
    if (opened || goal.kind === "all") balloonStore.saveChoice({ realm, tier, pace, endless: true });
    else balloonStore.saveChoice({ realm: goal.place, tier: goal.tier, pace });
  }, [goal, opened, result]);

  if (!result) return <main className="balloon world min-h-dvh" />;

  const art = (
    <div className="h-24 w-full overflow-hidden rounded-[22px]">
      <SkyScene realm={result.realm} className="block size-full" />
    </div>
  );

  if (result.endless) {
    const count = solved(result);
    return (
      <main className="balloon world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${tierName(result.tier)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("endless.count", { n: count })}
          counts={[
            { icon: <TargetIcon size={22} />, value: result.firstTry, label: t("result.firstTry") },
            { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
            { icon: <StreakIcon size={22} />, value: result.bestStreak, label: t("result.combo") },
          ]}
          onAgain={() => {
            balloonStore.saveRun(beginEndless(Date.now(), result.tier, result.pace, result.grade ?? readGrade() ?? 3));
            router.replace("/games/balloon/play");
          }}
          back="/games/balloon"
          more={hydrated ? <BoardNote className="mt-4">{endlessResultText(count, BOARD.farthest(records, result.tier))}</BoardNote> : null}
        />
      </main>
    );
  }

  return (
    <main className="balloon world flex min-h-dvh flex-col">
      <ResultView
        art={art}
        level={`${realmName(result.realm)} · ${tierName(result.tier)}`}
        title={t("balloon.done")}
        stars={stars(result)}
        score={score(result)}
        counts={[
          { icon: <TargetIcon size={22} />, value: result.firstTry, label: t("result.firstTry") },
          { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
          { icon: <StreakIcon size={22} />, value: result.bestStreak, label: t("result.combo") },
        ]}
        onAgain={() => {
          balloonStore.saveRun(begin(Date.now(), result.realm, result.tier, result.pace, result.grade ?? readGrade() ?? 3));
          router.replace("/games/balloon/play");
        }}
        back="/games/balloon"
        more={
          hydrated && goal ? (
            <BoardNote className="mt-4">{opened ? t("endless.opened", { tier: tierName(result.tier) }) : goalText(goal, tierName, realmName)}</BoardNote>
          ) : null
        }
      />
    </main>
  );
}

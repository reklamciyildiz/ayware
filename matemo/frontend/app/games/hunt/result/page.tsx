"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { tierName } from "@/components/game/RoundBoard";
import { BulbIcon, MissIcon, TargetIcon } from "@/components/icons";
import { HuntTile } from "@/components/hunt/HuntTile";
import { t, type MessageKey } from "@/lib/i18n";
import { begin, beginEndless, CHAPTERS, score, stars } from "@/lib/hunt/engine";
import { chapterPlace, HUNT_BOARD as BOARD, huntStore, placeChapter, type ChapterPlace } from "@/lib/hunt/store";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

const placeName = (place: ChapterPlace) => t(`hunt.chapter.${placeChapter(place)}` as MessageKey);

export default function HuntResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = huntStore.useLastResult();
  const records = huntStore.useRecords();
  const place = result && !result.endless ? chapterPlace(result.chapter ?? 0) : null;
  const goal = useMemo(() => (result && place ? BOARD.next(records, place, result.difficulty) : null), [records, result, place]);
  // This round finished the difficulty's fourth chapter for the first time: its endless round just opened.
  const opened = !!result && !!place && BOARD.justOpened(records, place, result.difficulty);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/hunt");
  }, [hydrated, result, router]);

  // The lobby opens on the next goal, so "back" then start plays it; once every star is in, on the endless round.
  useEffect(() => {
    if (!goal || !result || !place) return;
    if (opened || goal.kind === "all") huntStore.saveChoice({ difficulty: result.difficulty, chapter: result.chapter, endless: true });
    else huntStore.saveChoice({ difficulty: goal.tier, chapter: placeChapter(goal.place) });
  }, [goal, opened, result, place]);

  if (!result) return <main className="hunt world min-h-dvh" />;

  const art = (
    <div className="h-24 w-full overflow-hidden rounded-[22px]">
      <HuntTile className="block size-full" />
    </div>
  );
  const counts = [
    { icon: <TargetIcon size={22} />, value: result.clean, label: t("hunt.clean") },
    { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
    { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
  ];
  const again = () => {
    const grade = readGrade() ?? result.grade;
    huntStore.saveRun(result.endless ? beginEndless(Date.now(), grade, result.difficulty) : begin(Date.now(), grade, result.difficulty, result.chapter ?? 0));
    router.replace("/games/hunt/play");
  };

  if (result.endless) {
    return (
      <main className="hunt world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${tierName(result.difficulty)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("endless.count", { n: result.index })}
          counts={counts}
          onAgain={again}
          back="/games/hunt"
          more={hydrated ? <BoardNote className="mt-4">{endlessResultText(result.index, BOARD.farthest(records, result.difficulty))}</BoardNote> : null}
        />
      </main>
    );
  }

  const chapter = result.chapter ?? 0;
  return (
    <main className="hunt world flex min-h-dvh flex-col">
      <ResultView
        art={art}
        level={`${t(`hunt.chapter.${chapter}` as MessageKey)} · ${tierName(result.difficulty)}`}
        // The last chapter is the treasure itself.
        title={chapter === CHAPTERS - 1 ? t("hunt.done") : t("hunt.chapterDone")}
        stars={stars(result)}
        score={score(result)}
        counts={counts}
        onAgain={again}
        back="/games/hunt"
        more={
          hydrated && goal ? (
            <BoardNote className="mt-4">{opened ? t("endless.opened", { tier: tierName(result.difficulty) }) : goalText(goal, tierName, placeName)}</BoardNote>
          ) : null
        }
      />
    </main>
  );
}

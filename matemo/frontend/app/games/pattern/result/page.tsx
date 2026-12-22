"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { tierName } from "@/components/game/RoundBoard";
import { BulbIcon, MissIcon, StreakIcon, TargetIcon } from "@/components/icons";
import { PatternTile } from "@/components/pattern/PatternTile";
import { t } from "@/lib/i18n";
import { begin, beginEndless, score, stars, WORLDS } from "@/lib/pattern/engine";
import { PATTERN_BOARD as BOARD, patternStore, worldName, type PatternWorld } from "@/lib/pattern/store";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

const placeName = (place: PatternWorld) => worldName(WORLDS.indexOf(place));

export default function PatternResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = patternStore.useLastResult();
  const records = patternStore.useRecords();
  const place = result && !result.endless ? WORLDS[result.world ?? 0] : null;
  const goal = useMemo(() => (result && place ? BOARD.next(records, place, result.difficulty) : null), [records, result, place]);
  // This round finished the difficulty's fifth world for the first time: its endless round just opened.
  const opened = !!result && !!place && BOARD.justOpened(records, place, result.difficulty);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/pattern");
  }, [hydrated, result, router]);

  // The lobby opens on the next goal, so "back" then start plays it; once every star is in, on the endless round.
  useEffect(() => {
    if (!goal || !result || !place) return;
    if (opened || goal.kind === "all") patternStore.saveChoice({ difficulty: result.difficulty, world: result.world, endless: true });
    else patternStore.saveChoice({ difficulty: goal.tier, world: WORLDS.indexOf(goal.place) });
  }, [goal, opened, result, place]);

  if (!result) return <main className="forest world min-h-dvh" />;

  const art = (
    <div className="h-24 w-full overflow-hidden rounded-[22px]">
      <PatternTile className="block size-full" />
    </div>
  );
  const again = () => {
    const grade = readGrade() ?? result.grade;
    patternStore.saveRun(result.endless ? beginEndless(Date.now(), grade, result.difficulty) : begin(Date.now(), grade, result.difficulty, result.world ?? 0));
    router.replace("/games/pattern/play");
  };

  if (result.endless) {
    return (
      <main className="forest world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${tierName(result.difficulty)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("endless.count", { n: result.index })}
          counts={[
            { icon: <TargetIcon size={22} />, value: result.clean, label: t("pattern.clean") },
            { icon: <StreakIcon size={22} />, value: result.bestStreak, label: t("result.combo") },
            { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
          ]}
          onAgain={again}
          back="/games/pattern"
          more={hydrated ? <BoardNote className="mt-4">{endlessResultText(result.index, BOARD.farthest(records, result.difficulty))}</BoardNote> : null}
        />
      </main>
    );
  }

  const world = result.world ?? 0;
  return (
    <main className="forest world flex min-h-dvh flex-col">
      <ResultView
        art={art}
        level={`${worldName(world)} · ${tierName(result.difficulty)}`}
        // The last world wakes the Rule Crystal.
        title={world === WORLDS.length - 1 ? t("pattern.done") : t("pattern.worldDone")}
        stars={stars(result)}
        score={score(result)}
        counts={[
          { icon: <TargetIcon size={22} />, value: result.clean, label: t("pattern.clean") },
          { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
          { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
        ]}
        onAgain={again}
        back="/games/pattern"
        more={
          hydrated && goal ? (
            <BoardNote className="mt-4">{opened ? t("endless.opened", { tier: tierName(result.difficulty) }) : goalText(goal, tierName, placeName)}</BoardNote>
          ) : null
        }
      />
    </main>
  );
}

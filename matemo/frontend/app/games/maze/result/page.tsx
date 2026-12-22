"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { BulbIcon, MissIcon, TargetIcon } from "@/components/icons";
import { MazeTile } from "@/components/maze/MazeTile";
import { t, type MessageKey } from "@/lib/i18n";
import { MAZE_BOARD as BOARD } from "@/lib/maze/board";
import { begin, beginEndless, gatesOpened, openCount, REGIONS, score, stars, type Region } from "@/lib/maze/engine";
import { mazeStore, regionName, tierName } from "@/lib/maze/store";
import { premiumPath, takeMazeRound } from "@/lib/premium";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

const placeName = (region: Region) => t(`maze.region.${region}` as MessageKey);

export default function MazeResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = mazeStore.useLastResult();
  const records = mazeStore.useRecords();
  const region = result ? REGIONS[result.region] : null;
  const goal = useMemo(() => (result && region && !result.endless ? BOARD.next(records, region, result.difficulty) : null), [records, result, region]);
  // This run finished the difficulty's eighth region for the first time: its endless walk just opened.
  const opened = !!result && !!region && !result.endless && BOARD.justOpened(records, region, result.difficulty);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/maze");
  }, [hydrated, result, router]);

  // The lobby opens on the next goal, so "back" then start plays it; once every star is in, on the endless walk.
  useEffect(() => {
    if (!goal || !result || !region) return;
    if (opened || goal.kind === "all") mazeStore.saveChoice({ region, difficulty: result.difficulty, endless: true });
    else mazeStore.saveChoice({ region: goal.place, difficulty: goal.tier });
  }, [goal, opened, result, region]);

  if (!result) return <main className="maze world min-h-dvh" />;

  const art = (
    <div className="h-24 w-full overflow-hidden rounded-[22px]">
      <MazeTile className="block size-full" />
    </div>
  );

  if (result.endless) {
    const count = gatesOpened(result);
    return (
      <main className="maze world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${tierName(result.difficulty)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("endless.count", { n: count })}
          counts={[
            { icon: <TargetIcon size={22} />, value: result.mazes ?? 0, label: t("maze.endless.mazes") },
            { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
            { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
          ]}
          onAgain={() => {
            if (!takeMazeRound()) return router.push(premiumPath("/games/maze"));
            mazeStore.saveRun(beginEndless(Date.now(), result.difficulty, readGrade() ?? result.grade ?? null));
            router.replace("/games/maze/play");
          }}
          back="/games/maze"
          more={hydrated ? <BoardNote className="mt-4">{endlessResultText(count, BOARD.farthest(records, result.difficulty))}</BoardNote> : null}
        />
      </main>
    );
  }

  return (
    <main className="maze world flex min-h-dvh flex-col">
      <ResultView
        art={art}
        level={`${regionName(result.region)} · ${tierName(result.difficulty)}`}
        title={t("maze.done")}
        stars={stars(result)}
        score={score(result)}
        counts={[
          { icon: <TargetIcon size={22} />, value: openCount(result.opened), label: t("maze.openedCount") },
          { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
          { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
        ]}
        onAgain={() => {
          if (!takeMazeRound()) return router.push(premiumPath("/games/maze"));
          mazeStore.saveRun(begin(Date.now(), result.region, result.difficulty, readGrade() ?? result.grade ?? null));
          router.replace("/games/maze/play");
        }}
        back="/games/maze"
        more={
          hydrated && goal ? (
            <BoardNote className="mt-4">
              {opened ? t("endless.opened", { tier: tierName(result.difficulty) }) : goalText(goal, tierName, placeName)}
            </BoardNote>
          ) : null
        }
      />
    </main>
  );
}

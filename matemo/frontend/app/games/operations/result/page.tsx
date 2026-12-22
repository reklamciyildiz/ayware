"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { MissIcon, StreakIcon, TargetIcon } from "@/components/icons";
import { OperationsTile } from "@/components/operations/OperationsTile";
import { t } from "@/lib/i18n";
import { opsBoard } from "@/lib/operations/board";
import { begin, beginEndless, score, stars } from "@/lib/operations/engine";
import { levelName, modeName, opsStore } from "@/lib/operations/store";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

export default function OperationsResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = opsStore.useLastResult();
  const records = opsStore.useRecords();
  // The board of the grade the run was played at: the modes it allows.
  const board = useMemo(() => (result ? opsBoard(result.grade) : null), [result]);
  const goal = useMemo(
    () => (result && board && !result.endless && board.places.includes(result.mode) ? board.next(records, result.mode, result.level) : null),
    [records, result, board],
  );
  // This run finished the level's last mode for the first time: its endless round just opened.
  const opened = !!goal && !!board && board.justOpened(records, result!.mode, result!.level);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/operations");
  }, [hydrated, result, router]);

  // The hub opens on the next goal's level (a tile starts the game there, so the level is all there is to keep).
  useEffect(() => {
    if (!goal || !result) return;
    opsStore.saveChoice({ level: opened || goal.kind === "all" ? result.level : goal.tier });
  }, [goal, opened, result]);

  if (!result) return <main className="ops world min-h-dvh" />;

  const art = (
    <div className="h-24 w-full overflow-hidden rounded-[22px]">
      <OperationsTile className="block size-full" />
    </div>
  );
  const counts = [
    { icon: <TargetIcon size={22} />, value: result.correct, label: t("operations.correct") },
    { icon: <MissIcon size={22} />, value: result.wrong, label: t("result.misses") },
    { icon: <StreakIcon size={22} />, value: result.bestStreak, label: t("result.combo") },
  ];

  if (result.endless) {
    return (
      <main className="ops world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${levelName(result.level)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("endless.count", { n: result.correct })}
          counts={counts}
          onAgain={() => {
            opsStore.saveRun(beginEndless(Date.now(), result.level, readGrade() ?? result.grade));
            router.replace("/games/operations/play");
          }}
          back="/games/operations"
          more={
            hydrated && board ? <BoardNote className="mt-4">{endlessResultText(result.correct, board.farthest(records, result.level))}</BoardNote> : null
          }
        />
      </main>
    );
  }

  return (
    <main className="ops world flex min-h-dvh flex-col">
      <ResultView
        art={art}
        level={`${modeName(result.mode)} · ${levelName(result.level)}`}
        title={t("operations.done")}
        stars={stars(result)}
        score={score(result)}
        counts={counts}
        onAgain={() => {
          opsStore.saveRun(begin(Date.now(), result.mode, result.level, readGrade() ?? result.grade));
          router.replace("/games/operations/play");
        }}
        back="/games/operations"
        more={
          hydrated && goal ? (
            <BoardNote className="mt-4">
              {opened ? t("endless.opened", { tier: levelName(result.level) }) : goalText(goal, levelName, modeName)}
            </BoardNote>
          ) : null
        }
      />
    </main>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { tierName } from "@/components/game/RoundBoard";
import { BulbIcon, MissIcon, TargetIcon } from "@/components/icons";
import { FractionsTile } from "@/components/fractions/FractionsTile";
import { t } from "@/lib/i18n";
import { begin, beginEndless, MODES, score, stars, type Mode } from "@/lib/fractions/engine";
import { FRACTIONS_BOARD as BOARD, fractionsStore, placeName } from "@/lib/fractions/store";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

const nameOf = (place: Mode) => placeName(MODES.indexOf(place));

export default function FractionsResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = fractionsStore.useLastResult();
  const records = fractionsStore.useRecords();
  const place = result && !result.endless ? MODES[result.place ?? 0] : null;
  const goal = useMemo(() => (result && place ? BOARD.next(records, place, result.difficulty) : null), [records, result, place]);
  // This round finished the difficulty's fourth kind for the first time: its endless round just opened.
  const opened = !!result && !!place && BOARD.justOpened(records, place, result.difficulty);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/fractions");
  }, [hydrated, result, router]);

  // The lobby opens on the next goal, so "back" then start plays it; once every star is in, on the endless round.
  useEffect(() => {
    if (!goal || !result || !place) return;
    if (opened || goal.kind === "all") fractionsStore.saveChoice({ difficulty: result.difficulty, place: result.place, endless: true });
    else fractionsStore.saveChoice({ difficulty: goal.tier, place: MODES.indexOf(goal.place) });
  }, [goal, opened, result, place]);

  if (!result) return <main className="crystal world min-h-dvh" />;

  const art = (
    <div className="h-24 w-full overflow-hidden rounded-[22px]">
      <FractionsTile className="block size-full" />
    </div>
  );
  const counts = [
    { icon: <TargetIcon size={22} />, value: result.clean, label: t("fractions.clean") },
    { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
    { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
  ];
  const again = () => {
    const grade = readGrade() ?? result.grade;
    fractionsStore.saveRun(result.endless ? beginEndless(Date.now(), grade, result.difficulty) : begin(Date.now(), grade, result.difficulty, result.place ?? 0));
    router.replace("/games/fractions/play");
  };

  if (result.endless) {
    return (
      <main className="crystal world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${tierName(result.difficulty)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("endless.count", { n: result.index })}
          counts={counts}
          onAgain={again}
          back="/games/fractions"
          more={hydrated ? <BoardNote className="mt-4">{endlessResultText(result.index, BOARD.farthest(records, result.difficulty))}</BoardNote> : null}
        />
      </main>
    );
  }

  const at = result.place ?? 0;
  return (
    <main className="crystal world flex min-h-dvh flex-col">
      <ResultView
        art={art}
        level={`${placeName(at)} · ${tierName(result.difficulty)}`}
        // The last kind lights all the crystals.
        title={at === MODES.length - 1 ? t("fractions.done") : t("fractions.placeDone")}
        stars={stars(result)}
        score={score(result)}
        counts={counts}
        onAgain={again}
        back="/games/fractions"
        more={
          hydrated && goal ? (
            <BoardNote className="mt-4">{opened ? t("endless.opened", { tier: tierName(result.difficulty) }) : goalText(goal, tierName, nameOf)}</BoardNote>
          ) : null
        }
      />
    </main>
  );
}

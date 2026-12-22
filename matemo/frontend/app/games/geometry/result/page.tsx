"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { tierName } from "@/components/game/RoundBoard";
import { BulbIcon, MissIcon, TargetIcon } from "@/components/icons";
import { GeometryTile } from "@/components/geometry/GeometryTile";
import { t } from "@/lib/i18n";
import { begin, beginEndless, ROOMS, score, stars, type Room } from "@/lib/geometry/engine";
import { GEOMETRY_BOARD as BOARD, geometryStore, readWeak, roomName } from "@/lib/geometry/store";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

const placeName = (place: Room) => roomName(ROOMS.indexOf(place));

export default function GeometryResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = geometryStore.useLastResult();
  const records = geometryStore.useRecords();
  const place = result && !result.endless ? ROOMS[result.room ?? 0] : null;
  const goal = useMemo(() => (result && place ? BOARD.next(records, place, result.difficulty) : null), [records, result, place]);
  // This round finished the difficulty's fourth room for the first time: its endless round just opened.
  const opened = !!result && !!place && BOARD.justOpened(records, place, result.difficulty);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/geometry");
  }, [hydrated, result, router]);

  // The lobby opens on the next goal, so "back" then start plays it; once every star is in, on the endless round.
  useEffect(() => {
    if (!goal || !result || !place) return;
    if (opened || goal.kind === "all") geometryStore.saveChoice({ difficulty: result.difficulty, room: result.room, endless: true });
    else geometryStore.saveChoice({ difficulty: goal.tier, room: ROOMS.indexOf(goal.place) });
  }, [goal, opened, result, place]);

  if (!result) return <main className="geometry world min-h-dvh" />;

  const art = (
    <div className="h-24 w-full overflow-hidden rounded-[22px]">
      <GeometryTile className="block size-full" />
    </div>
  );
  const counts = [
    { icon: <TargetIcon size={22} />, value: result.clean, label: t("geometry.clean") },
    { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
    { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
  ];
  const again = () => {
    const grade = readGrade() ?? result.grade;
    geometryStore.saveRun(
      result.endless
        ? beginEndless(Date.now(), grade, result.difficulty, readWeak())
        : begin(Date.now(), grade, result.difficulty, result.room ?? 0, readWeak()),
    );
    router.replace("/games/geometry/play");
  };

  if (result.endless) {
    return (
      <main className="geometry world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${tierName(result.difficulty)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("endless.count", { n: result.index })}
          counts={counts}
          onAgain={again}
          back="/games/geometry"
          more={hydrated ? <BoardNote className="mt-4">{endlessResultText(result.index, BOARD.farthest(records, result.difficulty))}</BoardNote> : null}
        />
      </main>
    );
  }

  const room = result.room ?? 0;
  return (
    <main className="geometry world flex min-h-dvh flex-col">
      <ResultView
        art={art}
        level={`${roomName(room)} · ${tierName(result.difficulty)}`}
        // The last room lights the castle again.
        title={room === ROOMS.length - 1 ? t("geometry.done") : t("geometry.roomDone")}
        stars={stars(result)}
        score={score(result)}
        counts={counts}
        onAgain={again}
        back="/games/geometry"
        more={
          hydrated && goal ? (
            <BoardNote className="mt-4">{opened ? t("endless.opened", { tier: tierName(result.difficulty) }) : goalText(goal, tierName, placeName)}</BoardNote>
          ) : null
        }
      />
    </main>
  );
}

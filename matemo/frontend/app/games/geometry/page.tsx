"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, LobbyNote, RoundRow } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { endlessResume, tierName } from "@/components/game/RoundBoard";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { Dialog, Sheet } from "@/components/Sheet";
import { RoomPicture } from "@/components/geometry/RoomPicture";
import { ShapeIcon } from "@/components/geometry/ShapeArt";
import { GeometryTile } from "@/components/geometry/GeometryTile";
import { t, type MessageKey } from "@/lib/i18n";
import { useTierLock } from "@/lib/premium";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";
import { available, begin, beginEndless, DIFFICULTIES, ROOMS, TASKS_PER_ROOM, type Difficulty } from "@/lib/geometry/engine";
import { GEOMETRY_BOARD as BOARD, geometryStore, readWeak, roomName, SHAPE_TINT, shapeName } from "@/lib/geometry/store";

/**
 * The castle's entrance, as the Kotlin app's: the picture, the difficulty and under it the castle's four rooms, a round
 * each, with what each asks and its stars (Selim, 7 December 2026: a round of one room, as Zaman Kulesi's worlds); the
 * endless round once the four are finished. The grade comes from the profile, as in the other games.
 */
export default function GeometryLobbyPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const locked = useTierLock("geometry");
  const grade = useGrade();
  const choice = geometryStore.useChoice();
  const records = geometryStore.useRecords();
  const unfinished = geometryStore.useRun();
  const [gradeOpen, setGradeOpen] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [collection, setCollection] = useState(false);
  const tier = choice.difficulty;
  // A room not reached yet (`BOARD.reached`) can't be the one started: the last one open instead.
  const room = hydrated && !BOARD.reached(records, ROOMS[choice.room ?? 0]) ? ROOMS.indexOf(BOARD.lastReached(records)) : (choice.room ?? 0);
  const endless = hydrated && choice.endless === true && BOARD.endlessOpen(records, tier);
  const pickTier = (difficulty: Difficulty) => geometryStore.saveChoice({ ...choice, difficulty });
  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;

  const start = () => {
    const g = readGrade();
    if (g === null) {
      setGradeOpen(true);
      return;
    }
    geometryStore.saveRun(endless ? beginEndless(Date.now(), g, tier, readWeak()) : begin(Date.now(), g, tier, room, readWeak()));
    router.push("/games/geometry/play");
  };
  const unfinishedLabel = unfinished && {
    chapter: roomName(unfinished.room ?? 0),
    level: tierName(unfinished.difficulty),
    stage: unfinished.index,
    total: TASKS_PER_ROOM,
  };

  return (
    <main className="geometry world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar title={t("geometry.name")} back="/" right={<GradeChip grade={hydrated ? grade : null} onClick={() => setGradeOpen(true)} />} />

        <div className="h-36 w-full overflow-hidden rounded-[23px]">
          <GeometryTile wide className="block size-full" />
        </div>

        <p className="mt-3 text-center font-bold text-ink-soft">{t("geometry.goal")}</p>
        {hydrated && grade !== null && <p className="mt-1 text-center text-sm text-ink-soft">{t(`geometry.gradeNote.${Math.min(8, Math.max(1, grade))}` as MessageKey)}</p>}

        <div className="mt-4">
          <Segmented
            label={t("tier.label")}
            icon={rankIcon}
            options={DIFFICULTIES}
            locked={locked}
            value={tier}
            onChange={pickTier}
            name={(d) => t(`tier.${d}` as MessageKey)}
          />
        </div>
        <LobbyNote allDone={allDone} nextTier={nextTier === undefined ? null : { done: tierName(tier), next: tierName(nextTier) }} />

        {/* One page per difficulty: the four rooms and the endless round. */}
        <TierPager tiers={DIFFICULTIES} tier={tier} onChange={pickTier} locked={locked} className="mt-4">
          {(page) => (
            <ul role="radiogroup" aria-label={tierName(page)} className="flex flex-col gap-2">
              {ROOMS.map((r, i) => (
                <li key={r}>
                  <RoundRow
                    art={<RoomPicture room={r} className="block size-full" />}
                    name={roomName(i)}
                    detail={t(`geometry.room.${r}.does` as MessageKey)}
                    stars={hydrated ? BOARD.best(records, r, page) : 0}
                    lockedText={hydrated && !BOARD.reached(records, r) ? t("board.lockedPlace", { place: roomName(i - 1) }) : undefined}
                    chosen={!endless && page === tier && room === i}
                    onPick={() => geometryStore.saveChoice({ difficulty: page, room: i })}
                  />
                </li>
              ))}
              <li>
                <EndlessRow
                  open={hydrated && BOARD.endlessOpen(records, page)}
                  finished={hydrated ? BOARD.finished(records, page) : 0}
                  of={BOARD.places.length}
                  record={hydrated ? BOARD.farthest(records, page) : 0}
                  chosen={endless && page === tier}
                  onPick={() => geometryStore.saveChoice({ difficulty: page, room, endless: true })}
                  hydrated={hydrated}
                />
              </li>
            </ul>
          )}
        </TierPager>

        <button
          type="button"
          onClick={() => setCollection(true)}
          className="press mt-4 flex min-h-12 w-full items-center justify-center rounded-2xl border border-line bg-card font-extrabold"
        >
          {t("geometry.collection.open")}
        </button>

        <StartDock
          locked={locked(tier)}
          resume={
            hydrated && unfinished
              ? unfinished.endless
                ? endlessResume(unfinished.difficulty, unfinished.index)
                : unfinishedLabel && t("hunt.unfinished", unfinishedLabel)
              : null
          }
          startLabel={t("geometry.start")}
          onStart={start}
          onContinue={() => router.push("/games/geometry/play")}
          onNew={() => setConfirmReplace(true)}
        />
      </div>

      {collection && <Collection difficulty={tier} grade={grade ?? 1} onClose={() => setCollection(false)} />}
      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} grade={grade} />
      <Dialog
        open={confirmReplace}
        onClose={() => setConfirmReplace(false)}
        title={t("play.replace.title")}
        actions={
          <>
            <Button
              onClick={() => {
                setConfirmReplace(false);
                start();
              }}
            >
              {t("play.replace.confirm")}
            </Button>
            <Button kind="quiet" onClick={() => setConfirmReplace(false)}>
              {t("common.cancel")}
            </Button>
          </>
        }
      >
        {unfinished && (unfinished.endless ? t("endless.replace", { n: unfinished.index }) : unfinishedLabel && t("hunt.replace", unfinishedLabel))}
      </Dialog>
    </main>
  );
}

/** Kotlin's Şekil Koleksiyonu: the shapes this grade and difficulty meet in the castle, each with what makes it itself. */
function Collection({ difficulty, grade, onClose }: { difficulty: Difficulty; grade: number; onClose: () => void }) {
  const shapes = available(difficulty, grade);
  return (
    <Sheet open onClose={onClose} title={t("geometry.collection.title")}>
      <p className="text-sm font-bold text-ink-soft">
        {t("geometry.collection.for", { tier: t(`tier.${difficulty}` as MessageKey), grade, n: shapes.length })}
      </p>
      <ul className="mt-3 flex max-h-[60dvh] flex-col gap-2.5 overflow-y-auto overscroll-contain pb-1">
        {shapes.map((shape) => (
          <li key={shape} className="flex items-center gap-3">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-tone">
              <svg viewBox="0 0 100 100" className="size-11" aria-hidden>
                <ShapeIcon shape={shape} color={SHAPE_TINT[shape]} />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block font-extrabold">{shapeName(shape)}</span>
              <span className="block text-sm text-ink-soft">{t(`geometry.fact.${shape}` as MessageKey)}</span>
            </span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, LobbyNote, RoundRow } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { endlessResume, tierName } from "@/components/game/RoundBoard";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { Dialog } from "@/components/Sheet";
import { TimeTile } from "@/components/time/TimeTile";
import { WorldPicture } from "@/components/time/WorldPicture";
import { t, type MessageKey } from "@/lib/i18n";
import { useTierLock } from "@/lib/premium";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";
import { begin, beginEndless, DIFFICULTIES, STOPS_PER_WORLD, WORLDS, type Difficulty } from "@/lib/time/engine";
import { TIME_BOARD as BOARD, timeStore, worldName } from "@/lib/time/store";

/**
 * The tower's entrance, as the Kotlin app's: the picture, the difficulty and under it the tower's five worlds, a round
 * each, with what each asks and its stars (Selim, 7 December 2026: the 25 tasks of one round were too many, as Sayı
 * Avı's); the endless round once the five are finished. The grade comes from the profile, as in the other games.
 */
export default function TimeLobbyPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const locked = useTierLock("time");
  const grade = useGrade();
  const choice = timeStore.useChoice();
  const records = timeStore.useRecords();
  const unfinished = timeStore.useRun();
  const [gradeOpen, setGradeOpen] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const tier = choice.difficulty;
  // A world not reached yet (`BOARD.reached`) can't be the one started: the last one open instead.
  const world = hydrated && !BOARD.reached(records, WORLDS[choice.world ?? 0]) ? WORLDS.indexOf(BOARD.lastReached(records)) : (choice.world ?? 0);
  const endless = hydrated && choice.endless === true && BOARD.endlessOpen(records, tier);
  const pickTier = (difficulty: Difficulty) => timeStore.saveChoice({ ...choice, difficulty });
  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;

  const start = () => {
    const g = readGrade();
    if (g === null) {
      setGradeOpen(true);
      return;
    }
    timeStore.saveRun(endless ? beginEndless(Date.now(), g, tier) : begin(Date.now(), g, tier, world));
    router.push("/games/time/play");
  };
  const unfinishedLabel = unfinished && {
    chapter: worldName(unfinished.world ?? 0),
    level: tierName(unfinished.difficulty),
    stage: unfinished.index,
    total: STOPS_PER_WORLD,
  };

  return (
    <main className="time world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar title={t("time.name")} back="/" right={<GradeChip grade={hydrated ? grade : null} onClick={() => setGradeOpen(true)} />} />

        <div className="h-36 w-full overflow-hidden rounded-[23px]">
          <TimeTile wide className="block size-full" />
        </div>

        <p className="mt-3 text-center font-bold text-ink-soft">{t("time.goal")}</p>
        {hydrated && grade !== null && <p className="mt-1 text-center text-sm text-ink-soft">{t("time.gradeNote", { grade })}</p>}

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

        {/* One page per difficulty: the five worlds and the endless round. */}
        <TierPager tiers={DIFFICULTIES} tier={tier} onChange={pickTier} locked={locked} className="mt-4">
          {(page) => (
            <ul role="radiogroup" aria-label={tierName(page)} className="flex flex-col gap-2">
              {WORLDS.map((w, i) => (
                <li key={w}>
                  <RoundRow
                    art={<WorldPicture world={w} className="block size-full" />}
                    name={worldName(i)}
                    detail={t(`time.world.${w}.does` as MessageKey)}
                    stars={hydrated ? BOARD.best(records, w, page) : 0}
                    lockedText={hydrated && !BOARD.reached(records, w) ? t("board.lockedPlace", { place: worldName(i - 1) }) : undefined}
                    chosen={!endless && page === tier && world === i}
                    onPick={() => timeStore.saveChoice({ difficulty: page, world: i })}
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
                  onPick={() => timeStore.saveChoice({ difficulty: page, world, endless: true })}
                  hydrated={hydrated}
                />
              </li>
            </ul>
          )}
        </TierPager>

        <StartDock
          locked={locked(tier)}
          resume={
            hydrated && unfinished
              ? unfinished.endless
                ? endlessResume(unfinished.difficulty, unfinished.index)
                : unfinishedLabel && t("hunt.unfinished", unfinishedLabel)
              : null
          }
          startLabel={t("time.start")}
          onStart={start}
          onContinue={() => router.push("/games/time/play")}
          onNew={() => setConfirmReplace(true)}
        />
      </div>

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

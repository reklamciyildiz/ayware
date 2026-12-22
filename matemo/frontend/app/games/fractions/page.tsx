"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, LobbyNote, RoundRow } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { endlessResume, tierName } from "@/components/game/RoundBoard";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { ModeArt } from "@/components/fractions/Crystal";
import { FractionsTile } from "@/components/fractions/FractionsTile";
import { Dialog } from "@/components/Sheet";
import { t, type MessageKey } from "@/lib/i18n";
import { useTierLock } from "@/lib/premium";
import { begin, beginEndless, DIFFICULTIES, MODES, TASKS_PER_MODE, type Difficulty } from "@/lib/fractions/engine";
import { FRACTIONS_BOARD as BOARD, fractionsStore, placeName } from "@/lib/fractions/store";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * The crystal cave's entrance, as the Kotlin app's lobby: the picture, one line, the difficulty and under it the four
 * kinds of task, a round each, with what each asks and its stars (Selim, 8 December 2026: as Geometri Kalesi's rooms);
 * they open in order, and the endless round once the four are finished.
 */
export default function FractionsLobbyPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const locked = useTierLock("fractions");
  const grade = useGrade();
  const choice = fractionsStore.useChoice();
  const records = fractionsStore.useRecords();
  const unfinished = fractionsStore.useRun();
  const [gradeOpen, setGradeOpen] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const tier = choice.difficulty;
  // A kind not reached yet (`BOARD.reached`) can't be the one started: the last one open instead.
  const place = hydrated && !BOARD.reached(records, MODES[choice.place ?? 0]) ? MODES.indexOf(BOARD.lastReached(records)) : (choice.place ?? 0);
  const endless = hydrated && choice.endless === true && BOARD.endlessOpen(records, tier);
  const pickTier = (difficulty: Difficulty) => fractionsStore.saveChoice({ ...choice, difficulty });
  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;

  const start = () => {
    const g = readGrade();
    if (g === null) {
      setGradeOpen(true);
      return;
    }
    fractionsStore.saveRun(endless ? beginEndless(Date.now(), g, tier) : begin(Date.now(), g, tier, place));
    router.push("/games/fractions/play");
  };
  const unfinishedLabel = unfinished && {
    chapter: placeName(unfinished.place ?? 0),
    level: tierName(unfinished.difficulty),
    stage: unfinished.index,
    total: TASKS_PER_MODE,
  };

  return (
    <main className="crystal world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar title={t("fractions.name")} back="/" right={<GradeChip grade={hydrated ? grade : null} onClick={() => setGradeOpen(true)} />} />

        <div className="h-36 w-full overflow-hidden rounded-[23px]">
          <FractionsTile wide className="block size-full" />
        </div>
        <p className="mt-3 text-center font-bold text-ink-soft">{t("fractions.tagline")}</p>
        {hydrated && grade !== null && (
          <p className="mt-1 text-center text-sm text-ink-soft">{grade === 1 ? t("fractions.gradeNote1") : t("fractions.gradeNote", { grade })}</p>
        )}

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

        {/* One page per difficulty: the four kinds and the endless round. */}
        <TierPager tiers={DIFFICULTIES} tier={tier} onChange={pickTier} locked={locked} className="mt-4">
          {(page) => (
            <ul role="radiogroup" aria-label={tierName(page)} className="flex flex-col gap-2">
              {MODES.map((mode, i) => (
                <li key={mode}>
                  <RoundRow
                    art={
                      <span className="flex size-full items-center justify-center bg-[#0d2550] p-1.5">
                        <ModeArt mode={mode} className="w-full" />
                      </span>
                    }
                    name={placeName(i)}
                    detail={t(`fractions.does.${mode}` as MessageKey)}
                    stars={hydrated ? BOARD.best(records, mode, page) : 0}
                    lockedText={hydrated && !BOARD.reached(records, mode) ? t("board.lockedPlace", { place: placeName(i - 1) }) : undefined}
                    chosen={!endless && page === tier && place === i}
                    onPick={() => fractionsStore.saveChoice({ difficulty: page, place: i })}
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
                  onPick={() => fractionsStore.saveChoice({ difficulty: page, place, endless: true })}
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
          startLabel={t("fractions.start")}
          onStart={start}
          onContinue={() => router.push("/games/fractions/play")}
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

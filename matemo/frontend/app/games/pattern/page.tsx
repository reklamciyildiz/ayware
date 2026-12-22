"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, LobbyNote, RoundRow } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { endlessResume, tierName } from "@/components/game/RoundBoard";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { PatternTile } from "@/components/pattern/PatternTile";
import { WorldPicture } from "@/components/pattern/WorldPicture";
import { Dialog } from "@/components/Sheet";
import { t, type MessageKey } from "@/lib/i18n";
import { useTierLock } from "@/lib/premium";
import { begin, beginEndless, DIFFICULTIES, TASKS_PER_WORLD, WORLDS, type Difficulty } from "@/lib/pattern/engine";
import { PATTERN_BOARD as BOARD, patternStore, worldName } from "@/lib/pattern/store";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * The forest's entrance, as the Kotlin app's lobby: the forest picture, the difficulty and under it the forest's five
 * worlds, a round each, with what each asks and its stars (Selim, 7 December 2026: thirty tasks in one round were too
 * many, as Zaman Kulesi's); the endless round once the five are finished. Without the Kotlin app's paragraphs.
 */
export default function PatternLobbyPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const locked = useTierLock("pattern");
  const grade = useGrade();
  const choice = patternStore.useChoice();
  const records = patternStore.useRecords();
  const unfinished = patternStore.useRun();
  const [gradeOpen, setGradeOpen] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const tier = choice.difficulty;
  // A world not reached yet (`BOARD.reached`) can't be the one started: the last one open instead.
  const world = hydrated && !BOARD.reached(records, WORLDS[choice.world ?? 0]) ? WORLDS.indexOf(BOARD.lastReached(records)) : (choice.world ?? 0);
  const endless = hydrated && choice.endless === true && BOARD.endlessOpen(records, tier);
  const pickTier = (difficulty: Difficulty) => patternStore.saveChoice({ ...choice, difficulty });
  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;

  const start = () => {
    const g = readGrade();
    if (g === null) {
      setGradeOpen(true);
      return;
    }
    patternStore.saveRun(endless ? beginEndless(Date.now(), g, tier) : begin(Date.now(), g, tier, world));
    router.push("/games/pattern/play");
  };
  const unfinishedLabel = unfinished && {
    chapter: worldName(unfinished.world ?? 0),
    level: tierName(unfinished.difficulty),
    stage: unfinished.index,
    total: TASKS_PER_WORLD,
  };

  return (
    <main className="forest world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar
          title={t("pattern.name")}
          back="/"
          right={<GradeChip grade={hydrated ? grade : null} onClick={() => setGradeOpen(true)} />}
        />

        <div className="relative h-44 w-full overflow-hidden rounded-[23px]">
          <PatternTile className="block size-full" />
          <span className="absolute bottom-2.5 left-2.5 rounded-xl border border-[#69e5c6]/50 bg-[#0c254d]/80 px-3 py-2 text-sm font-bold">
            {t("pattern.tagline")}
          </span>
        </div>
        {hydrated && grade !== null && <p className="mt-2 text-center text-sm text-ink-soft">{t("pattern.gradeNote", { grade })}</p>}

        <div className="mt-5">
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
                    detail={t(`pattern.world.${w}.does` as MessageKey)}
                    stars={hydrated ? BOARD.best(records, w, page) : 0}
                    lockedText={hydrated && !BOARD.reached(records, w) ? t("board.lockedPlace", { place: worldName(i - 1) }) : undefined}
                    chosen={!endless && page === tier && world === i}
                    onPick={() => patternStore.saveChoice({ difficulty: page, world: i })}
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
                  onPick={() => patternStore.saveChoice({ difficulty: page, world, endless: true })}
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
          startLabel={t("pattern.start")}
          onStart={start}
          onContinue={() => router.push("/games/pattern/play")}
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

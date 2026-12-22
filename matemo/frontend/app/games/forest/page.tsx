"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { ForestTile } from "@/components/forest/ForestTile";
import { StagePicture } from "@/components/forest/StagePicture";
import { EndlessRow, LobbyNote, RoundRow } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { endlessResume, tierName } from "@/components/game/RoundBoard";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { Dialog } from "@/components/Sheet";
import { isEndlessLevel } from "@/lib/board";
import { begin, beginEndless, DIFFICULTIES, gameGrade, STAGE_STEPS, STAGES, type Difficulty } from "@/lib/forest/engine";
import { FOREST_BOARD as BOARD, forestStore, stageName } from "@/lib/forest/store";
import { t, type MessageKey } from "@/lib/i18n";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * Orman Keşfi's entrance (Kotlin's forest intro): the picture, what the forest asks, the difficulty and under it the
 * four stages, a round each, opening in order as the road through the forest does (Selim, 7 December 2026: "ormanın
 * turunu da 4 bölüme böl"); the endless round once the four are finished. The forest is the child's grade's
 * (lib/forest/content.ts): each stage says what it asks in that grade, and the grade can be changed here.
 */
export default function ForestLobbyPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const choice = forestStore.useChoice();
  const records = forestStore.useRecords();
  const unfinished = forestStore.useRun();
  const [confirmReplace, setConfirmReplace] = useState(false);
  const grade = useGrade();
  const [gradeOpen, setGradeOpen] = useState(false);
  const g = gameGrade(hydrated ? grade : null);
  const tier = choice.difficulty;
  // A stage not reached yet (`BOARD.reached`) can't be the one started: the last one open instead.
  const part = hydrated && !BOARD.reached(records, STAGES[choice.part ?? 0]) ? STAGES.indexOf(BOARD.lastReached(records)) : (choice.part ?? 0);
  const endless = hydrated && choice.endless === true && BOARD.endlessOpen(records, tier);
  const pickTier = (difficulty: Difficulty) => forestStore.saveChoice({ ...choice, difficulty });
  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;
  // The rounds' history; an endless run's score is a count of right answers, not a share, so it stays out.
  const rounds = Object.entries(records).filter(([level]) => !isEndlessLevel(level)).map(([, r]) => r);
  const runs = hydrated ? rounds.reduce((n, r) => n + (r?.runs ?? 0), 0) : 0;
  const bestScore = hydrated ? Math.max(0, ...rounds.map((r) => r?.bestScore ?? 0)) : 0;

  const start = () => {
    const profileGrade = readGrade();
    if (profileGrade === null) {
      setGradeOpen(true);
      return;
    }
    forestStore.saveRun(endless ? beginEndless(Date.now(), tier, profileGrade) : begin(Date.now(), tier, part, profileGrade));
    router.push("/games/forest/play");
  };
  const unfinishedLabel = unfinished && {
    chapter: stageName(unfinished.part ?? 0),
    level: tierName(unfinished.difficulty),
    stage: unfinished.round + unfinished.span,
    total: STAGE_STEPS[unfinished.part ?? 0],
  };

  return (
    <main className="woods world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar title={t("forest.name")} back="/" right={<GradeChip grade={hydrated ? grade : null} onClick={() => setGradeOpen(true)} />} />

        <div className="h-36 w-full overflow-hidden rounded-[23px]">
          <ForestTile wide className="block size-full" />
        </div>

        <section className="mt-3 flex flex-col gap-4 rounded-[22px] border border-line bg-card p-4">
          <div>
            <h2 className="text-lg leading-tight font-black">{t("forest.goal")}</h2>
            <p className="text-sm text-ink-soft">{t("forest.lead")}</p>
            <p className="mt-1.5 text-sm font-bold text-[#80f0aa]">{t(`forest.gradeNote.${g}` as MessageKey)}</p>
          </div>
          {runs > 0 && <p className="text-sm font-bold text-gold">{t("forest.history", { n: runs, p: bestScore })}</p>}
        </section>

        <div className="mt-4">
          <Segmented
            label={t("tier.label")}
            icon={rankIcon}
            options={DIFFICULTIES}
            value={tier}
            onChange={pickTier}
            name={(d) => t(`tier.${d}` as MessageKey)}
          />
        </div>
        <LobbyNote allDone={allDone} nextTier={nextTier === undefined ? null : { done: tierName(tier), next: tierName(nextTier) }} />

        {/* One page per difficulty: the four stages and the endless round. */}
        <TierPager tiers={DIFFICULTIES} tier={tier} onChange={pickTier} className="mt-4">
          {(page) => (
            <ul role="radiogroup" aria-label={tierName(page)} className="flex flex-col gap-2">
              {STAGES.map((stage, i) => (
                <li key={stage}>
                  <RoundRow
                    art={<StagePicture stage={stage} className="block size-full" />}
                    name={stageName(i)}
                    detail={t(`forest.topic.${g}.${stage}` as MessageKey)}
                    stars={hydrated ? BOARD.best(records, stage, page) : 0}
                    lockedText={hydrated && !BOARD.reached(records, stage) ? t("board.lockedPlace", { place: stageName(i - 1) }) : undefined}
                    chosen={!endless && page === tier && part === i}
                    onPick={() => forestStore.saveChoice({ difficulty: page, part: i })}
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
                  onPick={() => forestStore.saveChoice({ difficulty: page, part, endless: true })}
                  hydrated={hydrated}
                />
              </li>
            </ul>
          )}
        </TierPager>

        <StartDock
          resume={
            hydrated && unfinished
              ? unfinished.endless
                ? endlessResume(unfinished.difficulty, unfinished.right ?? 0)
                : unfinishedLabel && t("hunt.unfinished", unfinishedLabel)
              : null
          }
          startLabel={t("forest.start")}
          onStart={start}
          onContinue={() => router.push("/games/forest/play")}
          onNew={() => setConfirmReplace(true)}
        />
      </div>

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
        {unfinished && (unfinished.endless ? t("endless.replace", { n: unfinished.right ?? 0 }) : unfinishedLabel && t("hunt.replace", unfinishedLabel))}
      </Dialog>
      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} grade={grade} />
    </main>
  );
}

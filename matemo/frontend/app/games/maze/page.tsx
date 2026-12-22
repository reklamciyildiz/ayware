"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, LobbyNote, TierCount } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { StarRow } from "@/components/icons";
import { MazeTile } from "@/components/maze/MazeTile";
import { Dialog } from "@/components/Sheet";
import { t, type MessageKey } from "@/lib/i18n";
import { MAZE_BOARD as BOARD } from "@/lib/maze/board";
import { begin, beginEndless, DIFFICULTIES, gameGrade, gateCount, gatesOpened, openCount, REGIONS } from "@/lib/maze/engine";
import { mazeStore, regionName, tierName } from "@/lib/maze/store";
import { FREE_MAZE_ROUNDS, premiumPath, takeMazeRound, useMazeRoundsLeft, usePremium } from "@/lib/premium";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * The maze's entrance, as the Kotlin app's lobby: the picture, the difficulty, the eight regions with their gates and
 * best stars, start. The gates are the grade's word problems (lib/maze/content.ts): each region says its kind for the
 * child's grade, and the grade can be changed here.
 */
export default function MazeLobbyPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const choice = mazeStore.useChoice();
  const records = mazeStore.useRecords();
  const unfinished = mazeStore.useRun();
  const premium = usePremium();
  // Without Premium, five new rounds a day (Kotlin's DailyGameLimitService); a round already open goes on.
  const roundsLeft = useMazeRoundsLeft();
  const limited = hydrated && !premium;
  const [confirmReplace, setConfirmReplace] = useState(false);
  const grade = useGrade();
  const [gradeOpen, setGradeOpen] = useState(false);
  const g = gameGrade(hydrated ? grade : null);
  const tier = choice.difficulty;
  const inTier = hydrated ? BOARD.tierStars(records, tier) : 0;
  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  // The difficulty's endless walk is picked like a region, once its eight regions are finished.
  const open = hydrated && BOARD.endlessOpen(records, tier);
  const endless = open && choice.endless === true;
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;

  const start = () => {
    const profileGrade = readGrade();
    if (profileGrade === null) {
      setGradeOpen(true);
      return;
    }
    if (!takeMazeRound()) {
      router.push(premiumPath("/games/maze"));
      return;
    }
    mazeStore.saveRun(
      endless ? beginEndless(Date.now(), tier, profileGrade) : begin(Date.now(), REGIONS.indexOf(choice.region), tier, profileGrade),
    );
    router.push("/games/maze/play");
  };
  const unfinishedLabel = unfinished && {
    level: regionName(unfinished.region),
    stage: openCount(unfinished.opened),
    total: gateCount(unfinished.region),
  };
  const resumeText =
    unfinished && unfinishedLabel
      ? unfinished.endless
        ? `${tierName(unfinished.difficulty)} ${t("endless.name").toLocaleLowerCase("tr")} · ${t("endless.count", { n: gatesOpened(unfinished) })}`
        : t("play.unfinished", unfinishedLabel)
      : null;

  return (
    <main className="maze world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar
          title={t("maze.name")}
          back="/"
          right={<GradeChip grade={hydrated ? grade : null} onClick={() => setGradeOpen(true)} />}
        />

        <div className="h-36 w-full overflow-hidden rounded-[23px]">
          <MazeTile wide className="block size-full" />
        </div>
        <p className="mt-2 text-center text-sm font-bold text-ink-soft">{t("maze.goal")}</p>
        <p className="mt-1 text-center text-sm text-ink-soft">{t(`maze.gradeNote.${g}` as MessageKey)}</p>

        <div className="mt-3">
          <Segmented
            label={t("tier.label")}
            icon={rankIcon}
            options={DIFFICULTIES}
            value={choice.difficulty}
            onChange={(difficulty) => mazeStore.saveChoice({ ...choice, difficulty })}
            name={tierName}
            aside={<TierCount tier={tierName(tier)} n={inTier} of={BOARD.perTier} hydrated={hydrated} />}
          />
        </div>
        <LobbyNote allDone={allDone} nextTier={nextTier === undefined ? null : { done: tierName(tier), next: tierName(nextTier) }} />

        {limited && (
          <p className="mt-2 text-sm font-bold text-[#fcd34d]">
            {roundsLeft > 0 ? t("premium.mazeLeft", { n: roundsLeft }) : t("premium.mazeDone", { n: FREE_MAZE_ROUNDS })}
          </p>
        )}

        <TierPager tiers={DIFFICULTIES} tier={tier} onChange={(next) => mazeStore.saveChoice({ ...choice, difficulty: next })} className="mt-4">
          {(page) => (
            <ul role="radiogroup" aria-label={t("maze.name")} className="grid grid-cols-2 gap-2">
              {REGIONS.map((region, i) => {
                const chosen = !endless && region === choice.region;
                const best = hydrated ? BOARD.best(records, region, page) : 0;
                return (
                  <li key={region}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={chosen}
                      onClick={() => mazeStore.saveChoice({ ...choice, region, endless: false })}
                      className={`press flex h-full w-full flex-col items-start gap-1 rounded-[17px] border p-3 text-left ${
                        chosen ? "border-gold bg-chosen" : "border-line bg-card"
                      }`}
                    >
                      <span className="flex size-7 items-center justify-center rounded-full bg-[#ffd479] text-sm font-black text-[#071b37]">{i + 1}</span>
                      <span className="font-black leading-tight">{t(`maze.region.${region}` as MessageKey)}</span>
                      <span className="text-sm text-ink-soft">
                        {t("maze.gates", { n: gateCount(i) })} · {t(`maze.topic.${g}.${region}` as MessageKey)}
                      </span>
                      <span className="mt-auto pt-1">
                        <StarRow earned={best} size={16} />
                      </span>
                    </button>
                  </li>
                );
              })}
              {/* After the board: the walk with no last maze. Shown locked before, so the goal says what it opens. */}
              <li className="col-span-2">
                <EndlessRow
                  open={hydrated && BOARD.endlessOpen(records, page)}
                  finished={hydrated ? BOARD.finished(records, page) : 0}
                  of={BOARD.places.length}
                  record={hydrated ? BOARD.farthest(records, page) : 0}
                  chosen={endless && page === tier}
                  onPick={() => mazeStore.saveChoice({ ...choice, endless: true })}
                  hydrated={hydrated}
                />
              </li>
            </ul>
          )}
        </TierPager>

        <StartDock
          locked={limited && roundsLeft === 0}
          resume={hydrated ? resumeText : null}
          startLabel={t("maze.start")}
          onStart={start}
          onContinue={() => router.push("/games/maze/play")}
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
        {unfinished &&
          unfinishedLabel &&
          (unfinished.endless ? t("endless.replace", { n: gatesOpened(unfinished) }) : t("play.replace.body", unfinishedLabel))}
      </Dialog>
      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} grade={grade} />
    </main>
  );
}

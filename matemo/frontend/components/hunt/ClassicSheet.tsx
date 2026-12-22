"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, RoundRow } from "@/components/game/Board";
import { HuntTile } from "@/components/hunt/HuntTile";
import { ClassicStagePicture } from "@/components/hunt/StagePicture";
import { Dialog, Sheet } from "@/components/Sheet";
import * as beach from "@/lib/hunt/beach";
import { CLASSIC_BOARDS } from "@/lib/hunt/classic-board";
import { beachStore, classicPlaces, classicStageName, templeStore, type ClassicRegion } from "@/lib/hunt/classic-store";
import * as temple from "@/lib/hunt/temple";
import { t, type MessageKey } from "@/lib/i18n";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

export type { ClassicRegion };

export const classicPicture = (region: ClassicRegion) =>
  region === "beach" ? (
    <HuntTile className="block size-full" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/hunt/temple-hero.svg" alt="" className="block size-full object-cover" />
  );

const tierName = (d: number) => t(`tier.${d}` as MessageKey);

/**
 * What a classic region asks at the profile's grade (`classic.beach.topic.5`); with no grade yet, what it is about at
 * all (`….topic.0`). Orman Keşfi's too, for the lobby's row.
 */
export const classicTopic = (region: ClassicRegion | "forest", grade: number | null) =>
  t(`classic.${region}.topic.${grade === null ? 0 : Math.min(8, Math.max(1, grade))}` as MessageKey);

/** Where a classic region's unfinished run stands ("Hazine Rotası · Temel · 2/4"); null when there is none. */
export function useClassicResume(region: ClassicRegion): string | null {
  const hydrated = useHydrated();
  const beachRun = beachStore.useRun();
  const templeRun = templeStore.useRun();
  const run = region === "beach" ? beachRun : templeRun;
  if (!hydrated || !run) return null;
  if (run.endless) {
    const n = region === "beach" ? beach.rightMoves(run as beach.BeachRun) : temple.rightMoves(run as temple.TempleRun);
    return `${tierName(run.difficulty)} ${t("endless.name").toLocaleLowerCase("tr")} · ${t("endless.count", { n })}`;
  }
  const part = run.part ?? 0;
  const name = classicStageName(region, part);
  // A round is one stage: the route's steps and the seal's questions are counted, a one-answer stage (every room) not.
  const steps = region === "beach" ? beach.STAGE_STEPS[part] : 1;
  if (steps === 1) return `${name} · ${tierName(run.difficulty)}`;
  const b = run as beach.BeachRun;
  return t("hunt.unfinished", { chapter: name, level: tierName(run.difficulty), stage: b.step, total: steps });
}

/**
 * Kumsal Koyu or Antik Tapınak, opened from Sayı Avı's lobby at the lobby's difficulty (Kotlin's classic atlas, which
 * the lobby now lists under each difficulty): the region's stages (rooms), a round each, opening in order as its story
 * does (Selim, 7 December 2026: a round is one stage, as in Orman Keşfi); the endless round once all are finished;
 * start or continue. Since v2 a region is the profile's grade's: each stage says what it asks at that grade, and with
 * no grade yet starting asks for one first (`onNeedGrade`).
 */
export function ClassicSheet({
  region,
  tier,
  onClose,
  onNeedGrade,
}: {
  region: ClassicRegion | null;
  tier: beach.Difficulty;
  onClose: () => void;
  onNeedGrade: () => void;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const profileGrade = useGrade();
  const grade = hydrated ? profileGrade : null;
  const choice = beachStore.useChoice();
  const beachRecords = beachStore.useRecords();
  const templeRecords = templeStore.useRecords();
  const beachRun = beachStore.useRun();
  const templeRun = templeStore.useRun();
  const [confirm, setConfirm] = useState(false);
  const beachWhere = useClassicResume("beach");
  const templeWhere = useClassicResume("temple");

  const unfinished = region === "beach" ? beachRun : region === "temple" ? templeRun : null;
  const where = region === "beach" ? beachWhere : templeWhere;
  const boardOf = (r: ClassicRegion) => ({ board: CLASSIC_BOARDS[r], records: r === "beach" ? beachRecords : templeRecords });
  const endlessOpen = (r: ClassicRegion) => {
    const { board, records } = boardOf(r);
    return hydrated && board.endlessOpen(records, tier);
  };
  // The region's endless round is picked like a stage, once open.
  const endless = (r: ClassicRegion) => choice.endless === r && endlessOpen(r);
  // The stage picked; one not reached yet (`reached`) can't be the one started: the last one open instead.
  const partOf = (r: ClassicRegion) => {
    const { board, records } = boardOf(r);
    const places = classicPlaces(r);
    const picked = (r === "beach" ? choice.beachPart : choice.templePart) ?? 0;
    return hydrated && !board.reached(records, places[picked]) ? places.indexOf(board.lastReached(records)) : picked;
  };
  const pick = (r: ClassicRegion, part: number) => {
    const base = { ...choice, difficulty: tier, endless: choice.endless === r ? undefined : choice.endless };
    beachStore.saveChoice(r === "beach" ? { ...base, beachPart: part } : { ...base, templePart: part });
  };

  const start = (r: ClassicRegion) => {
    // The region is the grade's: none yet, it is asked for first.
    const g = readGrade();
    if (g === null) {
      onNeedGrade();
      return;
    }
    const now = Date.now();
    const part = partOf(r);
    beachStore.saveChoice({ ...choice, difficulty: tier });
    if (r === "beach") beachStore.saveRun(endless(r) ? beach.beginEndless(now, tier, g) : beach.begin(now, tier, part, g));
    else templeStore.saveRun(endless(r) ? temple.beginEndless(now, tier, g) : temple.begin(now, tier, part, g));
    router.push(`/games/hunt/${r}`);
  };

  return (
    <>
      <Sheet open={region !== null} onClose={onClose} title={region ? t(`classic.${region}` as MessageKey) : ""}>
        {region && (
          <div className="flex flex-col gap-4">
            <div>
              {grade !== null && <p className="text-sm font-black text-gold">{t("hunt.gradeWorld", { grade })}</p>}
              <p className="text-sm text-ink-soft">{classicTopic(region, grade)}</p>
            </div>
            <ul role="radiogroup" aria-label={`${t(`classic.${region}` as MessageKey)} · ${tierName(tier)}`} className="flex flex-col gap-2">
              {classicPlaces(region).map((place, i) => {
                const { board, records } = boardOf(region);
                return (
                  <li key={place}>
                    <RoundRow
                      art={<ClassicStagePicture region={region} place={place} className="block size-full" />}
                      name={classicStageName(region, i)}
                      detail={t(`${region}.does.${grade ?? 0}.${place}` as MessageKey)}
                      stars={hydrated ? board.best(records, place, tier) : 0}
                      lockedText={hydrated && !board.reached(records, place) ? t("board.lockedPlace", { place: classicStageName(region, i - 1) }) : undefined}
                      chosen={!endless(region) && partOf(region) === i}
                      onPick={() => pick(region, i)}
                    />
                  </li>
                );
              })}
              <li>
                <EndlessRow
                  open={endlessOpen(region)}
                  finished={hydrated ? boardOf(region).board.finished(boardOf(region).records, tier) : 0}
                  of={classicPlaces(region).length}
                  record={hydrated ? boardOf(region).board.farthest(boardOf(region).records, tier) : 0}
                  chosen={endless(region)}
                  onPick={() => beachStore.saveChoice({ ...choice, difficulty: tier, endless: region })}
                  hydrated={hydrated}
                />
              </li>
            </ul>
            {unfinished && where && <p className="text-center text-sm font-bold text-ink-soft">{t("play.resume", { where })}</p>}
            {unfinished ? (
              <div className="flex gap-2.5">
                <Button kind="quiet" className="flex-1" onClick={() => setConfirm(true)}>
                  {t("play.new")}
                </Button>
                <Button className="flex-2" onClick={() => router.push(`/games/hunt/${region}`)}>
                  {t("play.continue")}
                </Button>
              </div>
            ) : (
              <Button onClick={() => start(region)}>{t(`classic.${region}.start` as MessageKey)}</Button>
            )}
          </div>
        )}
      </Sheet>

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("play.replace.title")}
        actions={
          <>
            <Button
              onClick={() => {
                setConfirm(false);
                if (region) start(region);
              }}
            >
              {t("play.replace.confirm")}
            </Button>
            <Button kind="quiet" onClick={() => setConfirm(false)}>
              {t("common.cancel")}
            </Button>
          </>
        }
      >
        {region &&
          where &&
          (unfinished?.endless
            ? t("endless.replace", {
                n: region === "beach" ? beach.rightMoves(unfinished as beach.BeachRun) : temple.rightMoves(unfinished as temple.TempleRun),
              })
            : t("classic.replace", { where }))}
      </Dialog>
    </>
  );
}

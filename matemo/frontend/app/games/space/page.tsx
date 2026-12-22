"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, LobbyNote, TierCount } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { StarRow } from "@/components/icons";
import { Dialog } from "@/components/Sheet";
import { GalaxyScene } from "@/components/space/GalaxyScene";
import { t, type MessageKey } from "@/lib/i18n";
import { useTierLock } from "@/lib/premium";
import { readGrade, useGrade } from "@/lib/profile";
import { begin, beginEndless, gameGrade, PLANETS, STAGES, TIERS } from "@/lib/space/engine";
import { SPACE_BOARD as BOARD } from "@/lib/space/board";
import { spaceStore } from "@/lib/space/store";
import { planetDetail, planetImage, planetName, tierName } from "@/lib/space/text";
import { useHydrated } from "@/lib/storage";

/**
 * The map, laid out as the Kotlin app's lobby: the chosen planet's scene, the difficulty, the planets as picture rows
 * with their best stars, take off. Without its paragraphs and capital headings.
 */
export default function SpaceMapPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const locked = useTierLock("space");
  const grade = useGrade();
  const choice = spaceStore.useChoice();
  const records = spaceStore.useRecords();
  const unfinished = spaceStore.useRun();
  const [gradeOpen, setGradeOpen] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const tier = choice.tier;
  const inTier = hydrated ? BOARD.tierStars(records, tier) : 0;
  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  // The difficulty's endless flight is picked like a galaxy, once its five galaxies are finished.
  const open = hydrated && BOARD.endlessOpen(records, tier);
  const endless = open && choice.endless === true;
  // The next difficulty that still has stars to collect, once this one is full.
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;

  const launch = () => {
    const g = readGrade();
    if (g === null) {
      setGradeOpen(true);
      return;
    }
    spaceStore.saveRun(endless ? beginEndless(Date.now(), tier, g) : begin(Date.now(), choice.planet, choice.tier, g));
    router.push("/games/space/play");
  };

  return (
    <main className="space world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar
          title={t("space.name")}
          back="/"
          right={<GradeChip grade={hydrated ? grade : null} onClick={() => setGradeOpen(true)} />}
        />

        <GalaxyScene planet={choice.planet} />

        <div className="mt-4">
          <Segmented
            label={t("tier.label")}
            icon={rankIcon}
            options={TIERS}
            locked={locked}
            value={choice.tier}
            onChange={(tier) => spaceStore.saveChoice({ ...choice, tier })}
            name={tierName}
            aside={<TierCount tier={tierName(tier)} n={inTier} of={BOARD.perTier} hydrated={hydrated} />}
          />
        </div>
        {hydrated && grade !== null && (
          <p className="mt-2 text-sm text-ink-soft">{t(`space.gradeNote.${gameGrade(grade)}` as MessageKey)}</p>
        )}
        <LobbyNote allDone={allDone} nextTier={nextTier === undefined ? null : { done: tierName(tier), next: tierName(nextTier) }} />

        <TierPager tiers={TIERS} tier={tier} locked={locked} onChange={(next) => spaceStore.saveChoice({ ...choice, tier: next })} className="mt-4">
          {(page) => (
            <ul role="radiogroup" aria-label={t("space.name")} className="flex flex-col gap-2">
              {PLANETS.map((p) => {
                const chosen = !endless && p.id === choice.planet;
                const best = hydrated ? BOARD.best(records, p.id, page) : 0;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={chosen}
                      onClick={() => spaceStore.saveChoice({ ...choice, planet: p.id, endless: false })}
                      className={`press flex w-full items-center gap-3 rounded-[14px] border p-3 text-left ${
                        chosen ? "border-gold bg-chosen" : "border-line bg-card"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={planetImage(p.id)} alt="" className="size-14 shrink-0 rounded-[11px] object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-black">{planetName(p.id)}</span>
                        <span className="block text-sm text-ink-soft">{planetDetail(p.id, hydrated ? grade : null)}</span>
                      </span>
                      <StarRow earned={best} size={18} />
                    </button>
                  </li>
                );
              })}
              {/* After the board: the flight with no last question. Shown locked before, so the goal says what it opens. */}
              <li>
                <EndlessRow
                  name={t("space.endless.name")}
                  open={hydrated && BOARD.endlessOpen(records, page)}
                  finished={hydrated ? BOARD.finished(records, page) : 0}
                  of={BOARD.places.length}
                  record={hydrated ? BOARD.farthest(records, page) : 0}
                  chosen={endless && page === tier}
                  onPick={() => spaceStore.saveChoice({ ...choice, endless: true })}
                  hydrated={hydrated}
                  lockedText={t("space.endless.locked", { n: hydrated ? BOARD.finished(records, page) : 0, of: BOARD.places.length })}
                  recordText={(n) => t("space.endless.best", { n })}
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
                ? `${tierName(unfinished.tier)} ${t("space.endless.name").toLocaleLowerCase("tr")} · ${t("space.endless.count", { n: unfinished.stage })}`
                : t("play.unfinished", { level: planetName(unfinished.planet), stage: unfinished.stage, total: STAGES })
              : null
          }
          startLabel={t("space.launch")}
          onStart={launch}
          onContinue={() => router.push("/games/space/play")}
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
                launch();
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
          (unfinished.endless
            ? t("space.endless.replace", { n: unfinished.stage })
            : t("play.replace.body", { level: planetName(unfinished.planet), stage: unfinished.stage, total: STAGES }))}
      </Dialog>
    </main>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SkyScene } from "@/components/balloon/BalloonArt";
import { Button } from "@/components/Button";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { EndlessRow, LobbyNote, TierCount } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { StarRow } from "@/components/icons";
import { Dialog } from "@/components/Sheet";
import { balloonBoard } from "@/lib/balloon/board";
import { begin, beginEndless, PACES, QUESTIONS, realmById, realmOpen, REALMS, solved, TIERS } from "@/lib/balloon/engine";
import { balloonStore, paceName, realmName, realmSkill, tierName } from "@/lib/balloon/store";
import { t, type MessageKey } from "@/lib/i18n";
import { useTierLock } from "@/lib/premium";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * The map, as the Kotlin app's lobby: the chosen realm's sky, difficulty and flight, the realms as picture rows with
 * their best stars, take off. The questions are the child's grade's mental arithmetic (lib/balloon/mental.ts); × and ÷
 * open in 2nd grade, so a 1st grader's board has the other three realms.
 */
export default function BalloonMapPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const locked = useTierLock("balloon");
  const choice = balloonStore.useChoice();
  const records = balloonStore.useRecords();
  const unfinished = balloonStore.useRun();
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [gradeOpen, setGradeOpen] = useState(false);
  const grade = useGrade();
  const g = hydrated ? grade : null;
  const BOARD = balloonBoard(g);
  // A realm the grade doesn't fly (× after a change to 1st grade) falls back to the first.
  const chosen = realmOpen(g, choice.realm) ? (realmById(choice.realm) ?? REALMS[0]) : REALMS[0];
  const tier = choice.tier;
  const inTier = hydrated ? BOARD.tierStars(records, tier) : 0;
  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  // The difficulty's endless flight is picked like a realm, once its five realms are finished.
  const open = hydrated && BOARD.endlessOpen(records, tier);
  const endless = open && choice.endless === true;
  // The next difficulty that still has stars to collect, once this one is full.
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;

  const start = () => {
    const gr = readGrade();
    if (gr === null) {
      setGradeOpen(true);
      return;
    }
    const realm = realmOpen(gr, choice.realm) ? choice.realm : REALMS[0].id;
    balloonStore.saveRun(endless ? beginEndless(Date.now(), tier, choice.pace, gr) : begin(Date.now(), realm, tier, choice.pace, gr));
    router.push("/games/balloon/play");
  };
  const unfinishedLabel =
    unfinished &&
    (unfinished.endless
      ? `${tierName(unfinished.tier)} ${t("endless.name").toLocaleLowerCase("tr")} · ${t("endless.count", { n: solved(unfinished) })}`
      : t("play.unfinished", { level: realmName(unfinished.realm), stage: solved(unfinished), total: QUESTIONS }));

  return (
    <main className="balloon world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar title={t("balloon.name")} back="/" right={<GradeChip grade={g} onClick={() => setGradeOpen(true)} />} />

        <div className="relative h-48 w-full overflow-hidden rounded-[22px]">
          <SkyScene key={chosen.id} realm={chosen.id} className="anim-fade absolute inset-0 size-full" />
          <span
            className="absolute bottom-2.5 left-2.5 rounded-xl border bg-[#081b42]/70 px-3 py-2"
            style={{ borderColor: `${chosen.color}99` }}
          >
            <span className="block text-sm font-black">{realmName(chosen.id)}</span>
            <span className="block text-xs text-ink-soft">{realmSkill(chosen.id)}</span>
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <Segmented
            label={t("tier.label")}
            icon={rankIcon}
            options={TIERS}
            locked={locked}
            value={choice.tier}
            onChange={(tier) => balloonStore.saveChoice({ ...choice, tier })}
            name={tierName}
            aside={<TierCount tier={tierName(tier)} n={inTier} of={BOARD.perTier} hydrated={hydrated} />}
          />
          <Segmented
            label={t("balloon.pace.label")}
            options={PACES}
            value={choice.pace}
            onChange={(pace) => balloonStore.saveChoice({ ...choice, pace })}
            name={paceName}
          />
        </div>
        <p className="mt-2 text-sm text-ink-soft">{t(`balloon.paceNote.${choice.pace}` as MessageKey)}</p>
        {g !== null && <p className="mt-1 text-sm text-ink-soft">{t("balloon.gradeNote", { grade: g })}</p>}
        <LobbyNote allDone={allDone} nextTier={nextTier === undefined ? null : { done: tierName(tier), next: tierName(nextTier) }} />

        <TierPager tiers={TIERS} tier={tier} locked={locked} onChange={(next) => balloonStore.saveChoice({ ...choice, tier: next })} className="mt-4">
          {(page) => (
            <ul role="radiogroup" aria-label={t("balloon.name")} className="flex flex-col gap-2">
              {REALMS.map((r) => {
                const isChosen = !endless && r.id === chosen.id;
                const open = realmOpen(g, r.id);
                const best = hydrated && open ? BOARD.best(records, r.id, page) : 0;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isChosen}
                      disabled={!open}
                      onClick={() => balloonStore.saveChoice({ ...choice, realm: r.id, endless: false })}
                      className={`press flex w-full items-center gap-3 rounded-[14px] border p-3 text-left disabled:cursor-default ${
                        isChosen ? "border-gold bg-chosen" : "border-line bg-card"
                      } ${open ? "" : "opacity-55"}`}
                    >
                      <span className="size-14 shrink-0 overflow-hidden rounded-[11px]">
                        <SkyScene realm={r.id} className="block size-full" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-black">{realmName(r.id)}</span>
                        <span className="block text-sm text-ink-soft">{realmSkill(r.id)}</span>
                      </span>
                      {open ? <StarRow earned={best} size={18} /> : <span className="shrink-0 text-xs text-[#9ab9d2]">{t("operations.locked", { grade: 2 })}</span>}
                    </button>
                  </li>
                );
              })}
              {/* After the board: the flight with no last question. Shown locked before, so the goal says what it opens. */}
              <li>
                <EndlessRow
                  open={hydrated && BOARD.endlessOpen(records, page)}
                  finished={hydrated ? BOARD.finished(records, page) : 0}
                  of={BOARD.places.length}
                  record={hydrated ? BOARD.farthest(records, page) : 0}
                  chosen={endless && page === tier}
                  onPick={() => balloonStore.saveChoice({ ...choice, endless: true })}
                  hydrated={hydrated}
                />
              </li>
            </ul>
          )}
        </TierPager>

        <StartDock
          locked={locked(tier)}
          resume={hydrated && unfinishedLabel ? unfinishedLabel : null}
          startLabel={t("balloon.start")}
          onStart={start}
          onContinue={() => router.push("/games/balloon/play")}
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
        {unfinished &&
          (unfinished.endless
            ? t("endless.replace", { n: solved(unfinished) })
            : t("play.replace.body", { level: realmName(unfinished.realm), stage: solved(unfinished), total: QUESTIONS }))}
      </Dialog>
    </main>
  );
}

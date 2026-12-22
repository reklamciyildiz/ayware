"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, LobbyNote, TierCount } from "@/components/game/Board";
import { PremiumButton, TierPager, TopBar } from "@/components/game/GameParts";
import { RankIcon } from "@/components/game/Rank";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { LockIcon, StarRow } from "@/components/icons";
import { OperationsTile } from "@/components/operations/OperationsTile";
import { Dialog } from "@/components/Sheet";
import { t } from "@/lib/i18n";
import { opsBoard } from "@/lib/operations/board";
import { begin, beginEndless, LEVELS, modeAllowed, OPERATIONS, type Level, type Mode } from "@/lib/operations/engine";
import { levelName, modeName, OP_TINT, opsStore } from "@/lib/operations/store";
import { usePremiumHidden, useTierLock } from "@/lib/premium";
import { readGrade, useGrade } from "@/lib/profile";
import { SYMBOLS } from "@/lib/space/engine";
import { useHydrated } from "@/lib/storage";

/** What a tap starts: a mode, or the level's endless round. */
type Start = Mode | "endless";

/**
 * The four operations' hub, as the Kotlin app's OperationsHubActivity: the four operations as tiles in their own
 * colours (multiplication and division open from grade 2), the mixed adventure under them, then the level's endless
 * round (lib/operations/board.ts). The Kotlin app's separate level screen per operation is folded into one level
 * choice here, so a tile starts the game; the endless row does too, once open.
 */
export default function OperationsHubPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const locked = useTierLock("operations");
  // Where Premium is hidden (the iPhone) its levels aren't offered; with Temel alone there is no picker.
  const hidden = usePremiumHidden();
  const levels = LEVELS.filter((l) => !(hidden && locked(l)));
  const grade = useGrade();
  const choice = opsStore.useChoice();
  const records = opsStore.useRecords();
  const unfinished = opsStore.useRun();
  const [gradeOpen, setGradeOpen] = useState(false);
  const [replacing, setReplacing] = useState<Start | null>(null);
  const g = hydrated ? grade : null;
  // The board follows the grade: a level's endless round waits only for the modes the grade allows.
  const board = opsBoard(g);
  const level = choice.level;
  const allDone = hydrated && board.stars(records) === board.total;
  const nextTier = hydrated ? board.nextTier(records, level) : undefined;

  const start = (what: Start, at: Level) => {
    const gr = readGrade();
    if (gr === null) {
      setGradeOpen(true);
      return;
    }
    opsStore.saveRun(what === "endless" ? beginEndless(Date.now(), at, gr) : begin(Date.now(), what, at, gr));
    router.push("/games/operations/play");
  };
  const ask = (what: Start) => (unfinished ? setReplacing(what) : start(what, level));
  const unfinishedText =
    unfinished &&
    (unfinished.endless
      ? `${levelName(unfinished.level)} ${t("endless.name").toLocaleLowerCase("tr")} · ${t("endless.count", { n: unfinished.correct })}`
      : t("play.unfinished", { level: modeName(unfinished.mode), stage: unfinished.index, total: unfinished.total }));

  return (
    <main className="ops world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-8">
        <TopBar title={t("operations.name")} back="/" right={<GradeChip grade={g} onClick={() => setGradeOpen(true)} />} />

        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-ink-soft">{t("tier.label")}</p>
          <TierCount tier={levelName(level)} n={hydrated ? board.tierStars(records, level) : 0} of={board.perTier} hydrated={hydrated} />
        </div>
        {levels.length > 1 && (
          <div role="radiogroup" aria-label={t("tier.label")} className="grid grid-cols-3 gap-1.5">
            {levels.map((l) => {
              const chosen = l === level;
              return (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  onClick={() => opsStore.saveChoice({ level: l })}
                  className={`press min-h-12 rounded-[14px] px-1 text-sm font-bold ${
                    chosen ? "border-2 border-gold bg-chosen" : "border border-line bg-[#192f62]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    <RankIcon level={l} size={16} />
                    {levelName(l)}
                    {locked(l) && <LockIcon size={13} className="opacity-70" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {g !== null && <p className="mt-2 text-sm text-ink-soft">{t("operations.gradeNote", { grade: g })}</p>}
        <LobbyNote allDone={allDone} nextTier={nextTier === undefined ? null : { done: levelName(level), next: levelName(nextTier) }} />

        {hydrated && unfinished && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#66e6fa] bg-[#164c63] p-3">
            <p className="flex-1 font-bold">{unfinishedText}</p>
            <Button size="md" onClick={() => router.push("/games/operations/play")}>
              {t("play.continue")}
            </Button>
          </div>
        )}

        <TierPager tiers={LEVELS} tier={level} locked={locked} onChange={(next) => opsStore.saveChoice({ level: next })} className="mt-4">
          {(page) => {
            const best = (mode: Mode) => (hydrated ? board.best(records, mode, page) : 0);
            return (
              <>
                <ul className="grid grid-cols-2 gap-2.5">
                  {OPERATIONS.map((op) => {
                    const open = g === null || modeAllowed(g, op);
                    return (
                      <li key={op}>
                        <button
                          type="button"
                          disabled={!open}
                          onClick={() => ask(op)}
                          className="press flex h-37.5 w-full flex-col justify-between rounded-[20px] border-2 bg-card p-3 text-left disabled:cursor-default"
                          style={{ borderColor: open ? OP_TINT[op] : `${OP_TINT[op]}4d` }}
                        >
                          <span className="text-[34px] leading-none font-black" style={{ color: OP_TINT[op], opacity: open ? 1 : 0.5 }}>
                            {SYMBOLS[op]}
                          </span>
                          <span className={`text-lg font-black ${open ? "" : "text-ink-soft"}`}>{modeName(op)}</span>
                          {open ? (
                            <StarRow earned={best(op)} size={16} />
                          ) : (
                            <span className="text-xs text-[#9ab9d2]">{t("operations.locked", { grade: 2 })}</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <button
                  type="button"
                  onClick={() => ask("mixed")}
                  className="press mt-2.5 flex w-full items-center gap-3 overflow-hidden rounded-[23px] bg-linear-to-b from-[#3b147e] to-[#15123d] p-2.5 text-left"
                >
                  <span className="h-19 w-25 shrink-0 overflow-hidden rounded-2xl">
                    <OperationsTile className="block size-full" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-black text-gold">{modeName("mixed")}</span>
                    <span className="block text-xs text-ink">{t("operations.mixedNote")}</span>
                    <span className="mt-1.5 block">
                      <StarRow earned={best("mixed")} size={16} />
                    </span>
                  </span>
                </button>

                {/* After the board: the level's round with no last question, the grade's operations mixed. A tap starts
                    it, as the tiles do; locked until every mode above has a star at this level. */}
                <div className="mt-2.5">
                  <EndlessRow
                    open={hydrated && board.endlessOpen(records, page)}
                    finished={hydrated ? board.finished(records, page) : 0}
                    of={board.places.length}
                    record={hydrated ? board.farthest(records, page) : 0}
                    chosen={false}
                    onPick={() => ask("endless")}
                    hydrated={hydrated}
                  />
                </div>
              </>
            );
          }}
        </TierPager>
        {locked(level) && (
          <div className="dock pb-safe-5 sticky bottom-0 z-10 -mx-4 mt-auto px-4 pt-6">
            <PremiumButton />
          </div>
        )}
      </div>

      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} grade={grade} />
      <Dialog
        open={replacing !== null}
        onClose={() => setReplacing(null)}
        title={t("play.replace.title")}
        actions={
          <>
            <Button
              onClick={() => {
                const what = replacing!;
                setReplacing(null);
                start(what, level);
              }}
            >
              {t("play.replace.confirm")}
            </Button>
            <Button kind="quiet" onClick={() => setReplacing(null)}>
              {t("common.cancel")}
            </Button>
          </>
        }
      >
        {unfinished &&
          (unfinished.endless
            ? t("endless.replace", { n: unfinished.correct })
            : t("play.replace.body", { level: modeName(unfinished.mode), stage: unfinished.index, total: unfinished.total }))}
      </Dialog>
    </main>
  );
}

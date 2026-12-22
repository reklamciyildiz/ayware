"use client";

import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, EndlessRow, goalText, LobbyNote, RoundRow } from "@/components/game/Board";
import { TierPager } from "@/components/game/GameParts";
import type { Board, Goal } from "@/lib/board";
import type { LevelRecord } from "@/lib/game-store";
import { t, type MessageKey } from "@/lib/i18n";

/**
 * The star board of a game with one round per difficulty (lib/board.ts), on its lobby: under the difficulty picker
 * what comes next, then the round and the difficulty's endless round as two rows to pick from, one page per
 * difficulty (TierPager: picking or swiping another difficulty turns the page). The one start button starts the chosen
 * row.
 */
type Records = Partial<Record<string, LevelRecord>>;
type RoundBoardOf<T extends number> = Board<"round", T>;

export const tierName = (tier: number) => t(`tier.${tier}` as MessageKey);

/** The endless round is picked and open (it stays locked until the difficulty's round is finished once). */
export function endlessChosen<T extends number>(board: RoundBoardOf<T>, records: Records, tier: T, picked: boolean | undefined, hydrated: boolean) {
  return hydrated && picked === true && board.endlessOpen(records, tier);
}

export function RoundBoard<T extends number>({
  board,
  records,
  tier,
  onTier,
  hydrated,
  art,
  detail,
  endless,
  onPick,
  locked,
}: {
  board: RoundBoardOf<T>;
  records: Records;
  /** The chosen difficulty; swiping the list turns to another one. */
  tier: T;
  onTier: (tier: T) => void;
  hydrated: boolean;
  /** The game's tile, filling the row's picture. */
  art: React.ReactNode;
  /** The round's length, "30 görev". */
  detail: string;
  /** The endless row is the chosen one. */
  endless: boolean;
  onPick: (endless: boolean) => void;
  /** Difficulties that need Premium. */
  locked?: (tier: T) => boolean;
}) {
  const allDone = hydrated && board.stars(records) === board.total;
  const nextTier = hydrated ? board.nextTier(records, tier) : undefined;
  return (
    <>
      <LobbyNote allDone={allDone} nextTier={nextTier === undefined ? null : { done: tierName(tier), next: tierName(nextTier) }} />
      {/* One page per difficulty: its round and its endless round, drawn for that page's difficulty. */}
      <TierPager tiers={board.tiers} tier={tier} onChange={onTier} locked={locked} className="mt-4">
        {(page) => (
          <ul role="radiogroup" aria-label={tierName(page)} className="flex flex-col gap-2">
            <li>
              <RoundRow
                art={art}
                name={t("board.round")}
                detail={detail}
                stars={hydrated ? board.best(records, "round", page) : 0}
                chosen={!endless && page === tier}
                onPick={() => onPick(false)}
              />
            </li>
            <li>
              <EndlessRow
                open={hydrated && board.endlessOpen(records, page)}
                finished={hydrated ? board.finished(records, page) : 0}
                of={1}
                record={hydrated ? board.farthest(records, page) : 0}
                chosen={endless && page === tier}
                onPick={() => onPick(true)}
                hydrated={hydrated}
              />
            </li>
          </ul>
        )}
      </TierPager>
    </>
  );
}

/** The lobby's resume line for an endless run: "Orta sonsuz tur · 5 doğru". */
export const endlessResume = (tier: number, right: number) =>
  `${tierName(tier)} ${t("endless.name").toLocaleLowerCase("tr")} · ${t("endless.count", { n: right })}`;

/**
 * Where the lobby opens after a round: on the endless round once it just opened or every star is in, otherwise on the
 * difficulty of the next goal.
 */
export function choiceAfter<T extends number>(goal: Goal<"round", T>, opened: boolean, tier: T): { difficulty: T; endless: boolean } {
  if (opened || goal.kind === "all") return { difficulty: tier, endless: true };
  return { difficulty: goal.kind === "tier" ? goal.tier : tier, endless: false };
}

/**
 * A result page's view of the board: the next goal (none after an endless run), whether this round just opened the
 * endless round, the endless record (this run included: finish() wrote it before the page opened). The lobby is set
 * to open on the next goal, so "Haritaya dön" then start plays it.
 */
export function useRoundResult<T extends number>(
  board: RoundBoardOf<T>,
  records: Records,
  result: { difficulty: T; endless?: boolean } | null,
  saveChoice: (choice: { difficulty: T; endless: boolean }) => void,
) {
  const goal = useMemo(() => (result && !result.endless ? board.next(records, "round", result.difficulty) : null), [board, records, result]);
  const opened = !!result && !result.endless && board.justOpened(records, "round", result.difficulty);
  const record = result ? board.farthest(records, result.difficulty) : 0;
  useEffect(() => {
    if (goal && result) saveChoice(choiceAfter(goal, opened, result.difficulty));
  }, [goal, opened, result, saveChoice]);
  return { goal, opened, record };
}

/** The result page's note: the endless round just opened or the next goal; after an endless run, the record. */
export function RoundResultNote<T extends number>({
  view,
  tier,
  endlessCount,
  className = "mt-4",
}: {
  view: { goal: Goal<"round", T> | null; opened: boolean; record: number };
  tier: T;
  /** Right answers of an endless run; undefined after a round. */
  endlessCount?: number;
  className?: string;
}) {
  if (endlessCount !== undefined) return <BoardNote className={className}>{endlessResultText(endlessCount, view.record)}</BoardNote>;
  if (!view.goal) return null;
  return <BoardNote className={className}>{view.opened ? t("endless.opened", { tier: tierName(tier) }) : goalText(view.goal, tierName)}</BoardNote>;
}

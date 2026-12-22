"use client";

import { InfinityIcon, LockIcon, StarIcon, StarRow } from "@/components/icons";
import { ENDLESS_LIVES, type Goal } from "@/lib/board";
import { t } from "@/lib/i18n";

/**
 * The star board on screen (lib/board.ts), the same in every game: the chosen difficulty's stars beside its picker,
 * a gold note for what comes next, the endless round as the last row of the list (locked until the difficulty's
 * places are finished), lives in an endless round.
 */

/** The chosen difficulty's stars, "6/15", beside the difficulty picker. */
export function TierCount({ tier, n, of, hydrated }: { tier: string; n: number; of: number; hydrated: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 pr-0.5 text-sm font-black tabular-nums" aria-label={t("board.tierCount", { tier, n, of })}>
      <StarIcon size={16} filled={n > 0} />
      {hydrated ? `${n}/${of}` : ""}
    </span>
  );
}

/** What comes next, said once: a difficulty full, the board full, the next goal on a result page. */
export function BoardNote({ children, className = "mt-3" }: { children: React.ReactNode; className?: string }) {
  return <p className={`${className} w-full rounded-2xl border border-gold/60 bg-chosen p-3 text-left text-sm font-bold`}>{children}</p>;
}

/**
 * The lobby's note under the difficulty picker: the board full, or this difficulty full and which one is next.
 * Nothing otherwise.
 */
export function LobbyNote({ allDone, nextTier }: { allDone: boolean; nextTier: { done: string; next: string } | null }) {
  if (allDone) return <BoardNote>{t("board.allDone")}</BoardNote>;
  if (nextTier) return <BoardNote>{t("board.tierDone", { tier: nextTier.done, next: nextTier.next })}</BoardNote>;
  return null;
}

/**
 * A difficulty's endless round, the last row of the list (or the only one in a game with one round). Picked like a
 * place once open; before that locked, saying how much is left. `name` defaults to "Sonsuz tur".
 */
export function EndlessRow({
  open,
  finished,
  of,
  record,
  chosen,
  onPick,
  hydrated,
  name = t("endless.name"),
  lockedText,
  recordText,
}: {
  open: boolean;
  /** Places finished at this difficulty, and how many there are. */
  finished: number;
  of: number;
  record: number;
  chosen: boolean;
  onPick: () => void;
  hydrated: boolean;
  name?: string;
  /** What the locked row says; by default "Bu seviyedeki bölümleri bitir, açılsın · 3/5" (or, with one round, "Bu seviyede bir tur bitir"). */
  lockedText?: string;
  /** The record line; by default "Rekor: 12 doğru". */
  recordText?: (n: number) => string;
}) {
  const locked = lockedText ?? (of === 1 ? t("endless.lockedRound") : t("endless.locked", { n: finished, of }));
  return (
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      disabled={!open}
      onClick={onPick}
      className={`press flex w-full items-center gap-3 rounded-[14px] border p-3 text-left disabled:opacity-60 ${
        chosen ? "border-gold bg-chosen" : "border-line bg-card"
      }`}
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-[11px] bg-black/30 text-gold">
        {open ? <InfinityIcon size={34} /> : <LockIcon size={26} className="text-ink-soft" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-black">{name}</span>
        <span className="block text-sm text-ink-soft">
          {!hydrated ? "" : !open ? locked : record > 0 ? (recordText ? recordText(record) : t("endless.best", { n: record })) : t("endless.detail")}
        </span>
      </span>
    </button>
  );
}

/**
 * A game with one round per difficulty lists it as a row, above its endless round, so the two are picked the same
 * way a place is: the round's picture, its name and length, the chosen difficulty's stars.
 */
export function RoundRow({
  art,
  name,
  detail,
  stars,
  chosen,
  onPick,
  lockedText,
}: {
  art: React.ReactNode;
  name: string;
  detail: string;
  stars: number;
  chosen: boolean;
  onPick: () => void;
  /** A place of a story not reached yet (`Board.reached`): shut, its picture dimmed, saying what opens it. */
  lockedText?: string;
}) {
  const shut = lockedText !== undefined;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      disabled={shut}
      onClick={onPick}
      className={`press flex w-full items-center gap-3 rounded-[14px] border p-3 text-left disabled:opacity-60 ${chosen ? "border-gold bg-chosen" : "border-line bg-card"}`}
    >
      <span className="relative block size-14 shrink-0 overflow-hidden rounded-[11px]">
        <span className={`block size-full ${shut ? "opacity-40 grayscale" : ""}`}>{art}</span>
        {shut && (
          <span className="absolute inset-0 flex items-center justify-center">
            <LockIcon size={24} className="text-white" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-black">{name}</span>
        <span className="block text-sm text-ink-soft">{shut ? lockedText : detail}</span>
      </span>
      {!shut && <StarRow earned={stars} size={18} />}
    </button>
  );
}

/** An endless round's lives: three hearts, the lost ones hollow. */
export function Lives({ left, size = 22 }: { left: number; size?: number }) {
  return (
    <span className="flex" role="img" aria-label={t("endless.lives", { n: left, of: ENDLESS_LIVES })}>
      {Array.from({ length: ENDLESS_LIVES }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <path
            d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2 0 3.4 1.1 4.2 2.4h2C13.8 6.1 15.2 5 17.2 5c3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z"
            fill={i < left ? "#ff6b81" : "none"}
            stroke={i < left ? "#ff6b81" : "rgb(255 255 255 / 0.35)"}
            strokeWidth={1.8}
          />
        </svg>
      ))}
    </span>
  );
}

/**
 * The result page's line for a round on the board: the endless round just opened, or the next goal.
 * `placeName` is left out in a game with one round per difficulty.
 */
export function goalText<P extends string, T extends number>(
  goal: Goal<P, T>,
  tierName: (tier: T) => string,
  placeName?: (place: P) => string,
): string {
  switch (goal.kind) {
    case "again":
      return placeName ? t("board.goal.again", { place: placeName(goal.place) }) : t("board.goal.againRound");
    case "place":
      return placeName ? t("board.goal.place", { place: placeName(goal.place) }) : t("board.goal.againRound");
    case "tier":
      return t("board.goal.tier", { tier: tierName(goal.done), next: tierName(goal.tier) });
    case "all":
      return t("board.allDone");
  }
}

/** The result page's line for an endless round: a new record, or the record to beat. */
export function endlessResultText(count: number, record: number): string {
  return count > 0 && count >= record ? t("endless.record") : t("endless.goal", { n: record });
}

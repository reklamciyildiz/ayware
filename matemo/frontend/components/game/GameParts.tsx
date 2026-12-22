"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { ArrowLeftIcon, CrownIcon, LockIcon, StarRow } from "@/components/icons";
import { t, type MessageKey } from "@/lib/i18n";
import { useBackLayer } from "@/lib/back-layers";
import { goBack } from "@/lib/nav";
import { CHEST, takeDailyNews, type DailyNews } from "@/lib/daily";
import { usePremiumHidden } from "@/lib/premium";
import { RankIcon } from "./Rank";
import { Chest } from "@/components/daily/DailyPath";

/** The back button: an arrow with its shaft (Selim, 7 December 2026), alone, as in any app's top bar; the bar around it holds it (`HeaderBar`). */
export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("common.back")}
      className="press -ml-2 flex size-11 shrink-0 items-center justify-center rounded-xl text-ink"
    >
      <ArrowLeftIcon size={24} />
    </button>
  );
}

/**
 * A page's top bar (Selim, 7 December 2026: "header'a mı alsak genel bunları", then a dark band across the screen "çok
 * iyi olmadı"): the back arrow, the title and what is on the right on the page's own background, the world's colours
 * from the top (`world-top`), so no band shows; it stays on top as the page scrolls, and only then a thin line and a
 * soft shadow under it say that something has gone under. Edge to edge, so on a wide screen too the line runs across.
 */
export function HeaderBar({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const look = () => setScrolled(window.scrollY > 4);
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, []);
  return (
    <header
      className={`world-top pt-safe-2 sticky top-0 z-20 mx-[calc(50%-50vw)] mb-2 border-b transition-[border-color,box-shadow] duration-200 ${
        scrolled ? "border-white/10 shadow-[0_6px_16px_-10px_rgb(0_0_0/0.6)]" : "border-transparent"
      }`}
    >
      <div className="mx-auto flex min-h-14 max-w-md items-center gap-2 px-4 pb-1">{children}</div>
    </header>
  );
}

/** A game page's top: back, the title, something on the right (the grade, usually). */
export function TopBar({ title, back, right }: { title: string; back: string; right?: React.ReactNode }) {
  const router = useRouter();
  // The phone's back does what this button does (lib/back-layers.ts).
  useBackLayer(() => goBack(router, back));
  return (
    <HeaderBar>
      <BackButton onClick={() => goBack(router, back)} />
      <h1 className="min-w-0 flex-1 truncate text-xl font-black">{title}</h1>
      {right}
    </HeaderBar>
  );
}

/**
 * A game lobby's bottom. With a run left open the one thing to do is to continue it (the main button, where it stopped
 * written over it), and a new run is the quiet one beside it (it asks first, the lobby's question). Otherwise: start.
 * (User, 6 December 2026: a resume card and a start button were two main buttons on one screen.)
 */
export function StartDock({
  resume,
  startLabel,
  onStart,
  onContinue,
  onNew,
  locked = false,
}: {
  resume: string | null;
  startLabel: string;
  onStart: () => void;
  onContinue: () => void;
  onNew: () => void;
  /**
   * The chosen difficulty needs Premium: the start opens Premium instead (a run already open can still go on). Where
   * Premium is hidden (the iPhone) the start stays, greyed: only the Labirent's day gets here, its note says why.
   */
  locked?: boolean;
}) {
  const hidden = usePremiumHidden();
  return (
    <div className="dock pb-safe-5 sticky bottom-0 z-10 -mx-4 mt-auto px-4 pt-6">
      {resume ? (
        <>
          <p className="mb-2 text-center text-sm font-bold text-ink-soft">{t("play.resume", { where: resume })}</p>
          <div className="flex gap-2.5">
            <Button kind="quiet" className="flex-1" onClick={onNew}>
              {t("play.new")}
            </Button>
            <Button className="flex-2" onClick={onContinue}>
              {t("play.continue")}
            </Button>
          </div>
        </>
      ) : locked && hidden ? (
        <Button className="w-full" disabled>
          {startLabel}
        </Button>
      ) : locked ? (
        <PremiumButton />
      ) : (
        <Button className="w-full" onClick={onStart}>
          {startLabel}
        </Button>
      )}
    </div>
  );
}

/**
 * Two or three options side by side, sharing the row's whole width (Selim, 7 December 2026: "dolmalı"); the chosen one a tone lighter with a faint grey line and bright text. The chosen
 * tone slides to the option picked (user, 7 December 2026: difficulties should feel like moving sideways), together
 * with `TierSlide` under it.
 */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  name,
  locked,
  icon,
  aside,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  name: (value: T) => string;
  /** A mark before each option's name (a difficulty's rank, `RankIcon`). */
  icon?: (value: T) => React.ReactNode;
  /**
   * Options that need Premium: still picked (their page says so), marked with a lock. Where Premium is hidden (the
   * iPhone) they are not there at all, and a hidden choice goes back to the first one shown; with one left the row is
   * only its label.
   */
  locked?: (value: T) => boolean;
  /**
   * On the label's line, at its far end: the chosen difficulty's star count (`TierCount`). (Selim, 7 December 2026:
   * beside the picker it was cut off.)
   */
  aside?: React.ReactNode;
}) {
  const hidden = usePremiumHidden();
  const shown = hidden && locked ? options.filter((option) => !locked(option)) : options;
  const gone = hidden && !!locked?.(value) && shown.length > 0;
  useEffect(() => {
    if (gone) onChange(shown[0]);
    // Only when the choice turns out hidden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone]);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const group = useRef<HTMLDivElement>(null);
  const index = shown.indexOf(value);
  // Where the chosen tone sits, measured from the chosen button; until measured (pre-render) the button wears it.
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = buttons.current[index];
      if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    // The options share the row's width: the chosen one moves when the row does, not only the window.
    const watch = new ResizeObserver(measure);
    if (group.current) watch.observe(group.current);
    return () => watch.disconnect();
  }, [index, shown.length]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-ink-soft">{label}</p>
        {aside}
      </div>
      {shown.length > 1 && (
        <div ref={group} role="radiogroup" aria-label={label} className="relative flex w-full rounded-2xl bg-card p-1">
          {pill && (
            <span
              aria-hidden
              className="absolute top-1 bottom-1 rounded-xl border border-white/15 bg-chosen transition-[left,width] duration-240 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none"
              style={{ left: pill.left, width: pill.width }}
            />
          )}
          {shown.map((option, i) => {
            const chosen = option === value;
            return (
              <button
                key={String(option)}
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={chosen}
                onClick={() => onChange(option)}
                className={`relative min-h-11 min-w-0 flex-1 rounded-xl border px-2 font-bold whitespace-nowrap transition-colors duration-200 ${
                  chosen ? `text-ink ${pill ? "border-transparent" : "border-white/15 bg-chosen"}` : "border-transparent text-ink-soft"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {icon?.(option)}
                  {name(option)}
                  {locked?.(option) && (
                    <>
                      <LockIcon size={14} className="opacity-70" />
                      <span className="sr-only">{t("premium.locked")}</span>
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * What changes with the difficulty (the places and their stars, the round and its endless row), one page per
 * difficulty laid side by side: picking another difficulty slides the whole list out and the next one in, so it is
 * plain that it is another list even though the places have the same names (user, 7 December 2026: "liste sola aksın…
 * en azından farklı şeye baktığımızı bilelim"). A sideways drag follows the finger and turns the page too.
 * `children` draws one page for a difficulty; the pages not shown are inert.
 */
export function TierPager<T extends number>({
  tiers,
  tier,
  onChange,
  children,
  className = "",
  locked,
}: {
  tiers: readonly T[];
  tier: T;
  onChange: (tier: T) => void;
  children: (tier: T) => React.ReactNode;
  className?: string;
  /** Difficulties that need Premium: their page shows under a lock; where Premium is hidden (the iPhone) there is no page. */
  locked?: (tier: T) => boolean;
}) {
  const hidden = usePremiumHidden();
  const pages = hidden && locked ? tiers.filter((x) => !locked(x)) : tiers;
  const gone = hidden && !!locked?.(tier) && pages.length > 0;
  useEffect(() => {
    if (gone) onChange(pages[0]);
    // Only when the chosen difficulty turns out hidden (the picker above does the same; once is enough).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone]);
  const index = Math.max(0, pages.indexOf(tier));
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; sideways: boolean | null } | null>(null);
  const [offset, setOffset] = useState(0);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, sideways: null };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    // Decide once whether this is a sideways drag (a page turn) or the page scrolling.
    if (d.sideways === null && Math.abs(dx) + Math.abs(dy) > 8) d.sideways = Math.abs(dx) > Math.abs(dy);
    if (!d.sideways) return;
    // At the first and last page the drag gives a little, then stops.
    const edge = (index === 0 && dx > 0) || (index === pages.length - 1 && dx < 0);
    setOffset(edge ? dx / 4 : dx);
  };
  const onPointerEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.sideways) return;
    const width = box.current?.offsetWidth ?? 1;
    const next = offset < -width / 5 ? index + 1 : offset > width / 5 ? index - 1 : index;
    setOffset(0);
    if (next !== index && next >= 0 && next < pages.length) onChange(pages[next]);
  };

  return (
    <div
      ref={box}
      className={`touch-pan-y overflow-x-clip ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <div
        className={`flex items-start ${offset === 0 ? "transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none" : ""}`}
        style={{ transform: `translateX(calc(${-index * 100}% + ${offset}px))` }}
      >
        {pages.map((x) => (
          <div key={x} className="w-full shrink-0" aria-hidden={x !== tier} inert={x !== tier}>
            {locked?.(x) ? <LockedPage>{children(x)}</LockedPage> : children(x)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** A finished game: its picture, stars large, the score, three counts with icons, what next. */
export function ResultView({
  art,
  level,
  title,
  stars,
  score,
  scoreText,
  counts,
  onAgain,
  back,
  more,
}: {
  art: React.ReactNode;
  level: string;
  title: string;
  /** Null for a run that gives no stars (the endless flight): the row is left out. */
  stars: number | null;
  score: number;
  /** Said instead of the points (the endless flight: how far it went). */
  scoreText?: string;
  counts: { icon: React.ReactNode; value: number; label: string }[];
  onAgain: () => void;
  back: string;
  /** Something the game adds under the counts (Sayı Avı's classic regions: what to practise, a short review). */
  more?: React.ReactNode;
}) {
  const router = useRouter();
  useBackLayer(() => goBack(router, back));
  return (
    <div className="pt-safe-8 mx-auto flex w-full max-w-md flex-1 flex-col items-center px-5 text-center">
      {art}
      <p className="mt-5 text-ink-soft">{level}</p>
      <h1 className="text-3xl font-black">{title}</h1>
      {stars !== null && (
        <div className="mt-4">
          <StarRow earned={stars} size={48} />
        </div>
      )}
      <p className="mt-3 text-2xl font-black tabular-nums">{scoreText ?? t("result.score", { n: score.toLocaleString("tr-TR") })}</p>

      <ul className="mt-8 grid w-full grid-cols-3 gap-2">
        {counts.map((c) => (
          <li key={c.label} className="flex flex-col items-center gap-1 rounded-2xl bg-card py-3">
            <span className="text-ink-soft">{c.icon}</span>
            <span className="text-xl font-black tabular-nums">{c.value}</span>
            <span className="text-xs text-ink-soft">{c.label}</span>
          </li>
        ))}
      </ul>

      {more}

      <DailyNote />

      <div className="flex-1" />
      <div className="pb-safe-5 flex w-full flex-col gap-2.5 pt-8">
        <Button onClick={onAgain}>{t("result.again")}</Button>
        <Button kind="quiet" onClick={() => goBack(router, back)}>
          {t("result.map")}
        </Button>
      </div>
    </div>
  );
}

/** What the run (or lesson) just finished did on the day's path, told once; a tap opens the path. */
export function DailyNote() {
  const [news, setNews] = useState<DailyNews | null>(null);
  useEffect(() => {
    const taken = takeDailyNews();
    if (taken) setNews(taken);
  }, []);
  if (!news) return null;
  const game = news.game === "learn" ? t("tab.learn") : news.game ? t(`${news.game}.name` as MessageKey) : "";
  const text = news.chest
    ? t("daily.news.chest", { n: CHEST })
    : news.reached
      ? news.game
        ? t("daily.news.reached", { game })
        : t("daily.news.any")
      : t("daily.news.progress", { game, done: news.done, count: news.count });
  return (
    <Link href="/daily" className="press anim-pop mt-4 flex w-full items-center gap-3 rounded-2xl border-2 border-[#ffd47b] bg-[#12476d] p-3 text-left">
      <Chest open={news.chest} size={44} />
      <span className="flex-1 font-extrabold">{text}</span>
    </Link>
  );
}

/** Premium's door from a locked place: one main button to the Premium page. */
export function PremiumButton({ className = "w-full" }: { className?: string }) {
  if (usePremiumHidden()) return null;
  return (
    <Link href="/premium" className={`press inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-accent px-5 text-lg font-bold text-accent-ink ${className}`}>
      <CrownIcon size={22} />
      {t("premium.unlock")}
    </Link>
  );
}

/** A difficulty's page that needs Premium: the page as it would be, faded and not tappable, a lock over it. */
function LockedPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      <div className="pointer-events-none opacity-35 select-none" inert>
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#fcd34d]/50 bg-[#0d2b4f]/90 px-4 py-2 font-extrabold text-[#fcd34d]">
          <LockIcon size={18} />
          {t("premium.locked")}
        </span>
      </div>
    </div>
  );
}

/** The difficulty picker's marks: `<Segmented icon={rankIcon} />`. */
export const rankIcon = (tier: number) => <RankIcon level={tier} />;

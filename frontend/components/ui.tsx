"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy } from "@phosphor-icons/react";
import { useTranslations } from "@/lib/i18n";

/*
 * The panel's own pieces, shared by the dashboard, the lists and the school's pages: the page's head, a strip of
 * figures, a meter, a status line, an avatar, drawings for empty lists. Colours come from the theme (`app-*`, `brand`);
 * the one accent is Matemo's yellow, used on the meter and the main button only.
 */

const cn = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

/** A page's head: its name (with a count in grey), one line under it, and its actions on the right. */
export function PageHeader({ title, count, subtitle, actions }: { title: string; count?: number; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="truncate text-[22px] font-black tracking-tight text-app-text">
          {title}
          {count !== undefined && <span className="ml-2 text-base font-bold text-app-muted tabular-nums">{count}</span>}
        </h1>
        {subtitle && <div className="mt-1 text-[13px] text-app-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface StatItem {
  label: string;
  value: string;
  /** A short line under the figure, in grey. */
  note?: string;
}

/** Figures side by side in one frame, split by thin lines (not a grid of cards). */
export function StatStrip({ items, loading }: { items: StatItem[]; loading?: boolean }) {
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-app-border bg-app-surface lg:grid-cols-4">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={cn(
            "min-w-0 px-5 py-4",
            i % 2 === 1 && "border-l border-app-border",
            i >= 2 && "border-t border-app-border lg:border-t-0",
            i > 0 && "lg:border-l",
          )}
        >
          <dt className="truncate text-xs font-bold text-app-muted">{item.label}</dt>
          <dd className="mt-1.5 truncate text-[26px] font-black leading-none tracking-tight text-app-text tabular-nums">
            {loading ? <span className="inline-block h-6 w-12 rounded bg-app-surface-muted align-middle" /> : item.value}
          </dd>
          <dd className="mt-1.5 h-4 truncate text-xs text-app-muted">{loading ? "" : item.note}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A bar for "this much of that": the yellow is the used part. */
export function Meter({ value, max, className, label }: { value: number; max: number; className?: string; label?: string }) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className={cn("h-1.5 overflow-hidden rounded-full bg-app-surface-muted", className)}
    >
      <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round(share * 100)}%` }} />
    </div>
  );
}

export type Tone = "good" | "warn" | "quiet";

/** A dot and a word: how a licence stands. Trouble is grey or amber, never red (a count of problems is not an alarm). */
export function StatusLine({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-bold", tone === "quiet" ? "text-app-muted" : "text-app-text")}>
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", tone === "good" ? "bg-emerald-500" : tone === "warn" ? "bg-amber-500" : "bg-app-border")} />
      {children}
    </span>
  );
}

/** A round initial: for a person or a pupil. One ring at most, the neutral surface. */
export function Avatar({ name, size = 32, className }: { name: string; size?: number; className?: string }) {
  const letter = Array.from(name.trim())[0]?.toLocaleUpperCase("tr-TR") ?? "?";
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      className={cn("inline-flex shrink-0 select-none items-center justify-center rounded-full bg-app-surface-muted font-black text-app-muted", className)}
    >
      {letter}
    </span>
  );
}

/** Copies a text; the button itself says it was done (no toast for what the screen already shows). */
export function CopyButton({ text, className }: { text: string; className?: string }) {
  const t = useTranslations("schools");
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setDone(false), 1600);
    return () => window.clearTimeout(timer);
  }, [done]);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => setDone(true));
      }}
      className={cn("inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-app-surface-muted/60 px-2.5 text-xs font-bold text-app-text", className)}
    >
      {done ? <Check size={13} weight="bold" /> : <Copy size={13} weight="bold" />}
      {done ? t("overview.copied") : t("overview.copy")}
    </button>
  );
}

/** A list's frame: rows on the surface with thin lines between; a head row on wide screens. */
export function Table({ head, children, columns }: { head: ReactNode; children: ReactNode; columns: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-app-border bg-app-surface">
      <div className={cn("hidden items-center gap-4 border-b border-app-border px-5 py-2.5 text-xs font-bold text-app-muted md:grid", columns)}>{head}</div>
      <div className="divide-y divide-app-border">{children}</div>
    </div>
  );
}

// ---------- drawings for empty lists (grey, in the theme's border colour: the list's own object) ----------

const art = "text-app-border";

/** A school building, its door shut. */
export function SchoolArt() {
  return (
    <svg width="96" height="84" viewBox="0 0 96 84" fill="none" aria-hidden className={art}>
      <path d="M8 76h80" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M14 76V34L48 14l34 20v42" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M40 76V54a8 8 0 0 1 16 0v22" stroke="currentColor" strokeWidth="3" />
      <path d="M48 6v8M48 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M24 44h8M64 44h8M24 58h8M64 58h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** A pupil's card with its lines still blank. */
export function CardArt() {
  return (
    <svg width="96" height="72" viewBox="0 0 96 72" fill="none" aria-hidden className={art}>
      <rect x="8" y="8" width="80" height="56" rx="8" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="3" />
      <circle cx="30" cy="30" r="8" stroke="currentColor" strokeWidth="3" />
      <path d="M46 26h30M46 38h22M20 52h56" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
    </svg>
  );
}

/** A blackboard on its easel. */
export function BoardArt() {
  return (
    <svg width="96" height="80" viewBox="0 0 96 80" fill="none" aria-hidden className={art}>
      <rect x="8" y="6" width="80" height="48" rx="5" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="3" />
      <path d="M20 22h34M20 34h22" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
      <path d="M32 54l-8 20M64 54l8 20M48 54v20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Two people, side by side. */
export function PeopleArt() {
  return (
    <svg width="96" height="72" viewBox="0 0 96 72" fill="none" aria-hidden className={art}>
      <circle cx="36" cy="24" r="12" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="3" />
      <path d="M12 64c0-13 10-22 24-22s24 9 24 22" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx="66" cy="28" r="9" stroke="currentColor" strokeWidth="3" />
      <path d="M68 44c10 1 16 8 16 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** A licence certificate with its seal. */
export function LicenceArt() {
  return (
    <svg width="88" height="80" viewBox="0 0 88 80" fill="none" aria-hidden className={art}>
      <rect x="8" y="6" width="72" height="52" rx="6" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="3" />
      <path d="M20 20h40M20 32h26" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
      <circle cx="62" cy="48" r="9" stroke="currentColor" strokeWidth="3" />
      <path d="M57 56l-3 16 8-5 8 5-3-16" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

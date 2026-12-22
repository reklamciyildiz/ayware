"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Chest } from "@/components/daily/DailyPath";
import { BackIcon, ChevronRightIcon } from "@/components/icons";
import { chestWaiting, dayKey, pathDone, stopDone, type DayPath } from "@/lib/daily";
import { t } from "@/lib/i18n";

/**
 * The days played, a month at a time (Selim, 7 December 2026: "bitirdiğim günlerin patikaları kaydedilse"): a finished
 * day shows its chest (shut and glowing if it was never opened), a day begun shows how far it got; a played day opens
 * its path. No streak and no count: a missed day is only a blank square.
 */
export function DailyHistory({ history }: { history: DayPath[] }) {
  const today = dayKey();
  const byDay = useMemo(() => new Map(history.map((p) => [p.day, p])), [history]);
  const now = new Date();
  const first = history.length ? history[history.length - 1].day : today;
  const [month, setMonth] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [fy, fm] = first.split("-").map(Number);
  const canBack = month.y * 12 + month.m > fy * 12 + (fm - 1);
  const canNext = month.y * 12 + month.m < now.getFullYear() * 12 + now.getMonth();
  const move = (by: number) => setMonth(({ y, m }) => ({ y: y + Math.floor((m + by) / 12), m: (((m + by) % 12) + 12) % 12 }));

  const days = new Date(month.y, month.m + 1, 0).getDate();
  // Monday first, as Turkish calendars.
  const lead = (new Date(month.y, month.m, 1).getDay() + 6) % 7;
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 5 + i).toLocaleDateString("tr-TR", { weekday: "short" }));
  const title = new Date(month.y, month.m, 1).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });

  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="flex-1 text-lg font-black">{t("daily.history")}</h2>
        <button type="button" onClick={() => move(-1)} disabled={!canBack} aria-label={t("daily.prevMonth")} className="press flex size-10 items-center justify-center rounded-xl bg-card disabled:opacity-30">
          <BackIcon size={20} />
        </button>
        <span className="min-w-28 text-center font-extrabold capitalize">{title}</span>
        <button type="button" onClick={() => move(1)} disabled={!canNext} aria-label={t("daily.nextMonth")} className="press flex size-10 items-center justify-center rounded-xl bg-card disabled:opacity-30">
          <ChevronRightIcon size={20} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1.5 rounded-2xl border border-line bg-card p-2.5">
        {weekdays.map((w) => (
          <span key={w} className="pb-1 text-center text-xs font-bold text-ink-soft">
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`l${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = dayKey(new Date(month.y, month.m, i + 1));
          const path = byDay.get(day);
          const label = <span className={`text-xs font-bold tabular-nums ${day === today ? "text-gold" : "text-ink-soft"}`}>{i + 1}</span>;
          if (!path) return <span key={day} className="flex aspect-square flex-col items-center justify-center rounded-xl">{label}</span>;
          const done = pathDone(path);
          return (
            <Link
              key={day}
              href={day === today ? "/daily" : `/daily/day?d=${day}`}
              className={`press flex aspect-square flex-col items-center justify-center rounded-xl ${done ? "bg-chosen" : "bg-tone"} ${day === today ? "ring-2 ring-gold" : ""}`}
            >
              {done ? (
                <Chest open={!!path.opened} size={24} glow={chestWaiting(path)} />
              ) : (
                <span className="text-[10px] font-extrabold tabular-nums">{`${path.stops.filter(stopDone).length}/${path.stops.length}`}</span>
              )}
              {label}
            </Link>
          );
        })}
      </div>
      {history.length === 0 && <p className="mt-2 text-sm text-ink-soft">{t("daily.historyEmpty")}</p>}
    </section>
  );
}

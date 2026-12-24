"use client";

import { StarIcon } from "@/components/icons";
import { dayText, durationText } from "@/components/parent/ParentParts";
import { localDay } from "@/lib/assignments";
import { t, type MessageKey } from "@/lib/i18n";
import { focusList, recentDays, shiftDay, timeTotals, weekStart, type ProgressSummary } from "@/lib/parent";

/**
 * What the child's page shows of its last save (lib/parent.ts): how it is going and its time in the app. Nothing is
 * made up: no time record says so, it isn't shown as zero.
 */

export function ChildSkeleton() {
  return (
    <div aria-hidden>
      <div className="flex items-center gap-3">
        <span className="size-13 rounded-full bg-tone" />
        <span>
          <span className="block h-5 w-24 rounded-md bg-tone" />
          <span className="mt-2 block h-3.5 w-40 rounded-md bg-tone opacity-70" />
        </span>
      </div>
      <span className="mt-8 block h-5 w-24 rounded-md bg-tone" />
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-24 rounded-2xl border border-line bg-card" />
        ))}
      </div>
      <span className="mt-2.5 block h-40 rounded-2xl border border-line bg-card" />
    </div>
  );
}

export function Tile({ value, label, icon }: { value: string; label: string; icon?: React.ReactNode }) {
  return (
    <div className="flex min-h-24 min-w-0 flex-col rounded-2xl border border-line bg-card p-3">
      <span className="mt-auto flex items-center gap-1.5 text-xl leading-tight font-black tabular-nums">
        {icon}
        {value}
      </span>
      <span className="mt-0.5 truncate text-sm font-bold text-ink-soft">{label}</span>
    </div>
  );
}

function focusName(focus: string): string {
  const key = `learn.focus.${focus}` as MessageKey;
  const text = t(key);
  return text === key ? t("learn.focus.general") : text;
}

export function ProgressPart({ summary, today = localDay() }: { summary: ProgressSummary; today?: string }) {
  const stuck = focusList(summary);
  // Four whole weeks, Monday first, this one last (its days still to come stay blank).
  const days = recentDays(summary, shiftDay(weekStart(today), 6), 28);
  const playedCount = days.filter((d) => d.played && d.day <= today).length;
  const weekdays = t("parent.weekdays").split(",");

  return (
    <section>
      <h2 className="mt-7 mb-2 text-lg font-black">{t("parent.progress")}</h2>
      <div className="grid grid-cols-3 gap-2.5">
        <Tile value={String(summary.stars)} label={t("parent.stars")} icon={<StarIcon size={20} />} />
        <Tile value={String(summary.lessonsDone)} label={t("parent.lessonsDone")} />
        <Tile value={summary.accuracy === null ? t("parent.none") : t("parent.percent", { n: summary.accuracy })} label={t("parent.accuracy")} />
      </div>

      <div className="mt-2.5 rounded-2xl border border-line bg-card px-3.5 py-3">
        <p className="font-extrabold">{t("parent.stuck")}</p>
        {stuck.length === 0 ? (
          <p className="mt-1 text-sm text-ink-soft">{t("parent.stuckNone")}</p>
        ) : (
          <ul className="mt-1">
            {stuck.slice(0, 5).map(({ focus, count }) => (
              <li key={focus} className="flex items-baseline justify-between gap-3 py-1">
                <span className="min-w-0 font-bold">{focusName(focus)}</span>
                <span className="shrink-0 text-sm text-ink-soft">{t("parent.stuckCount", { n: count })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-2.5 rounded-2xl border border-line bg-card px-3.5 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-extrabold">{t("parent.days")}</p>
          <p className="text-sm text-ink-soft">{t("parent.daysCount", { n: playedCount })}</p>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
          {weekdays.map((name) => (
            <span key={name} className="text-xs font-bold text-ink-soft">
              {name}
            </span>
          ))}
          {days.map(({ day, played }) => {
            const ahead = day > today;
            return (
              <span
                key={day}
                aria-label={ahead ? undefined : `${dayText(day)}: ${played ? t("parent.playedDay") : t("parent.notPlayedDay")}`}
                className={`flex aspect-square items-center justify-center rounded-lg text-xs font-bold tabular-nums ${
                  ahead ? "text-ink-soft/30" : played ? "bg-accent text-accent-ink" : "bg-tone text-ink-soft"
                } ${day === today ? "outline-2 outline-offset-1 outline-ink-soft" : ""}`}
              >
                {Number(day.slice(8))}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function TimePart({ summary, today = localDay() }: { summary: ProgressSummary; today?: string }) {
  const totals = timeTotals(summary, today);
  return (
    <section>
      <h2 className="mt-7 mb-2 text-lg font-black">{t("parent.time")}</h2>
      {totals ? (
        <>
          {/* Rows, not tiles: "1 sa 10 dk" doesn't fit a third of a phone on one line. */}
          <dl className="rounded-2xl border border-line bg-card px-3.5">
            {(
              [
                ["parent.today", totals.today],
                ["parent.week", totals.week],
                ["parent.total", totals.total],
              ] as const
            ).map(([label, seconds], i) => (
              <div key={label} className={`flex min-h-13 items-center justify-between gap-3 ${i ? "border-t border-line" : ""}`}>
                <dt className="font-bold text-ink-soft">{t(label)}</dt>
                <dd className="text-lg font-black whitespace-nowrap tabular-nums">{durationText(seconds)}</dd>
              </div>
            ))}
          </dl>
          {totals.since && <p className="mt-2 text-sm text-ink-soft">{t("parent.timeSince", { date: dayText(totals.since) })}</p>}
        </>
      ) : (
        <div className="rounded-2xl border border-line bg-card px-3.5 py-3">
          <p className="font-bold text-ink-soft">{t("parent.timeNone")}</p>
        </div>
      )}
    </section>
  );
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "@/lib/i18n";
import { Meter } from "@/components/ui";
import { fmtNumber, backend } from "../purchases/shared";
import { schoolPath } from "./shared";

/*
 * How the pupils are doing in Matemo (backend `schools/progress.ts`, which reads what `lib/progress-summary.ts` made
 * of the pupil's saved progress). A pupil's app saves it to the pupil's account; until it has saved once the pupil has
 * no summary and every figure here stays quiet. Nothing is judged: no scores against each other, no red; a count, the
 * days played, what the mistakes pointed at.
 */

export interface GameSummary {
  runs: number;
  stars: number;
  seconds: number;
}

export interface ProgressSummary {
  format: 1;
  grade: number | null;
  stars: number;
  lessonsDone: number;
  lessonsStarted: number;
  /** The finished lessons' ids; older saves have none. */
  lessonIds?: string[];
  accuracy: number | null;
  runs: number;
  seconds: number;
  games: Record<string, GameSummary>;
  focus: Record<string, number>;
  days: string[];
  lastActiveAt: number | null;
}

export interface PupilProgress {
  pupilId: string;
  savedAt: string;
  summary: ProgressSummary;
}

export const progressKey = (id: string) => ["schools", id, "progress"] as const;

/** Progress by pupil. An error (the panel runs ahead of the backend's migration) is "no progress yet", not a failure. */
export function useProgress(id: string) {
  return useQuery({
    queryKey: progressKey(id),
    queryFn: () => backend<{ pupils: PupilProgress[] }>("GET", `${schoolPath(id)}/progress`).then((r) => new Map(r.pupils.map((p) => [p.pupilId, p.summary]))),
    enabled: !!id,
    retry: false,
    staleTime: 30_000,
  });
}

// ---------- reading a summary ----------

const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The day `back` days before today, as the app writes days (the child's own calendar day). */
export function dayBack(back: number, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
  return dayKey(d);
}

/** Days played among the last `n` (today included). */
export function playedWithin(summary: ProgressSummary | undefined, n: number, now = new Date()): number {
  if (!summary) return 0;
  const from = dayBack(n - 1, now);
  return summary.days.filter((day) => day >= from).length;
}

/** The focus the mistakes pointed at most, if any. */
export function topFocus(summary: ProgressSummary | undefined): string | null {
  if (!summary) return null;
  const [top] = Object.entries(summary.focus).sort((a, b) => b[1] - a[1]);
  return top ? top[0] : null;
}

/** What the mistakes of a group of pupils pointed at, counted by pupil: `[focus, pupils]`, most first. */
export function focusAcross(summaries: (ProgressSummary | undefined)[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const s of summaries) for (const focus of Object.keys(s?.focus ?? {})) counts.set(focus, (counts.get(focus) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

/** Seconds as "45 sn", "12 dk", "1 sa 5 dk". */
export function fmtDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} sn`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} dk`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} sa ${rest} dk` : `${Math.floor(minutes / 60)} sa`;
}

/** Whether the summary says the pupil played at all. */
export const hasPlayed = (summary: ProgressSummary | undefined): summary is ProgressSummary =>
  !!summary && (summary.runs > 0 || summary.lessonsDone > 0 || summary.lessonsStarted > 0 || summary.stars > 0);

export function useFocusName() {
  const t = useTranslations("schools");
  return (focus: string) => {
    const key = `progress.focusNames.${focus}`;
    const text = t(key);
    return text.endsWith(key) ? t("progress.focusNames.general") : text;
  };
}

export function useGameName() {
  const t = useTranslations("schools");
  return (game: string) => {
    const key = `progress.gameNames.${game}`;
    const text = t(key);
    return text.endsWith(key) ? game : text;
  };
}

// ---------- a pupil's progress, in the side panel ----------

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 bg-app-surface px-4 py-3">
      <dt className="truncate text-xs font-bold text-app-muted">{label}</dt>
      <dd className="mt-1 truncate text-xl font-black leading-none tracking-tight text-app-text tabular-nums">{value}</dd>
      {note && <p className="mt-1 truncate text-xs text-app-muted">{note}</p>}
    </div>
  );
}

/** The last four weeks as a row of small squares, the oldest on the left; a played day is filled. */
function Weeks({ summary }: { summary: ProgressSummary }) {
  const t = useTranslations("schools");
  const played = new Set(summary.days);
  const days = Array.from({ length: 28 }, (_, i) => dayBack(27 - i));
  return (
    <div>
      <div className="grid grid-flow-col grid-rows-1 gap-1" style={{ gridTemplateColumns: "repeat(28, minmax(0, 1fr))" }} aria-label={t("progress.weeks")}>
        {days.map((day) => (
          <span
            key={day}
            title={day}
            className={`aspect-square rounded-[3px] ${played.has(day) ? "bg-brand" : "bg-app-surface-muted"}`}
          />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-app-muted">{t("progress.weeks")}</p>
    </div>
  );
}

export function PupilProgressView({ summary }: { summary: ProgressSummary | undefined }) {
  const t = useTranslations("schools");
  const focusName = useFocusName();
  const gameName = useGameName();

  if (!hasPlayed(summary)) {
    return (
      <div className="rounded-xl border border-app-border bg-app-surface px-4 py-3">
        <p className="text-sm font-bold text-app-text">{t("progress.none")}</p>
        <p className="mt-1 text-xs leading-relaxed text-app-muted">{t("progress.noneNote")}</p>
      </div>
    );
  }

  const week = playedWithin(summary, 7);
  const games = Object.entries(summary.games).sort((a, b) => b[1].runs - a[1].runs);
  const focus = Object.entries(summary.focus).sort((a, b) => b[1] - a[1]);
  const mostRuns = Math.max(1, ...games.map(([, g]) => g.runs));

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-app-border bg-app-border">
        <Figure label={t("progress.week")} value={t("progress.days", { n: week })} note={t("progress.ofSeven")} />
        <Figure label={t("progress.stars")} value={fmtNumber(summary.stars)} />
        <Figure
          label={t("progress.lessons")}
          value={fmtNumber(summary.lessonsDone)}
          note={[summary.accuracy !== null ? t("progress.accuracy", { n: summary.accuracy }) : "", summary.lessonsStarted > 0 ? t("progress.started", { n: summary.lessonsStarted }) : ""]
            .filter(Boolean)
            .join(" · ")}
        />
        <Figure label={t("progress.time")} value={fmtDuration(summary.seconds)} note={t("progress.runs", { n: summary.runs })} />
      </dl>

      <Weeks summary={summary} />

      {focus.length > 0 && (
        <section>
          <h3 className="mb-1 text-xs font-bold text-app-muted">{t("progress.focus")}</h3>
          <ul className="divide-y divide-app-border rounded-xl border border-app-border bg-app-surface">
            {focus.map(([key, n]) => (
              <li key={key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 truncate font-bold text-app-text">{focusName(key)}</span>
                <span className="shrink-0 text-xs text-app-muted tabular-nums">{t("progress.inLessons", { n })}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs leading-relaxed text-app-muted">{t("progress.focusNote")}</p>
        </section>
      )}

      {games.length > 0 && (
        <section>
          <h3 className="mb-1 text-xs font-bold text-app-muted">{t("progress.games")}</h3>
          <ul className="divide-y divide-app-border rounded-xl border border-app-border bg-app-surface">
            {games.map(([key, g]) => (
              <li key={key} className="px-4 py-2.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-bold text-app-text">{gameName(key)}</span>
                  <span className="shrink-0 text-xs text-app-muted tabular-nums">
                    {t("progress.runs", { n: g.runs })} · {fmtDuration(g.seconds)}
                  </span>
                </div>
                <Meter value={g.runs} max={mostRuns} className="mt-1.5 h-1" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

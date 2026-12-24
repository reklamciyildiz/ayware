"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AssignmentIcon, CheckIcon, ChevronRightIcon, LockIcon } from "@/components/icons";
import { assignmentRows, assignmentSummary, daysUntil, localDay, type AssignmentRow } from "@/lib/assignments";
import { useAssignments } from "@/lib/assignments-store";
import { t } from "@/lib/i18n";
import { canOpenLesson, useLessonOpen } from "@/lib/learn/access";
import { LESSONS } from "@/lib/learn/catalog";
import { openLesson, useLearn } from "@/lib/learn/progress";
import { premiumPath } from "@/lib/premium";
import { lessonTitle } from "./parts";

/**
 * The assignments of whoever plays here (lib/assignments-store.ts): a school pupil's from its teacher, a child's on a
 * parent's account from its parent (and its school's when linked). A short card on home and the one list on
 * `/learn/assignments`. Lessons the app doesn't know are skipped; a finished lesson is ticked from the child's own
 * progress (`mm.learn`). Playing without an account, none of it shows.
 */

/** The assignments as rows; null when there is no list here. */
function useRows(): { rows: AssignmentRow[]; view: ReturnType<typeof useAssignments> } | null {
  const view = useAssignments();
  const learn = useLearn();
  if (!view.shown) return null;
  const rows = assignmentRows(view.assignments, (id) => id in LESSONS, (id) => !!learn.lessons[id]?.done);
  return { rows, view };
}

export function dueText(dueOn: string | null, today: string): string {
  if (!dueOn) return t("assignments.noDue");
  const days = daysUntil(dueOn, today);
  // The server leaves out past ones; a list kept from days ago (no connection since) can still hold one.
  if (days < 0) return t("assignments.duePast");
  if (days === 0) return t("assignments.dueToday");
  if (days === 1) return t("assignments.dueTomorrow");
  const date = new Date(`${dueOn}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
  return t("assignments.dueOn", { date });
}

const isSoon = (dueOn: string | null, today: string) => dueOn !== null && daysUntil(dueOn, today) <= 1;

/** Home: how many lessons are left and the nearest last day. Nothing when there are no assignments. */
export function AssignmentsCard() {
  const found = useRows();
  const summary = found && assignmentSummary(found.rows);
  if (!summary) return null;
  const today = localDay();
  return (
    <Link href="/learn/assignments" className="press flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-2 pr-3">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[#0b3a6b] text-[#7dd3fc]">
        {summary.left === 0 ? <CheckIcon size={28} className="text-[#94f0d8]" /> : <AssignmentIcon size={28} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg leading-tight font-black">{t("assignments.title")}</span>
        <span className="mt-0.5 block truncate text-sm font-bold text-ink-soft">
          {summary.left === 0 ? (
            t("assignments.allDone")
          ) : (
            <>
              {t("assignments.left", { n: summary.left })}
              {summary.nextDue && (
                <>
                  {" · "}
                  <span className={isSoon(summary.nextDue, today) ? "text-gold" : undefined}>{dueText(summary.nextDue, today)}</span>
                </>
              )}
            </>
          )}
        </span>
      </span>
      <ChevronRightIcon size={20} className="shrink-0 text-ink-soft" />
    </Link>
  );
}

/** `/learn/assignments`: every assignment with its lessons, last day and the teacher's note. */
export function AssignmentList() {
  const found = useRows();
  const router = useRouter();
  const canOpen = useLessonOpen();
  const today = localDay();

  if (!found) return <Empty />;
  const { rows, view } = found;

  const status =
    view.status === "offline"
      ? view.readAt !== null
        ? t("assignments.offline")
        : t("assignments.notRead")
      : view.status === "loading" && view.readAt === null
        ? t("assignments.loading")
        : null;

  return (
    <>
      {status && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-3.5 py-2.5">
          <p className="text-sm font-bold text-ink-soft">{status}</p>
          {view.status === "offline" && (
            <button type="button" onClick={view.retry} className="press min-h-11 shrink-0 px-1 text-sm font-bold text-[#67e8f9]">
              {t("assignments.retry")}
            </button>
          )}
        </div>
      )}

      {rows.length === 0 && view.readAt !== null && <Empty />}

      <div className="flex flex-col gap-4">
        {rows.map((row) => (
          <section key={row.id} className="rounded-[20px] border border-line bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className={`font-black ${!row.done && isSoon(row.dueOn, today) ? "text-gold" : ""}`}>{dueText(row.dueOn, today)}</p>
              {row.done && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#94f0d8] px-2.5 py-0.5 text-sm font-extrabold text-[#082240]">
                  <CheckIcon size={14} />
                  {t("assignments.done")}
                </span>
              )}
            </div>

            {row.note && (
              <div className="mt-2.5 rounded-2xl bg-tone px-3 py-2.5">
                <p className="text-xs font-bold text-[#67e8f9]">{t(row.from === "parent" ? "assignments.parentNote" : "assignments.teacherNote")}</p>
                <p className="mt-0.5 leading-snug break-words whitespace-pre-line">{row.note}</p>
              </div>
            )}

            <ol className="mt-3 flex flex-col gap-2">
              {row.lessons.map((lesson, i) => {
                const locked = !lesson.done && !canOpen(lesson.id);
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!canOpenLesson(lesson.id)) return router.push(premiumPath("/learn/assignments"));
                        openLesson(lesson.id);
                        router.push(`/learn/lesson/${lesson.id}`);
                      }}
                      className="press flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-tone/40 px-3 py-2 text-left"
                    >
                      <span
                        className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 font-black ${
                          lesson.done ? "border-[#94f0d8] bg-[#94f0d8] text-[#082240]" : "border-[#3b6ea5] text-ink-soft"
                        }`}
                      >
                        {lesson.done ? <CheckIcon size={18} /> : locked ? <LockIcon size={16} /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block leading-tight font-bold">{lessonTitle(lesson.id)}</span>
                        {(lesson.done || locked) && (
                          <span className="block text-xs text-ink-soft">{lesson.done ? t("learn.lesson.done") : t("premium.locked")}</span>
                        )}
                      </span>
                      <ChevronRightIcon size={20} className="shrink-0 text-ink-soft" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}

function Empty() {
  return (
    <div className="flex flex-col items-center px-6 pt-10 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/home/explorer-forest.webp" alt="" className="h-40 w-auto" />
      <p className="mt-4 text-lg font-black">{t("assignments.empty")}</p>
    </div>
  );
}

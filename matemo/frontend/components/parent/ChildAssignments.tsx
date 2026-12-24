"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/Button";
import { CheckIcon } from "@/components/icons";
import { dueText } from "@/components/learn/Assignments";
import { lessonTitle } from "@/components/learn/parts";
import { dayText, LoadProblem } from "@/components/parent/ParentParts";
import { Dialog } from "@/components/Sheet";
import { daysUntil, localDay } from "@/lib/assignments";
import { t } from "@/lib/i18n";
import { assignmentLines, type AssignmentLine } from "@/lib/parent-assignments";
import { keptAssignments, removeAssignment, useChildAssignments } from "@/lib/parent-store";

/**
 * The child's assignments on its page (lib/parent-assignments.ts): what this account gave, each with what is finished
 * and a way to take it back, and, when the child is linked to its school, what the school gave (only seen). Giving one
 * is its own page (`/profile/account/child/assign`). The child sees both in Ödevlerim (components/learn/Assignments.tsx).
 */
export function AssignmentsPart({ uid, childId, grade }: { uid: string; childId: string; grade: number | null }) {
  const { status, assignments, retry, put } = useChildAssignments(uid, childId);
  const [removing, setRemoving] = useState<AssignmentLine | null>(null);
  const today = localDay();
  const lines = assignments ? assignmentLines(assignments, today) : null;
  const failed = status === "offline" || status === "error" || status === "missing";

  return (
    <section>
      <div className="mt-7 mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-black">{t("parent.assignments")}</h2>
        {grade !== null && (
          <Link
            href={`/profile/account/child/assign?id=${encodeURIComponent(childId)}`}
            className="press inline-flex min-h-11 shrink-0 items-center rounded-2xl bg-accent px-4 font-bold text-accent-ink"
          >
            {t("parent.give")}
          </Link>
        )}
      </div>

      {lines === null && status === "loading" && <span className="block h-20 rounded-2xl border border-line bg-card" aria-hidden />}
      {lines === null && failed && <LoadProblem status={status} onRetry={retry} />}

      {lines && (
        <>
          {lines.parent.length === 0 ? (
            <div className="rounded-2xl border border-line bg-card px-3.5 py-3">
              <p className="font-bold text-ink-soft">{grade === null ? t("parent.giveNoGrade") : t("parent.assignmentsNone")}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {lines.parent.map((line) => (
                <AssignmentCard key={line.id} line={line} today={today} onRemove={() => setRemoving(line)} />
              ))}
            </div>
          )}

          {lines.school.length > 0 && (
            <>
              <p className="mt-4 mb-2 font-extrabold text-ink-soft">{t("parent.fromSchool")}</p>
              <div className="flex flex-col gap-2.5">
                {lines.school.map((line) => (
                  <AssignmentCard key={line.id} line={line} today={today} />
                ))}
              </div>
            </>
          )}
          {failed && <LoadProblem status={status} onRetry={retry} quiet />}
        </>
      )}

      {removing && (
        <RemoveDialog
          childId={childId}
          line={removing}
          onClose={() => setRemoving(null)}
          onRemoved={() => {
            setRemoving(null);
            put(keptAssignments(childId));
          }}
        />
      )}
    </section>
  );
}

function AssignmentCard({ line, today, onRemove }: { line: AssignmentLine; today: string; onRemove?: () => void }) {
  return (
    <div className="rounded-2xl border border-line bg-card px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className={`min-w-0 font-extrabold ${line.late ? "text-gold" : ""}`}>
          {line.dueOn && daysUntil(line.dueOn, today) < 0 ? t("parent.duePast", { date: dayText(line.dueOn) }) : dueText(line.dueOn, today)}
        </p>
        {line.done ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#94f0d8] px-2.5 py-0.5 text-sm font-extrabold text-[#082240]">
            <CheckIcon size={14} />
            {t("assignments.done")}
          </span>
        ) : (
          <span className="shrink-0 text-sm font-bold text-ink-soft tabular-nums">
            {t("parent.doneOf", { done: line.doneCount, all: line.lessons.length })}
          </span>
        )}
      </div>
      {line.note && <p className="mt-1.5 text-sm leading-snug break-words whitespace-pre-line text-ink-soft">{line.note}</p>}
      <ul className="mt-2">
        {line.lessons.map((lesson) => (
          <li key={lesson.id} className="flex items-center gap-2.5 py-1">
            <span
              className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${
                lesson.done ? "border-[#94f0d8] bg-[#94f0d8] text-[#082240]" : "border-[#3b6ea5]"
              }`}
              aria-hidden
            >
              {lesson.done && <CheckIcon size={12} />}
            </span>
            <span className={`min-w-0 leading-tight ${lesson.done ? "text-ink-soft" : "font-bold"}`}>
              {lessonTitle(lesson.id)}
              <span className="sr-only"> ({lesson.done ? t("parent.lessonDone") : t("parent.lessonOpen")})</span>
            </span>
          </li>
        ))}
      </ul>
      {onRemove && (
        <button type="button" onClick={onRemove} className="press mt-1 min-h-11 text-sm font-bold text-ink-soft underline underline-offset-2">
          {t("parent.remove")}
        </button>
      )}
    </div>
  );
}

function RemoveDialog({ childId, line, onClose, onRemoved }: { childId: string; line: AssignmentLine; onClose: () => void; onRemoved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await removeAssignment(childId, line.id);
      onRemoved();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("parent.removeTitle")}
      actions={
        <>
          <Button disabled={busy} onClick={() => void confirm()}>
            {t("parent.removeConfirm")}
          </Button>
          <Button kind="quiet" onClick={onClose}>
            {t("gate.cancel")}
          </Button>
        </>
      }
    >
      <p>{t("parent.removeBody", { n: line.lessons.length })}</p>
      {failed && <p className="mt-2 text-sm font-bold text-[#fca5a5]">{t("parent.removeFailed")}</p>}
    </Dialog>
  );
}

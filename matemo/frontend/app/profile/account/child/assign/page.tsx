"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { CheckIcon } from "@/components/icons";
import { lessonTitle, topicText } from "@/components/learn/parts";
import { ChildFrame, childPage } from "@/components/parent/ChildFrame";
import { localDay } from "@/lib/assignments";
import { AywareError, type AywareChild } from "@/lib/ayware";
import { t, type MessageKey } from "@/lib/i18n";
import { goBack } from "@/lib/nav";
import { assignableTopics, assignmentBody, MAX_LESSONS, MAX_NOTE, type AssignmentProblem } from "@/lib/parent-assignments";
import { giveAssignment } from "@/lib/parent-store";

/**
 * Giving a child an assignment (`/profile/account/child/assign?id=`, from the child's page): lessons of the child's
 * grade, by topic as Öğren lists them, then an optional last day and note. The child finds it in Ödevlerim.
 */
export default function AssignPage() {
  return (
    <ChildFrame title={t("parent.giveTitle")}>
      {({ child, progress }) => <AssignForm child={child} finished={new Set(progress?.summary?.lessonIds ?? [])} />}
    </ChildFrame>
  );
}

/** `finished`: the lessons the child's last save has done, marked so the parent sees what is left (still pickable). */
function AssignForm({ child, finished }: { child: AywareChild; finished: Set<string> }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [dueOn, setDueOn] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AssignmentProblem | "offline" | "failed" | null>(null);
  const today = localDay();

  if (child.grade === null) {
    return (
      <div className="rounded-2xl border border-line bg-card px-4 py-5 text-center">
        <p className="font-extrabold">{t("parent.giveNoGrade")}</p>
      </div>
    );
  }
  const topics = assignableTopics(child.grade);
  const full = picked.length >= MAX_LESSONS;

  const toggle = (id: string) => {
    setProblem(null);
    setPicked((now) => (now.includes(id) ? now.filter((p) => p !== id) : now.length >= MAX_LESSONS ? now : [...now, id]));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const checked = assignmentBody({ lessons: picked, dueOn, note }, today);
    if (!checked.ok) return setProblem(checked.problem);
    setBusy(true);
    setProblem(null);
    try {
      await giveAssignment(child.id, checked.body);
      goBack(router, childPage(child.id));
    } catch (error) {
      const offline = (error instanceof AywareError && error.status === 0) || (typeof navigator !== "undefined" && !navigator.onLine);
      setProblem(offline ? "offline" : "failed");
      setBusy(false);
    }
  };

  const field = "mt-1.5 w-full rounded-2xl border border-line bg-tone px-4 text-lg font-bold text-ink outline-none focus:border-accent";

  return (
    <form onSubmit={(event) => void submit(event)}>
      <p className="font-bold text-ink-soft">{t("parent.giveLead", { name: child.name, grade: child.grade })}</p>

      {topics.map(({ topic, lessons }) => (
        <fieldset key={topic.id} className="mt-5">
          <legend className="mb-2 font-black">{topicText(topic.text, "title")}</legend>
          <div className="overflow-hidden rounded-2xl border border-line bg-card">
            {lessons.map((id, i) => {
              const on = picked.includes(id);
              return (
                <label
                  key={id}
                  className={`press flex min-h-14 cursor-pointer items-center gap-3 px-3.5 py-2.5 ${i ? "border-t border-line" : ""} ${
                    !on && full ? "opacity-50" : ""
                  }`}
                >
                  <input type="checkbox" className="sr-only" checked={on} disabled={!on && full} onChange={() => toggle(id)} />
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-lg border-2 ${
                      on ? "border-accent bg-accent text-accent-ink" : "border-[#3b6ea5]"
                    }`}
                    aria-hidden
                  >
                    {on && <CheckIcon size={16} />}
                  </span>
                  <span className="min-w-0 flex-1 leading-tight font-bold">{lessonTitle(id)}</span>
                  {finished.has(id) && <span className="shrink-0 text-sm font-bold text-ink-soft">{t("parent.giveFinished")}</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <label htmlFor="assign-due" className="mt-6 block font-black">
        {t("parent.giveDue")}
      </label>
      <input
        id="assign-due"
        type="date"
        min={today}
        value={dueOn}
        onChange={(e) => {
          setDueOn(e.target.value);
          setProblem(null);
        }}
        className={`${field} h-13 [color-scheme:dark]`}
      />

      <label htmlFor="assign-note" className="mt-4 block font-black">
        {t("parent.giveNote")}
      </label>
      <textarea
        id="assign-note"
        rows={3}
        maxLength={MAX_NOTE}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          setProblem(null);
        }}
        className={`${field} resize-none py-3 text-base`}
      />
      <p className="mt-1 text-right text-sm text-ink-soft tabular-nums">
        {note.trim().length}/{MAX_NOTE}
      </p>

      <div className="sticky bottom-0 -mx-4 mt-4 border-t border-line bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        {problem && (
          <p role="alert" className="mb-2 font-bold text-[#fca5a5]">
            {t(`parent.giveProblem.${problem}` as MessageKey, { n: MAX_LESSONS })}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy || picked.length === 0}>
          {busy ? t("parent.giveBusy") : picked.length ? t("parent.giveSubmitN", { n: picked.length }) : t("parent.giveSubmit")}
        </Button>
      </div>
    </form>
  );
}

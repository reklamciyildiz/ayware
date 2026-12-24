"use client";

import { Suspense, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DotsThree, Plus } from "@phosphor-icons/react";
import * as Popover from "@radix-ui/react-popover";
import { Select } from "@/components/Select";
import { Avatar, BoardArt, Meter } from "@/components/ui";
import { useTranslations } from "@/lib/i18n";
import lessonCatalog from "@/lib/matemo-lessons.json";
import { Empty, Modal, SidePanel, SkeletonRows, backend, field, fmtDate, primaryButton, secondaryButton } from "../../purchases/shared";
import { SchoolFrame, fmtDay, schoolPath, usePupils, useSchool, useSchoolErrorText, useSchoolId, type Pupil, type SchoolClass, type SchoolDetail } from "../shared";
import { useProgress, type ProgressSummary } from "../progress";

/*
 * Assignments: lessons given to a class or the whole school, by a day. The pupil's app shows them; here the team sees
 * how many have finished and who has not. "Finished" is read from the pupils' progress (the finished lessons' ids),
 * so a lesson done before the assignment counts too: nothing is checked against the day it was given.
 */

interface Assignment {
  id: string;
  classId: string | null;
  app: string;
  lessons: string[];
  dueOn: string | null;
  note: string | null;
  createdAt: string;
}

const key = (id: string) => ["schools", id, "assignments"] as const;

function useAssignments(id: string) {
  return useQuery({
    queryKey: key(id),
    queryFn: () => backend<{ assignments: Assignment[] }>("GET", `${schoolPath(id)}/assignments`).then((r) => r.assignments),
    enabled: !!id,
  });
}

const GRADES = Object.keys(lessonCatalog as Record<string, unknown>).map(Number).sort((a, b) => a - b);
const LESSONS = lessonCatalog as Record<string, { id: string; title: string }[]>;
const TITLES = new Map<string, string>(Object.values(LESSONS).flat().map((l) => [l.id, l.title]));
const lessonTitle = (id: string) => TITLES.get(id) ?? id;

/** `YYYY-MM-DD` of today, the child's calendar day. */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Who an assignment is for, and how far each got. */
function standing(a: Assignment, pupils: Pupil[], progress: Map<string, ProgressSummary> | undefined) {
  const scope = a.classId ? pupils.filter((p) => p.classId === a.classId) : pupils;
  const rows = scope.map((p) => {
    const done = new Set(progress?.get(p.id)?.lessonIds ?? []);
    const count = a.lessons.filter((l) => done.has(l)).length;
    return { pupil: p, count, finished: count === a.lessons.length };
  });
  return { rows, finished: rows.filter((r) => r.finished).length };
}

function AssignmentsPage() {
  const t = useTranslations("schools");
  const id = useSchoolId();
  const errorText = useSchoolErrorText();
  const queryClient = useQueryClient();
  const school = useSchool(id);
  const assignments = useAssignments(id);
  const pupils = usePupils(id);
  const progress = useProgress(id);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const d = school.data;
  const classes = d?.classes ?? [];
  const scopeName = (classId: string | null) => (classId ? (classes.find((c) => c.id === classId)?.name ?? "") : t("assignments.whole"));
  const refresh = () => void queryClient.invalidateQueries({ queryKey: key(id) });
  const day = today();

  const rows = useMemo(
    () => (assignments.data ?? []).map((a) => ({ a, ...standing(a, pupils.data ?? [], progress.data) })),
    [assignments.data, pupils.data, progress.data],
  );
  const open = rows.find((r) => r.a.id === selected) ?? null;

  return (
    <SchoolFrame
      tab="assignments"
      count={assignments.data?.length}
      actions={
        d && (
          <button type="button" onClick={() => setAdding(true)} className={primaryButton}>
            <Plus size={14} weight="bold" />
            {t("assignments.add")}
          </button>
        )
      }
    >
      {assignments.isPending || pupils.isPending || !d ? (
        <SkeletonRows />
      ) : assignments.error ? (
        <Empty title={errorText(assignments.error)} />
      ) : rows.length === 0 ? (
        <Empty art={<BoardArt />} title={t("assignments.none")} body={t("assignments.noneBody")} onArtClick={() => setAdding(true)} artLabel={t("assignments.add")} />
      ) : (
        <div className="divide-y divide-app-border overflow-hidden rounded-2xl border border-app-border bg-app-surface">
          {rows.map(({ a, rows: who, finished }) => {
            const overdue = a.dueOn !== null && a.dueOn < day && finished < who.length;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelected(a.id)}
                className={`block w-full cursor-pointer px-5 py-3.5 text-left ${selected === a.id ? "relative before:absolute before:inset-y-1.5 before:left-0 before:w-[2px] before:rounded-full before:bg-app-text/40 bg-app-surface-muted/50" : "hover:bg-app-surface-muted/25"}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="min-w-0 truncate text-sm font-bold text-app-text">
                    {a.lessons.slice(0, 2).map(lessonTitle).join(", ")}
                    {a.lessons.length > 2 && <span className="ml-1.5 text-app-muted">{t("assignments.more", { n: a.lessons.length - 2 })}</span>}
                  </p>
                  <p className="shrink-0 text-xs text-app-muted">
                    {scopeName(a.classId)} · {a.dueOn ? (overdue ? t("assignments.overdue") : t("assignments.due", { date: fmtDay(a.dueOn) })) : t("assignments.noDue")}
                  </p>
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  <Meter value={finished} max={Math.max(1, who.length)} className="flex-1" label={t("assignments.finished", { done: finished, total: who.length })} />
                  <span className="w-40 shrink-0 text-right text-xs text-app-muted tabular-nums">
                    {who.length === 0 ? t("assignments.noPupils") : t("assignments.finished", { done: finished, total: who.length })}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {progress.isError && rows.length > 0 && <p className="text-xs text-app-muted">{t("assignments.needsProgress")}</p>}

      {open && (
        <AssignmentPanel
          key={open.a.id}
          assignment={open.a}
          rows={open.rows}
          scope={scopeName(open.a.classId)}
          schoolId={id}
          onClose={() => setSelected(null)}
          onRemoved={() => {
            setSelected(null);
            refresh();
          }}
        />
      )}
      {adding && d && (
        <NewAssignmentModal
          school={d}
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            refresh();
          }}
        />
      )}
    </SchoolFrame>
  );
}

function AssignmentPanel({
  assignment: a,
  rows,
  scope,
  schoolId,
  onClose,
  onRemoved,
}: {
  assignment: Assignment;
  rows: { pupil: Pupil; count: number; finished: boolean }[];
  scope: string;
  schoolId: string;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = rows.filter((r) => !r.finished).sort((a, b) => b.count - a.count || a.pupil.name.localeCompare(b.pupil.name, "tr"));
  const done = rows.filter((r) => r.finished);

  const list = (title: string, items: typeof rows) => (
    <section>
      <h3 className="mb-1 text-xs font-bold text-app-muted">
        {title} <span className="tabular-nums">{items.length}</span>
      </h3>
      <ul className="divide-y divide-app-border rounded-xl border border-app-border bg-app-surface">
        {items.map(({ pupil, count }) => (
          <li key={pupil.id} className="flex items-center gap-3 px-3 py-2">
            <Avatar name={pupil.name} size={26} />
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-app-text">{pupil.name}</span>
            <span className="shrink-0 text-xs text-app-muted tabular-nums">{t("assignments.ofLessons", { done: count, total: a.lessons.length })}</span>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <SidePanel
      title={scope}
      onClose={onClose}
      menu={
        <Popover.Root>
          <Popover.Trigger asChild>
            <button type="button" aria-label={t("more")} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-app-muted hover:bg-app-surface-muted/40">
              <DotsThree size={18} weight="bold" />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="end" sideOffset={4} collisionPadding={8} className="z-[7000] w-48 rounded-xl border border-app-border bg-app-bg p-1 shadow-2xl">
              <Popover.Close asChild>
                <button type="button" onClick={() => setRemoving(true)} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-red-500 hover:bg-app-surface-muted/40">
                  {t("assignments.remove")}
                </button>
              </Popover.Close>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      }
    >
      <div className="space-y-5">
        <section>
          <h3 className="mb-1 text-xs font-bold text-app-muted">{t("assignments.lessons")}</h3>
          <ul className="divide-y divide-app-border rounded-xl border border-app-border bg-app-surface">
            {a.lessons.map((l) => (
              <li key={l} className="px-3 py-2 text-sm font-bold text-app-text">
                {lessonTitle(l)}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-app-muted">
            {a.dueOn ? t("assignments.due", { date: fmtDay(a.dueOn) }) : t("assignments.noDue")} · {t("assignments.createdOn")} {fmtDate(a.createdAt)}
          </p>
          {a.note && <p className="mt-1.5 text-sm leading-relaxed text-app-text">{a.note}</p>}
        </section>

        {rows.length === 0 ? (
          <p className="text-sm text-app-muted">{t("assignments.noPupils")}</p>
        ) : (
          <>
            {left.length > 0 ? list(t("assignments.notFinished"), left) : <p className="text-sm font-bold text-app-text">{t("assignments.everyone")}</p>}
            {done.length > 0 && list(t("assignments.finishedList"), done)}
            {done.length === 0 && <p className="text-xs text-app-muted">{t("assignments.nobody")}</p>}
          </>
        )}
      </div>

      {removing && (
        <Modal title={t("assignments.removeTitle")} onClose={() => setRemoving(false)}>
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-app-muted">{t("assignments.removeBody")}</p>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRemoving(false)} className={secondaryButton}>
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await backend<void>("DELETE", `${schoolPath(schoolId)}/assignments/${encodeURIComponent(a.id)}`);
                    onRemoved();
                  } catch (err) {
                    setError(errorText(err));
                    setBusy(false);
                  }
                }}
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-red-600 px-4 text-[13px] font-bold text-white disabled:opacity-40"
              >
                {t("assignments.remove")}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </SidePanel>
  );
}

function NewAssignmentModal({ school, onClose, onCreated }: { school: SchoolDetail; onClose: () => void; onCreated: () => void }) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const [classId, setClassId] = useState("");
  const [grade, setGrade] = useState(5);
  const [picked, setPicked] = useState<string[]>([]);
  const [dueOn, setDueOn] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const classGrade = (classes: SchoolClass[], id: string) => classes.find((c) => c.id === id)?.grade ?? null;
  const toggle = (lesson: string) => setPicked((now) => (now.includes(lesson) ? now.filter((l) => l !== lesson) : now.length >= 12 ? now : [...now, lesson]));

  return (
    <Modal title={t("assignments.add")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await backend("POST", `${schoolPath(school.school.id)}/assignments`, { classId: classId || null, lessons: picked, dueOn: dueOn || null, note: note.trim() || null });
            onCreated();
          } catch (err) {
            setError(errorText(err));
            setBusy(false);
          }
        }}
        className="space-y-3"
      >
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("assignments.scope")}</span>
          <Select
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              const g = classGrade(school.classes, e.target.value);
              if (g && GRADES.includes(g)) setGrade(g);
            }}
            className="w-full"
          >
            <option value="">{t("assignments.whole")}</option>
            {school.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </label>

        <div>
          <div className="mb-1 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-app-muted">{t("assignments.lessons")}</span>
            <Select value={String(grade)} onChange={(e) => setGrade(Number(e.target.value))} className="w-44" aria-label={t("assignments.gradeFilter")}>
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {t("assignments.grade", { n: g })}
                </option>
              ))}
            </Select>
          </div>
          <div className="max-h-56 overflow-y-auto rounded-xl border border-app-border">
            {(LESSONS[String(grade)] ?? []).map((l) => (
              <label key={l.id} className="flex cursor-pointer items-center gap-3 border-b border-app-border px-3 py-2 text-sm text-app-text last:border-b-0 hover:bg-app-surface-muted/25">
                <input type="checkbox" checked={picked.includes(l.id)} onChange={() => toggle(l.id)} className="h-4 w-4 accent-[#f2c14e]" />
                <span className="min-w-0 flex-1 truncate font-bold">{l.title}</span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs font-bold text-app-muted tabular-nums">
            {picked.length > 0 ? t("assignments.picked", { n: picked.length }) : t("assignments.pickAtLeastOne")}
            {picked.length > 0 && <span className="font-normal"> · {picked.map(lessonTitle).join(", ")}</span>}
          </p>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("assignments.dueOn")}</span>
          <input type="date" value={dueOn} min={today()} onChange={(e) => setDueOn(e.target.value)} className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("assignments.note")}</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={t("assignments.notePlaceholder")} className={field} />
        </label>

        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={busy || picked.length === 0} className={primaryButton}>
            {t("assignments.give")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AssignmentsPage />
    </Suspense>
  );
}

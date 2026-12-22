"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "@phosphor-icons/react";
import { Select } from "@/components/Select";
import { useTranslations } from "@/lib/i18n";
import { offerUndo } from "@/lib/undo";
import { BoardArt, Meter } from "@/components/ui";
import { Empty, Modal, Property, SidePanel, SkeletonRows, backend, field, fmtDate, primaryButton, secondaryButton } from "../../purchases/shared";
import { SchoolFrame, schoolKeys, schoolPath, useSchool, useSchoolErrorText, useSchoolId, type SchoolClass, type SchoolDetail } from "../shared";

/*
 * A school's classes: name, grade, how many pupils. A class opens in the side panel; removing one leaves its pupils
 * without a class (offered back, as everywhere in the panel).
 */

const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);

function ClassesPage() {
  const t = useTranslations("schools");
  const id = useSchoolId();
  const errorText = useSchoolErrorText();
  const queryClient = useQueryClient();
  const school = useSchool(id);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<SchoolClass | "new" | null>(null);

  const apply = (next: SchoolDetail) => {
    queryClient.setQueryData(schoolKeys.detail(id), next);
    void queryClient.invalidateQueries({ queryKey: ["schools", id, "pupils"] });
  };

  const d = school.data;
  const chosen = d?.classes.find((c) => c.id === selected) ?? null;

  const remove = async (c: SchoolClass) => {
    apply(await backend<SchoolDetail>("DELETE", `${schoolPath(id)}/classes/${c.id}`));
    setSelected(null);
    offerUndo(t("classes.removed", { name: c.name }), async () => {
      apply(await backend<SchoolDetail>("POST", `${schoolPath(id)}/classes`, { name: c.name, grade: c.grade }));
    });
  };

  return (
    <SchoolFrame
      tab="classes"
      count={d?.classes.length}
      actions={
        d && (
          <button type="button" onClick={() => setEditing("new")} className={primaryButton}>
            <Plus size={14} weight="bold" />
            {t("classes.add")}
          </button>
        )
      }
    >
      {school.isPending ? (
        <SkeletonRows rows={3} />
      ) : !d ? null : d.classes.length === 0 ? (
        <Empty art={<BoardArt />} title={t("classes.none")} onArtClick={() => setEditing("new")} artLabel={t("classes.add")} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-app-border bg-app-surface">
          <div className="hidden grid-cols-[minmax(0,1.2fr)_120px_minmax(0,1fr)_100px] gap-4 border-b border-app-border px-5 py-2.5 text-xs font-bold text-app-muted md:grid">
            <span>{t("classes.name")}</span>
            <span>{t("classes.grade")}</span>
            <span />
            <span className="text-right">{t("tabs.pupils")}</span>
          </div>
          <div className="divide-y divide-app-border">
            {d.classes.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelected(c.id)}
                className={`grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3 text-left md:grid-cols-[minmax(0,1.2fr)_120px_minmax(0,1fr)_100px] ${
                  selected === c.id ? "relative before:absolute before:inset-y-1.5 before:left-0 before:w-[2px] before:rounded-full before:bg-app-text/40 bg-app-surface-muted/50" : "hover:bg-app-surface-muted/25"
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-app-text">{c.name}</span>
                  <span className="block text-xs text-app-muted md:hidden">{c.grade ? t("classes.gradeN", { n: c.grade }) : ""}</span>
                </span>
                <span className="hidden text-[13px] text-app-muted md:block">{c.grade ? t("classes.gradeN", { n: c.grade }) : ""}</span>
                <span className="hidden md:block">
                  <Meter value={c.pupils} max={Math.max(1, ...d.classes.map((x) => x.pupils))} className="max-w-[240px]" />
                </span>
                <span className="text-right text-xs text-app-muted tabular-nums">{t("pupilsCount", { n: c.pupils })}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {chosen && (
        <SidePanel
          title={chosen.name}
          menu={
            <button type="button" onClick={() => setEditing(chosen)} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
              {t("edit")}
            </button>
          }
          onClose={() => setSelected(null)}
        >
          <div className="space-y-5">
            <dl>
              <Property label={t("classes.grade")}>{chosen.grade ? t("classes.gradeN", { n: chosen.grade }) : t("classes.noGrade")}</Property>
              <Property label={t("tabs.pupils")}>
                <Link href={`/school/pupils?id=${encodeURIComponent(id)}`} className="text-app-text underline underline-offset-2">
                  {t("pupilsCount", { n: chosen.pupils })}
                </Link>
              </Property>
              <Property label={t("classes.opened")}>{fmtDate(chosen.createdAt)}</Property>
            </dl>
            <button type="button" onClick={() => void remove(chosen).catch(() => undefined)} className="-ml-2 cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
              {t("classes.remove")}
            </button>
          </div>
        </SidePanel>
      )}

      {editing && d && (
        <ClassModal
          initial={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSave={async (body) => {
            apply(
              editing === "new"
                ? await backend<SchoolDetail>("POST", `${schoolPath(id)}/classes`, body)
                : await backend<SchoolDetail>("PUT", `${schoolPath(id)}/classes/${editing.id}`, body),
            );
            setEditing(null);
          }}
        />
      )}
      {school.isError && <p className="text-sm text-app-muted">{errorText(school.error)}</p>}
    </SchoolFrame>
  );
}

function ClassModal({
  initial,
  onClose,
  onSave,
}: {
  initial: SchoolClass | null;
  onClose: () => void;
  onSave: (body: { name: string; grade: number | null }) => Promise<void>;
}) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const [name, setName] = useState(initial?.name ?? "");
  const [grade, setGrade] = useState(initial?.grade ? String(initial.grade) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={initial ? t("edit") : t("classes.add")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await onSave({ name: name.trim(), grade: grade ? Number(grade) : null });
          } catch (err) {
            setError(errorText(err));
            setBusy(false);
          }
        }}
        className="space-y-3"
      >
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("classes.name")}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={t("classes.namePlaceholder")} className={field} autoFocus />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("classes.grade")}</span>
          <Select value={grade} onChange={(e) => setGrade(e.target.value)} className="w-full">
            <option value="">{t("classes.noGrade")}</option>
            {GRADES.map((g) => (
              <option key={g} value={String(g)}>
                {t("classes.gradeN", { n: g })}
              </option>
            ))}
          </Select>
        </label>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={busy || !name.trim()} className={primaryButton}>
            {t("save")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ClassesPage />
    </Suspense>
  );
}

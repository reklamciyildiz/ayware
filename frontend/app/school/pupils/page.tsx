"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DownloadSimple, DotsThree, MagnifyingGlass, Plus, Printer } from "@phosphor-icons/react";
import * as Popover from "@radix-ui/react-popover";
import { Select } from "@/components/Select";
import { Avatar, CardArt } from "@/components/ui";
import { useTranslations } from "@/lib/i18n";
import {
  Empty,
  Modal,
  Property,
  Section,
  SidePanel,
  SkeletonRows,
  backend,
  field,
  fmtDate,
  primaryButton,
  rowClass,
  secondaryButton,
} from "../../purchases/shared";
import {
  SchoolFrame,
  SeatsLine,
  fmtAgo,
  schoolKeys,
  schoolPath,
  usePupils,
  useSchool,
  useSchoolErrorText,
  useSchoolId,
  type Pupil,
  type PupilWithPassword,
  type SchoolClass,
  type SchoolDetail,
} from "../shared";
import { PupilProgressView, fmtDuration, playedWithin, topFocus, useFocusName, useProgress, type ProgressSummary } from "../progress";
import { appTime } from "@/lib/app-time";

/*
 * A school's pupils: filtered by class, opened in the side panel (`&pupil=`). Adding is pasting the class list, one
 * name a line; the accounts come back with their passwords once, as cards to print. A forgotten password is a new
 * one from the pupil's panel, with its new card.
 */

const ALL = "";
const NO_CLASS = "none";

function PupilsPage() {
  const t = useTranslations("schools");
  const id = useSchoolId();
  const router = useRouter();
  const errorText = useSchoolErrorText();
  const queryClient = useQueryClient();
  const school = useSchool(id);
  const [classFilter, setClassFilter] = useState(ALL);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [cards, setCards] = useState<PupilWithPassword[] | null>(null);

  useEffect(() => {
    const read = () => setSelected(new URLSearchParams(window.location.search).get("pupil"));
    read();
    // Links from the overview: a class (`&class=`) to look at, or the window for adding (`&add=1`, then dropped).
    const params = new URLSearchParams(window.location.search);
    if (params.get("class")) setClassFilter(params.get("class")!);
    if (params.get("add") === "1") {
      setAdding(true);
      router.replace(`/school/pupils?id=${encodeURIComponent(id)}`, { scroll: false });
    }
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const open = (pupil: string | null) => {
    setSelected(pupil);
    const q = new URLSearchParams({ id });
    if (pupil) q.set("pupil", pupil);
    router.replace(`/school/pupils?${q.toString()}`, { scroll: false });
  };

  const pupils = usePupils(id, classFilter);
  const progress = useProgress(id);
  const focusName = useFocusName();

  /** Pupils changed: the lists and the school's counts go stale. */
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["schools", id] });
    void queryClient.invalidateQueries({ queryKey: ["schools"], exact: true });
  };

  const d = school.data;
  const classes = d?.classes ?? [];
  const className = (classId: string | null) => (classId ? (classes.find((c) => c.id === classId)?.name ?? "") : "");
  const full = d ? d.seats > 0 && d.pupils >= d.seats : false;
  const download = () => {
    if (!d || !pupils.data) return;
    downloadReport(d, shown, progress.data, t, focusName);
  };
  const shown = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    return (pupils.data ?? []).filter((p) => !q || p.name.toLocaleLowerCase("tr-TR").includes(q) || p.username.includes(q));
  }, [pupils.data, search]);

  return (
    <SchoolFrame
      tab="pupils"
      count={d?.pupils}
      subtitle={d && d.seats > 0 ? <SeatsLine pupils={d.pupils} seats={d.seats} /> : undefined}
      actions={
        d && (
          <>
            {(pupils.data?.length ?? 0) > 0 && (
              <button type="button" onClick={download} className={secondaryButton}>
                <DownloadSimple size={14} weight="bold" />
                {t("progress.report")}
              </button>
            )}
            <button type="button" onClick={() => setAdding(true)} disabled={d.seats === 0 || full} className={primaryButton}>
              <Plus size={14} weight="bold" />
              {t("pupils.add")}
            </button>
          </>
        )
      }
    >
      {d && d.seats === 0 && (
        <p className="rounded-xl border border-app-border bg-app-surface px-4 py-3 text-sm text-app-muted">
          {d.role === "admin" ? t("pupils.noLicenceAdmin") : t("pupils.noLicence")}
        </p>
      )}
      {d && full && <p className="rounded-xl border border-app-border bg-app-surface px-4 py-3 text-sm text-app-muted">{t("pupils.full")}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative block w-full sm:w-72">
          <MagnifyingGlass size={15} weight="bold" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-app-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("pupils.search")} className={`${field} pl-9`} />
        </label>
        <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="w-48">
          <option value={ALL}>{t("pupils.allClasses")}</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value={NO_CLASS}>{t("pupils.noClass")}</option>
        </Select>
      </div>

      {pupils.isPending ? (
        <SkeletonRows />
      ) : pupils.error ? (
        <Empty title={errorText(pupils.error)} />
      ) : pupils.data.length === 0 ? (
        <Empty
          art={<CardArt />}
          title={classFilter ? t("pupils.noneInClass") : t("pupils.none")}
          onArtClick={!classFilter && d && d.seats > 0 && !full ? () => setAdding(true) : undefined}
          artLabel={t("pupils.add")}
        />
      ) : shown.length === 0 ? (
        <Empty title={t("list.noMatch")} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-app-border bg-app-surface">
          <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_90px_120px] gap-4 border-b border-app-border px-5 py-2.5 text-xs font-bold text-app-muted md:grid">
            <span>{t("pupils.nameColumn")}</span>
            <span>{t("pupils.username")}</span>
            <span>{t("pupils.class")}</span>
            <span>{t("progress.week")}</span>
            <span className="text-right">{t("pupils.lastSignIn")}</span>
          </div>
          <div className="divide-y divide-app-border">
            {shown.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => open(p.id)}
                className={`grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-2.5 text-left md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_90px_120px] ${
                  selected === p.id ? "relative before:absolute before:inset-y-1.5 before:left-0 before:w-[2px] before:rounded-full before:bg-app-text/40 bg-app-surface-muted/50" : "hover:bg-app-surface-muted/25"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={p.name} size={30} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-app-text">{p.name}</span>
                    <span className="block truncate text-xs text-app-muted md:hidden">{[p.username, className(p.classId)].filter(Boolean).join(" · ")}</span>
                  </span>
                </span>
                <span className="hidden truncate text-[13px] text-app-muted md:block">{p.username}</span>
                <span className="hidden truncate text-[13px] font-bold text-app-text md:block">{className(p.classId)}</span>
                <span className="hidden text-[13px] text-app-muted tabular-nums md:block">
                  {progress.data ? (progress.data.has(p.id) ? t("progress.days", { n: playedWithin(progress.data.get(p.id), 7) }) : "–") : ""}
                </span>
                <span className="text-right text-xs text-app-muted">{p.lastSignInAt ? fmtAgo(p.lastSignInAt) : t("pupils.neverSignedIn")}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {selected && d && (
        <PupilPanel
          key={selected}
          pupilId={selected}
          school={d}
          summary={progress.data?.get(selected)}
          onClose={() => open(null)}
          onChanged={refresh}
          onCards={setCards}
        />
      )}
      {adding && d && (
        <AddPupilsModal
          school={d}
          classId={classFilter && classFilter !== NO_CLASS ? classFilter : ""}
          onClose={() => setAdding(false)}
          onAdded={(added) => {
            setAdding(false);
            setCards(added);
            refresh();
          }}
        />
      )}
      {cards && d && <CardsModal school={d} pupils={cards} classes={classes} onClose={() => setCards(null)} />}
    </SchoolFrame>
  );
}

/** The list as a spreadsheet (`;`-separated and with a byte order mark, so Turkish Excel opens it right). */
function downloadReport(
  school: SchoolDetail,
  pupils: Pupil[],
  progress: Map<string, ProgressSummary> | undefined,
  t: (key: string, values?: Record<string, string | number>) => string,
  focusName: (focus: string) => string,
) {
  const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const head = ["name", "username", "class", "lastSignIn", "week", "stars", "lessons", "accuracy", "runs", "minutes", "appTime", "focus"].map((k) => t(`progress.csv.${k}`));
  const rows = pupils.map((p) => {
    const s = progress?.get(p.id);
    const focus = topFocus(s);
    const appTotal = appTime(s).total;
    return [
      p.name,
      p.username,
      school.classes.find((c) => c.id === p.classId)?.name ?? "",
      p.lastSignInAt ? p.lastSignInAt.slice(0, 10) : "",
      s ? playedWithin(s, 7) : "",
      s?.stars ?? "",
      s?.lessonsDone ?? "",
      s?.accuracy ?? "",
      s?.runs ?? "",
      s ? Math.round(s.seconds / 60) : "",
      appTotal === null ? t("progress.appTime.notYet") : fmtDuration(appTotal),
      focus ? focusName(focus) : "",
    ];
  });
  const text = [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${school.school.name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}-ilerleme.csv`;
  link.click();
  // Freed a moment later: Safari drops the download when the address goes in the same turn.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PupilPanel({
  pupilId,
  school,
  summary,
  onClose,
  onChanged,
  onCards,
}: {
  pupilId: string;
  school: SchoolDetail;
  summary: ProgressSummary | undefined;
  onClose: () => void;
  onChanged: () => void;
  onCards: (pupils: PupilWithPassword[]) => void;
}) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `${schoolPath(school.school.id)}/pupils/${encodeURIComponent(pupilId)}`;

  // The pupil is read from the lists already loaded; a link to one not in them reads all of them.
  const pupil = useQuery({
    queryKey: ["schools", school.school.id, "pupil", pupilId],
    queryFn: async () => {
      const cached = queryClient
        .getQueriesData<Pupil[]>({ queryKey: ["schools", school.school.id, "pupils"] })
        .flatMap(([, data]) => data ?? [])
        .find((p) => p.id === pupilId);
      if (cached) return cached;
      const all = await backend<{ pupils: Pupil[] }>("GET", `${schoolPath(school.school.id)}/pupils`);
      const found = all.pupils.find((p) => p.id === pupilId);
      if (!found) throw new Error("pupil_not_found");
      return found;
    },
  });

  const newPassword = async () => {
    setError(null);
    try {
      const next = await backend<PupilWithPassword>("POST", `${base}/password`);
      queryClient.setQueryData(["schools", school.school.id, "pupil", pupilId], next);
      onChanged();
      onCards([next]);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const p = pupil.data;
  const theClass = p?.classId ? school.classes.find((c) => c.id === p.classId) : null;
  return (
    <SidePanel
      title={p?.name ?? ""}
      menu={
        p && (
          <Popover.Root>
            <Popover.Trigger asChild>
              <button type="button" aria-label={t("more")} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-app-muted hover:bg-app-surface-muted/40">
                <DotsThree size={18} weight="bold" />
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="end"
                sideOffset={4}
                collisionPadding={8}
                className="z-[7000] w-48 rounded-xl border border-app-border bg-app-bg p-1 shadow-2xl"
              >
                <Popover.Close asChild>
                  <button type="button" onClick={() => setEditing(true)} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-app-text hover:bg-app-surface-muted/40">
                    {t("edit")}
                  </button>
                </Popover.Close>
                <Popover.Close asChild>
                  <button type="button" onClick={() => void newPassword()} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-app-text hover:bg-app-surface-muted/40">
                    {t("pupils.newPassword")}
                  </button>
                </Popover.Close>
                <Popover.Close asChild>
                  <button type="button" onClick={() => setRemoving(true)} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-red-500 hover:bg-app-surface-muted/40">
                    {t("pupils.remove")}
                  </button>
                </Popover.Close>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        )
      }
      onClose={onClose}
    >
      {pupil.isPending ? (
        <SkeletonRows rows={3} />
      ) : pupil.error ? (
        <p className="text-sm text-app-muted">{errorText(pupil.error)}</p>
      ) : p ? (
        <div className="space-y-5">
          <PupilProgressView summary={summary} />
          <dl>
            <Property label={t("pupils.username")}>{p.username}</Property>
            <Property label={t("pupils.class")}>{theClass?.name ?? t("pupils.noClass")}</Property>
            <Property label={t("pupils.lastSignIn")}>{p.lastSignInAt ? fmtDate(p.lastSignInAt, true) : t("pupils.neverSignedIn")}</Property>
            <Property label={t("pupils.passwordSet")}>{fmtDate(p.passwordSetAt)}</Property>
            <Property label={t("pupils.opened")}>{fmtDate(p.createdAt)}</Property>
          </dl>
          <p className="text-xs leading-relaxed text-app-muted">{t("pupils.passwordNote")}</p>
          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>
      ) : null}

      {editing && p && (
        <EditPupilModal
          pupil={p}
          classes={school.classes}
          onClose={() => setEditing(false)}
          onSave={async (body) => {
            const next = await backend<Pupil>("PUT", base, body);
            queryClient.setQueryData(["schools", school.school.id, "pupil", pupilId], next);
            onChanged();
            setEditing(false);
          }}
        />
      )}
      {removing && p && (
        <Modal title={t("pupils.removeTitle", { name: p.name })} onClose={() => setRemoving(false)}>
          <RemovePupil
            onCancel={() => setRemoving(false)}
            onRemove={async () => {
              await backend<void>("DELETE", base);
              onChanged();
              onClose();
            }}
          />
        </Modal>
      )}
    </SidePanel>
  );
}

function RemovePupil({ onCancel, onRemove }: { onCancel: () => void; onRemove: () => Promise<void> }) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-app-muted">{t("pupils.removeBody")}</p>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          {t("cancel")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await onRemove();
            } catch (err) {
              setError(errorText(err));
              setBusy(false);
            }
          }}
          className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-red-600 px-4 text-[13px] font-bold text-white disabled:opacity-40"
        >
          {t("pupils.remove")}
        </button>
      </div>
    </div>
  );
}

function EditPupilModal({
  pupil,
  classes,
  onClose,
  onSave,
}: {
  pupil: Pupil;
  classes: SchoolClass[];
  onClose: () => void;
  onSave: (body: { name: string; classId: string | null }) => Promise<void>;
}) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const [name, setName] = useState(pupil.name);
  const [classId, setClassId] = useState(pupil.classId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={t("edit")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await onSave({ name: name.trim(), classId: classId || null });
          } catch (err) {
            setError(errorText(err));
            setBusy(false);
          }
        }}
        className="space-y-3"
      >
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("pupils.shownName")}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("pupils.class")}</span>
          <ClassSelect classes={classes} value={classId} onChange={setClassId} />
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

function ClassSelect({ classes, value, onChange }: { classes: SchoolClass[]; value: string; onChange: (value: string) => void }) {
  const t = useTranslations("schools");
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} className="w-full">
      <option value="">{t("pupils.noClass")}</option>
      {classes.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </Select>
  );
}

/** Pasting the class list: one pupil a line. Only the first name and the surname's initial are kept. */
function AddPupilsModal({
  school,
  classId: initialClass,
  onClose,
  onAdded,
}: {
  school: SchoolDetail;
  classId: string;
  onClose: () => void;
  onAdded: (pupils: PupilWithPassword[]) => void;
}) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const [classId, setClassId] = useState(initialClass);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => /\p{L}/u.test(l));
  const left = Math.max(0, school.seats - school.pupils);

  return (
    <Modal title={t("pupils.add")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            const r = await backend<{ pupils: PupilWithPassword[] }>("POST", `${schoolPath(school.school.id)}/pupils`, {
              classId: classId || null,
              lines,
            });
            onAdded(r.pupils);
          } catch (err) {
            setError(errorText(err));
            setBusy(false);
          }
        }}
        className="space-y-3"
      >
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("pupils.class")}</span>
          <ClassSelect classes={school.classes} value={classId} onChange={setClassId} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("pupils.names")}</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            placeholder={t("pupils.namesPlaceholder")}
            className={`${field} resize-y leading-relaxed`}
          />
        </label>
        <p className="text-xs leading-relaxed text-app-muted">{t("pupils.namesNote")}</p>
        <p className="text-xs font-bold text-app-muted tabular-nums">
          {t("pupils.counting", { n: lines.length, left })}
        </p>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={busy || lines.length === 0 || lines.length > left} className={primaryButton}>
            {t("pupils.open", { n: lines.length })}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * The passwords, once: a list in the window and cards to print (one a pupil, cut along the lines). Only the cards are
 * printed (`.print-cards`, globals.css).
 */
function CardsModal({
  school,
  pupils,
  classes,
  onClose,
}: {
  school: SchoolDetail;
  pupils: PupilWithPassword[];
  classes: SchoolClass[];
  onClose: () => void;
}) {
  const t = useTranslations("schools");
  const className = (id: string | null) => (id ? (classes.find((c) => c.id === id)?.name ?? "") : "");
  return (
    <>
      <Modal title={t("cards.title", { n: pupils.length })} onClose={onClose}>
        <p className="mb-3 text-xs leading-relaxed text-app-muted">{t("cards.once")}</p>
        <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-app-border">
          {pupils.map((p) => (
            <div key={p.id} className="flex items-center gap-3 border-b border-app-border px-3 py-2 last:border-b-0">
              <span className="min-w-0 flex-1 truncate text-sm font-bold text-app-text">{p.name}</span>
              <span className="text-xs text-app-muted">{p.username}</span>
              <span className="w-20 text-right text-sm font-black tabular-nums text-app-text">{p.password}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("cards.done")}
          </button>
          <button type="button" onClick={() => window.print()} className={primaryButton}>
            <Printer size={14} weight="bold" />
            {t("cards.print")}
          </button>
        </div>
      </Modal>
      {createPortal(
        <div className="print-cards">
          {pupils.map((p) => (
            <div key={p.id} className="print-card">
              <p className="print-card-school">{school.school.name}</p>
              <p className="print-card-name">
                {p.name}
                {className(p.classId) && <span> · {className(p.classId)}</span>}
              </p>
              <dl>
                <dt>{t("cards.code")}</dt>
                <dd>{school.school.code}</dd>
                <dt>{t("cards.username")}</dt>
                <dd>{p.username}</dd>
                <dt>{t("cards.password")}</dt>
                <dd>{p.password}</dd>
              </dl>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PupilsPage />
    </Suspense>
  );
}

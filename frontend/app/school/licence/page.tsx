"use client";

import { Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "@phosphor-icons/react";
import { useTranslations } from "@/lib/i18n";
import { offerUndo } from "@/lib/undo";
import { LicenceArt } from "@/components/ui";
import { Empty, Modal, Property, Section, SkeletonRows, backend, field, fmtDate, primaryButton, secondaryButton } from "../../purchases/shared";
import { SchoolModal } from "../SchoolModal";
import { SchoolFrame, SeatsLine, fmtDay, schoolKeys, useSchool, useSchoolErrorText, useSchoolId, type Licence, type SchoolDetail } from "../shared";

/*
 * What Ayware sold the school (seats, days) and the school's own details. The school's team reads it; Ayware's admins
 * sell a licence, take one back, rename the school, give it a new code or close it.
 */

/** What a licence can open; the backend's list (`schools/admin.ts` → `LICENSABLE`). */
const LICENSABLE = [{ app: "matemo", entitlement: "premium" }] as const;

function LicencePage() {
  const t = useTranslations("schools");
  const id = useSchoolId();
  const router = useRouter();
  const errorText = useSchoolErrorText();
  const queryClient = useQueryClient();
  const school = useSchool(id);
  const [modal, setModal] = useState<"licence" | "school" | "code" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const d = school.data;
  const admin = d?.role === "admin";
  const adminBase = `/admin/schools/${encodeURIComponent(id)}`;
  const apply = (next: SchoolDetail) => {
    queryClient.setQueryData(schoolKeys.detail(id), next);
    void queryClient.invalidateQueries({ queryKey: schoolKeys.list(), exact: true });
  };

  const revoke = async (l: Licence) => {
    setError(null);
    try {
      apply(await backend<SchoolDetail>("DELETE", `${adminBase}/licences/${l.id}`));
      offerUndo(t("licence.revoked"), async () => {
        apply(
          await backend<SchoolDetail>("POST", `${adminBase}/licences`, {
            app: l.app,
            entitlement: l.entitlement,
            seats: l.seats,
            startsOn: l.startsOn,
            endsOn: l.endsOn,
            note: l.note,
          }),
        );
      });
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <SchoolFrame
      tab="licence"
      count={d?.licences.length}
      actions={
        admin && (
          <button type="button" onClick={() => setModal("licence")} className={primaryButton}>
            <Plus size={14} weight="bold" />
            {t("licence.add")}
          </button>
        )
      }
    >
      {error && <p className="text-sm text-red-500">{error}</p>}
      {school.isPending ? (
        <SkeletonRows rows={2} />
      ) : !d ? null : d.licences.length === 0 ? (
        <Empty art={<LicenceArt />} title={t("licence.none")} onArtClick={admin ? () => setModal("licence") : undefined} artLabel={t("licence.add")} />
      ) : (
        <div className="divide-y divide-app-border overflow-hidden rounded-2xl border border-app-border bg-app-surface">
            {d.licences.map((l) => (
              <div key={l.id} className={`flex items-center gap-3 px-5 py-3.5 ${l.active ? "" : "opacity-50"}`}>
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${l.active ? "bg-emerald-500" : "bg-app-border"}`} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-app-text">
                    {t(`licence.apps.${l.app}`)} · {t("licence.seats", { n: l.seats })}
                  </span>
                  <span className="block text-xs text-app-muted">
                    {[
                      t("licence.between", { from: fmtDay(l.startsOn), to: fmtDay(l.endsOn) }),
                      l.revokedAt ? t("licence.revokedOn", { date: fmtDate(l.revokedAt) }) : !l.active && t("licence.notActive"),
                      l.note,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {admin && !l.revokedAt && (
                  <button type="button" onClick={() => void revoke(l)} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
                    {t("licence.revoke")}
                  </button>
                )}
              </div>
            ))}
        </div>
      )}

      {d && (
        <Section
          title={t("licence.school")}
          actions={
            admin && (
              <button type="button" onClick={() => setModal("school")} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
                {t("edit")}
              </button>
            )
          }
        >
          <dl className="max-w-xl">
            <Property label={t("licence.name")}>{d.school.name}</Property>
            <Property label={t("licence.city")}>{d.school.city ?? "—"}</Property>
            <Property label={t("licence.code")}>
              <span className="font-black tracking-[0.12em] tabular-nums">{d.school.code}</span>
              {admin && (
                <button type="button" onClick={() => setModal("code")} className="ml-1.5 cursor-pointer rounded-lg px-1.5 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
                  {t("licence.newCode")}
                </button>
              )}
            </Property>
            <Property label={t("tabs.pupils")}>
              <SeatsLine pupils={d.pupils} seats={d.seats} />
            </Property>
            <Property label={t("licence.opened")}>{fmtDate(d.school.createdAt)}</Property>
          </dl>
          {admin && (
            <button type="button" onClick={() => setModal("delete")} className="-ml-2 mt-6 cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
              {t("licence.deleteSchool")}
            </button>
          )}
        </Section>
      )}

      {modal === "licence" && (
        <LicenceModal
          onClose={() => setModal(null)}
          onSave={async (body) => {
            apply(await backend<SchoolDetail>("POST", `${adminBase}/licences`, body));
            setModal(null);
          }}
        />
      )}
      {modal === "school" && d && (
        <SchoolModal
          title={t("edit")}
          initial={{ name: d.school.name, city: d.school.city ?? "" }}
          onClose={() => setModal(null)}
          onSave={async (body) => {
            apply(await backend<SchoolDetail>("PUT", adminBase, body));
            setModal(null);
          }}
        />
      )}
      {modal === "code" && (
        <Confirm
          title={t("licence.newCodeTitle")}
          body={t("licence.newCodeBody")}
          action={t("licence.newCode")}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            apply(await backend<SchoolDetail>("POST", `${adminBase}/code`));
            setModal(null);
          }}
        />
      )}
      {modal === "delete" && d && (
        <Confirm
          title={t("licence.deleteTitle", { name: d.school.name })}
          body={t("licence.deleteBody", { n: d.pupils })}
          action={t("licence.deleteSchool")}
          danger
          typeToConfirm={d.school.code}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            await backend<void>("DELETE", adminBase);
            void queryClient.invalidateQueries({ queryKey: schoolKeys.list(), exact: true });
            router.replace("/");
          }}
        />
      )}
    </SchoolFrame>
  );
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

function LicenceModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (body: { app: string; entitlement: string; seats: number; startsOn: string; endsOn: string; note: string | null }) => Promise<void>;
}) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const now = new Date();
  const [seats, setSeats] = useState("30");
  const [startsOn, setStartsOn] = useState(isoDay(now));
  const [endsOn, setEndsOn] = useState(isoDay(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate())));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const what = LICENSABLE[0];
  const n = Number(seats);

  return (
    <Modal title={t("licence.add")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await onSave({ app: what.app, entitlement: what.entitlement, seats: n, startsOn, endsOn, note: note.trim() || null });
          } catch (err) {
            setError(errorText(err));
            setBusy(false);
          }
        }}
        className="space-y-3"
      >
        <p className="text-sm font-bold text-app-text">{t(`licence.apps.${what.app}`)}</p>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("licence.seatsLabel")}</span>
          <input type="number" min={1} max={100000} value={seats} onChange={(e) => setSeats(e.target.value)} className={field} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-app-muted">{t("licence.startsOn")}</span>
            <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-app-muted">{t("licence.endsOn")}</span>
            <input type="date" value={endsOn} min={startsOn} onChange={(e) => setEndsOn(e.target.value)} className={field} />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("licence.note")}</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className={field} />
        </label>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={busy || !(Number.isInteger(n) && n >= 1) || !startsOn || !endsOn || endsOn < startsOn} className={primaryButton}>
            {t("licence.add")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Confirm({
  title,
  body,
  action,
  danger,
  typeToConfirm,
  onClose,
  onConfirm,
}: {
  title: string;
  body: string;
  action: string;
  danger?: boolean;
  /** Written by hand before the button opens (closing a school). */
  typeToConfirm?: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = !typeToConfirm || typed.trim().toUpperCase() === typeToConfirm;
  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-app-muted">{body}</p>
        {typeToConfirm && (
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-app-muted">{t("licence.typeCode", { code: typeToConfirm })}</span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} className={field} autoFocus />
          </label>
        )}
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("cancel")}
          </button>
          <button
            type="button"
            disabled={busy || !ready}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onConfirm();
              } catch (err) {
                setError(errorText(err));
                setBusy(false);
              }
            }}
            className={danger ? "inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-red-600 px-4 text-[13px] font-bold text-white disabled:opacity-40" : primaryButton}
          >
            {action}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LicencePage />
    </Suspense>
  );
}

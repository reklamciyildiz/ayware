"use client";

import { Suspense, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "@phosphor-icons/react";
import { Select } from "@/components/Select";
import { useTranslations } from "@/lib/i18n";
import { offerUndo } from "@/lib/undo";
import { Avatar, PeopleArt } from "@/components/ui";
import { Empty, Modal, Section, SkeletonRows, backend, field, fmtDate, primaryButton, secondaryButton } from "../../purchases/shared";
import { SchoolFrame, schoolKeys, schoolPath, useSchool, useSchoolErrorText, useSchoolId, type Member, type MemberRole, type SchoolDetail } from "../shared";

/*
 * Who runs the school in the panel. Managers add people by e-mail: someone who signed in to the panel once is added at
 * once, anyone else is invited and joins the first time they sign in with that e-mail (Speys, Google or Apple). A
 * school keeps at least one manager. Teachers see the team; changing it is the managers'.
 */

const ROLES: MemberRole[] = ["manager", "teacher"];

function TeamPage() {
  const t = useTranslations("schools");
  const id = useSchoolId();
  const errorText = useSchoolErrorText();
  const queryClient = useQueryClient();
  const school = useSchool(id);
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const d = school.data;
  const canManage = d?.role === "admin" || d?.role === "manager";
  const apply = (next: SchoolDetail) => {
    queryClient.setQueryData(schoolKeys.detail(id), next);
  };

  const run = async (work: () => Promise<void>) => {
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const removeMember = (m: Member) =>
    run(async () => {
      apply(await backend<SchoolDetail>("DELETE", `${schoolPath(id)}/members/${m.userId}`));
      if (m.email) {
        offerUndo(t("team.removed", { name: m.name ?? m.email }), async () => {
          apply(await backend<SchoolDetail>("POST", `${schoolPath(id)}/invites`, { email: m.email, role: m.role }));
        });
      }
    });

  return (
    <SchoolFrame
      tab="team"
      count={d?.members.length}
      actions={
        canManage && (
          <button type="button" onClick={() => setInviting(true)} className={primaryButton}>
            <UserPlus size={14} weight="bold" />
            {t("team.invite")}
          </button>
        )
      }
    >
      {error && <p className="text-sm text-red-500">{error}</p>}
      {school.isPending ? (
        <SkeletonRows rows={2} />
      ) : !d ? null : d.members.length === 0 ? (
        <Empty art={<PeopleArt />} title={t("team.none")} onArtClick={canManage ? () => setInviting(true) : undefined} artLabel={t("team.invite")} />
      ) : (
        <div className="divide-y divide-app-border overflow-hidden rounded-2xl border border-app-border bg-app-surface">
          {d.members.map((m) => (
            <div key={m.userId} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
              <Avatar name={m.name ?? m.email ?? ""} size={34} />
              <span className="min-w-0 flex-1 basis-40">
                <span className="block truncate text-sm font-bold text-app-text">
                  {m.name ?? m.email ?? ""}
                  {m.userId === d.me && <span className="ml-1.5 text-xs font-bold text-app-muted">{t("team.you")}</span>}
                </span>
                {m.name && m.email && <span className="block truncate text-xs text-app-muted">{m.email}</span>}
              </span>
              {canManage ? (
                <Select
                  value={m.role}
                  onChange={(e) =>
                    void run(async () => apply(await backend<SchoolDetail>("PUT", `${schoolPath(id)}/members/${m.userId}`, { role: e.target.value })))
                  }
                  className="w-36"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(`roles.${r}`)}
                    </option>
                  ))}
                </Select>
              ) : (
                <span className="text-xs font-bold text-app-muted">{t(`roles.${m.role}`)}</span>
              )}
              {canManage && (
                <button type="button" onClick={() => void removeMember(m)} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
                  {t("team.remove")}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {d && d.invites.length > 0 && (
        <Section title={t("team.invites")} count={d.invites.length}>
          <div className="divide-y divide-app-border overflow-hidden rounded-2xl border border-app-border bg-app-surface">
            {d.invites.map((i) => (
              <div key={i.id} className="flex items-center gap-3 px-5 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-app-text">{i.email}</span>
                  <span className="block text-xs text-app-muted">{t("team.invitedOn", { date: fmtDate(i.createdAt) })}</span>
                </span>
                <span className="text-xs font-bold text-app-muted">{t(`roles.${i.role}`)}</span>
                {canManage && (
                  <button
                    type="button"
                    onClick={() =>
                      void run(async () => {
                        apply(await backend<SchoolDetail>("DELETE", `${schoolPath(id)}/invites/${i.id}`));
                        offerUndo(t("team.inviteCancelled", { email: i.email }), async () => {
                          apply(await backend<SchoolDetail>("POST", `${schoolPath(id)}/invites`, { email: i.email, role: i.role }));
                        });
                      })
                    }
                    className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40"
                  >
                    {t("team.cancelInvite")}
                  </button>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {inviting && (
        <InviteModal
          onClose={() => setInviting(false)}
          onInvite={async (body) => {
            apply(await backend<SchoolDetail>("POST", `${schoolPath(id)}/invites`, body));
            setInviting(false);
          }}
        />
      )}
    </SchoolFrame>
  );
}

function InviteModal({ onClose, onInvite }: { onClose: () => void; onInvite: (body: { email: string; role: MemberRole }) => Promise<void> }) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MemberRole>("teacher");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={t("team.invite")} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await onInvite({ email: email.trim(), role });
          } catch (err) {
            setError(errorText(err));
            setBusy(false);
          }
        }}
        className="space-y-3"
      >
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("team.email")}</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} className={field} autoFocus />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("team.role")}</span>
          <Select value={role} onChange={(e) => setRole(e.target.value as MemberRole)} className="w-full">
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`roles.${r}`)}
              </option>
            ))}
          </Select>
        </label>
        <p className="text-xs leading-relaxed text-app-muted">{t("team.inviteNote")}</p>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={busy || !email.trim()} className={primaryButton}>
            {t("team.invite")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TeamPage />
    </Suspense>
  );
}

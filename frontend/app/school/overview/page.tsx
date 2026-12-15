"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { CaretRight, Plus } from "@phosphor-icons/react";
import { useTranslations } from "@/lib/i18n";
import { Avatar, BoardArt, CardArt, CopyButton, Meter, StatStrip, StatusLine } from "@/components/ui";
import { Empty, Section, SkeletonRows, fmtNumber, primaryButton } from "../../purchases/shared";
import {
  SchoolFrame,
  fmtAgo,
  fmtDay,
  licenceStanding,
  useSchool,
  useSchoolId,
  usePupils,
  useStandingText,
  type Licence,
  type SchoolDetail,
} from "../shared";
import { focusAcross, playedWithin, useFocusName, useProgress } from "../progress";

/**
 * A school at a glance, for its team and for Ayware's admins alike: how pupils get in (the code), what was sold and how
 * much of it is used, who came this week, how the classes fill, and who runs it. Everything is read from the school and
 * its pupils (the same lists the other pages use); nothing here is edited: each part leads to its own page.
 */

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function OverviewPage() {
  const t = useTranslations("schools");
  const id = useSchoolId();
  const school = useSchool(id);
  const pupils = usePupils(id);
  const progress = useProgress(id);
  const d = school.data;
  const list = pupils.data;
  const q = `?id=${encodeURIComponent(id)}`;

  const figures = useMemo(() => {
    if (!list) return null;
    const week = Date.now() - WEEK_MS;
    return {
      active: list.filter((p) => p.lastSignInAt && new Date(p.lastSignInAt).getTime() >= week).length,
      never: list.filter((p) => !p.lastSignInAt).length,
      recent: list
        .filter((p) => p.lastSignInAt)
        .sort((a, b) => new Date(b.lastSignInAt!).getTime() - new Date(a.lastSignInAt!).getTime())
        .slice(0, 6),
    };
  }, [list]);

  const admin = d?.role === "admin";
  const left = d ? Math.max(0, d.seats - d.pupils) : 0;
  const action = !d ? null : d.seats === 0 ? (
    admin && (
      <Link href={`/school/licence${q}`} className={primaryButton}>
        <Plus size={14} weight="bold" />
        {t("licence.add")}
      </Link>
    )
  ) : left > 0 ? (
    <Link href={`/school/pupils${q}&add=1`} className={primaryButton}>
      <Plus size={14} weight="bold" />
      {t("pupils.add")}
    </Link>
  ) : null;

  return (
    <SchoolFrame tab="overview" actions={action}>
      <Access school={d} />

      <StatStrip
        loading={!d || !figures}
        items={[
          { label: t("overview.stats.pupils"), value: fmtNumber(d?.pupils ?? 0), note: d && d.seats > 0 ? t("overview.stats.ofSeats", { n: fmtNumber(d.seats) }) : "" },
          { label: t("overview.stats.active"), value: fmtNumber(figures?.active ?? 0), note: d && d.pupils > 0 && figures ? t("overview.stats.percent", { n: Math.round((figures.active / d.pupils) * 100) }) : "" },
          { label: t("overview.stats.never"), value: fmtNumber(figures?.never ?? 0), note: "" },
          { label: t("overview.stats.classes"), value: fmtNumber(d?.classes.length ?? 0), note: "" },
        ]}
      />

      <div className="grid gap-10 pt-4 lg:grid-cols-2">
        <Classes school={d} />
        <div className="space-y-10">
          <Recent school={d} loading={pupils.isPending} recent={figures?.recent ?? []} />
          <Focus school={d} summaries={progress.data ? [...progress.data.values()] : []} />
          <Team school={d} />
        </div>
      </div>
    </SchoolFrame>
  );
}

/** The top frame: the licence and its seats on the left, the code the pupils sign in with on the right. */
function Access({ school: d }: { school: SchoolDetail | undefined }) {
  const t = useTranslations("schools");
  const standingText = useStandingText();
  if (!d) return <div className="h-40 rounded-2xl border border-app-border bg-app-surface" />;

  const active = d.licences.filter((l) => l.active);
  const running = active.length ? active.reduce((a, b) => (a.endsOn >= b.endsOn ? a : b)) : null;
  const last = d.licences.filter((l) => !l.revokedAt).sort((a, b) => b.endsOn.localeCompare(a.endsOn))[0];
  const standing = licenceStanding({ licenceEndsOn: running?.endsOn ?? null, expiredOn: !running && last ? last.endsOn : null });
  const left = Math.max(0, d.seats - d.pupils);
  const admin = d.role === "admin";

  return (
    <div className="grid overflow-hidden rounded-2xl border border-app-border bg-app-surface lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="min-w-0 p-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="text-xs font-bold text-app-muted">{t("overview.licence")}</p>
          <StatusLine tone={standing.tone}>{standingText(standing)}</StatusLine>
        </div>
        {d.seats > 0 && running ? (
          <>
            <p className="mt-3 text-[26px] font-black leading-none tracking-tight text-app-text tabular-nums">
              {fmtNumber(d.pupils)}
              <span className="text-app-muted"> / {fmtNumber(d.seats)}</span>
            </p>
            <Meter value={d.pupils} max={d.seats} className="mt-3" label={t("overview.seats")} />
            <p className="mt-2.5 text-xs text-app-muted">
              {left > 0 ? t("overview.seatsLeft", { n: fmtNumber(left) }) : t("overview.seatsFull")}
              {" · "}
              {t(`licence.apps.${running.app}`)}
              {" · "}
              {t("list.until", { date: fmtDay(running.endsOn) })}
            </p>
          </>
        ) : (
          <>
            <p className="mt-3 text-lg font-black tracking-tight text-app-text">{last ? t("overview.endedOn", { date: fmtDay(last.endsOn) }) : t("licence.none")}</p>
            <p className="mt-1.5 text-xs text-app-muted">{admin ? t("pupils.noLicenceAdmin") : t("pupils.noLicence")}</p>
          </>
        )}
        <LicenceMore licences={d.licences} id={d.school.id} admin={admin} />
      </div>
      <div className="min-w-0 border-t border-app-border p-5 lg:border-l lg:border-t-0 lg:p-6">
        <p className="text-xs font-bold text-app-muted">{t("overview.code")}</p>
        <p className="mt-3 break-all text-[32px] font-black leading-none tracking-[0.16em] text-app-text tabular-nums">{d.school.code}</p>
        <div className="mt-3.5 flex items-center gap-3">
          <CopyButton text={d.school.code} />
        </div>
        <p className="mt-3 text-xs text-app-muted">{t("overview.codeNote")}</p>
      </div>
    </div>
  );
}

/** The way to the licence page, under the seats. */
function LicenceMore({ licences, id, admin }: { licences: Licence[]; id: string; admin: boolean }) {
  const t = useTranslations("schools");
  if (licences.length === 0 && !admin) return null;
  return (
    <Link href={`/school/licence?id=${encodeURIComponent(id)}`} className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-app-text no-underline">
      {licences.length > 0 ? t("overview.licences", { n: licences.length }) : t("licence.add")}
      <CaretRight size={11} weight="bold" />
    </Link>
  );
}

function Classes({ school: d }: { school: SchoolDetail | undefined }) {
  const t = useTranslations("schools");
  const q = d ? `?id=${encodeURIComponent(d.school.id)}` : "";
  const noClass = d ? Math.max(0, d.pupils - d.classes.reduce((n, c) => n + c.pupils, 0)) : 0;
  const biggest = d ? Math.max(1, noClass, ...d.classes.map((c) => c.pupils)) : 1;
  return (
    <Section
      title={t("tabs.classes")}
      count={d?.classes.length}
      actions={
        d && d.classes.length > 0 && (
          <Link href={`/school/classes${q}`} className="text-xs font-bold text-app-muted no-underline">
            {t("overview.all")}
          </Link>
        )
      }
    >
      {!d ? (
        <SkeletonRows rows={3} />
      ) : d.classes.length === 0 ? (
        <Empty art={<BoardArt />} title={t("classes.none")} />
      ) : (
        <div>
          {d.classes.slice(0, 8).map((c) => (
            <Link
              key={c.id}
              href={`/school/pupils${q}&class=${c.id}`}
              className="flex items-center gap-3 rounded-lg px-1 py-2.5 text-app-text no-underline hover:bg-app-surface-muted/30 sm:px-3"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{c.name}</span>
                <Meter value={c.pupils} max={biggest} className="mt-1.5 h-1" />
              </span>
              <span className="w-20 text-right text-xs text-app-muted tabular-nums">{t("pupilsCount", { n: c.pupils })}</span>
            </Link>
          ))}
          {noClass > 0 && (
            <Link
              href={`/school/pupils${q}&class=none`}
              className="flex items-center gap-3 rounded-lg px-1 py-2.5 text-app-muted no-underline hover:bg-app-surface-muted/30 sm:px-3"
            >
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{t("pupils.noClass")}</span>
              <span className="w-20 text-right text-xs tabular-nums">{t("pupilsCount", { n: noClass })}</span>
            </Link>
          )}
        </div>
      )}
    </Section>
  );
}

function Recent({
  school: d,
  loading,
  recent,
}: {
  school: SchoolDetail | undefined;
  loading: boolean;
  recent: { id: string; name: string; classId: string | null; lastSignInAt: string | null }[];
}) {
  const t = useTranslations("schools");
  const q = d ? `?id=${encodeURIComponent(d.school.id)}` : "";
  return (
    <Section title={t("overview.recent")}>
      {loading || !d ? (
        <SkeletonRows rows={3} />
      ) : recent.length === 0 ? (
        <Empty art={<CardArt />} title={d.pupils === 0 ? t("pupils.none") : t("overview.nobodyYet")} />
      ) : (
        <div>
          {recent.map((p) => (
            <Link
              key={p.id}
              href={`/school/pupils${q}&pupil=${p.id}`}
              className="flex items-center gap-3 rounded-lg px-1 py-2 text-app-text no-underline hover:bg-app-surface-muted/30 sm:px-3"
            >
              <Avatar name={p.name} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{p.name}</span>
                <span className="block truncate text-xs text-app-muted">{d.classes.find((c) => c.id === p.classId)?.name ?? t("pupils.noClass")}</span>
              </span>
              <span className="text-xs text-app-muted">{p.lastSignInAt ? fmtAgo(p.lastSignInAt) : ""}</span>
            </Link>
          ))}
        </div>
      )}
    </Section>
  );
}

/** What the pupils' mistakes pointed at, across the school: how many pupils each topic came up for. */
function Focus({ school: d, summaries }: { school: SchoolDetail | undefined; summaries: Parameters<typeof playedWithin>[0][] }) {
  const t = useTranslations("schools");
  const focusName = useFocusName();
  const list = focusAcross(summaries).slice(0, 5);
  if (!d || list.length === 0) return null;
  const most = Math.max(1, list[0][1]);
  return (
    <Section title={t("progress.schoolFocus")}>
      <div>
        {list.map(([focus, pupils]) => (
          <div key={focus} className="flex items-center gap-3 px-1 py-2 sm:px-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-app-text">{focusName(focus)}</span>
              <Meter value={pupils} max={most} className="mt-1.5 h-1" />
            </span>
            <span className="w-24 text-right text-xs text-app-muted tabular-nums">{t("pupilsCount", { n: pupils })}</span>
          </div>
        ))}
      </div>
      <p className="px-1 pt-1.5 text-xs leading-relaxed text-app-muted sm:px-3">{t("progress.focusNote")}</p>
    </Section>
  );
}

function Team({ school: d }: { school: SchoolDetail | undefined }) {
  const t = useTranslations("schools");
  if (!d) return null;
  const q = `?id=${encodeURIComponent(d.school.id)}`;
  const people = [...d.members].sort((a, b) => (a.role === b.role ? 0 : a.role === "manager" ? -1 : 1));
  return (
    <Section
      title={t("tabs.team")}
      count={d.members.length + d.invites.length}
      actions={
        <Link href={`/school/team${q}`} className="text-xs font-bold text-app-muted no-underline">
          {t("overview.all")}
        </Link>
      }
    >
      {people.length === 0 && d.invites.length === 0 ? (
        <p className="px-1 py-4 text-sm font-bold text-app-muted sm:px-3">{t("team.none")}</p>
      ) : (
        <div>
          {people.slice(0, 4).map((m) => (
            <div key={m.userId} className="flex items-center gap-3 px-1 py-2 sm:px-3">
              <Avatar name={m.name ?? m.email ?? ""} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-app-text">{m.name ?? m.email}</span>
                {m.name && m.email && <span className="block truncate text-xs text-app-muted">{m.email}</span>}
              </span>
              <span className="text-xs font-bold text-app-muted">{t(`roles.${m.role}`)}</span>
            </div>
          ))}
          {d.invites.length > 0 && <p className="px-1 pt-1.5 text-xs text-app-muted sm:px-3">{t("overview.invited", { n: d.invites.length })}</p>}
        </div>
      )}
    </Section>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <OverviewPage />
    </Suspense>
  );
}

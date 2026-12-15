"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CaretRight, CheckCircle, Plus } from "@phosphor-icons/react";
import { loadMe, useAccount } from "@/lib/account";
import { useTranslations } from "@/lib/i18n";
import { PageHeader, SchoolArt, StatStrip, StatusLine, type Tone } from "@/components/ui";
import { Empty, Section, SkeletonRows, appQuery, fmtNumber, primaryButton, useApps, useErrorText } from "./purchases/shared";
import { useNewSchool } from "./school/SchoolModal";
import { fmtDay, licenceStanding, useSchoolErrorText, useSchools, type SchoolSummary } from "./school/shared";

/**
 * The panel's first page. Ayware's admins: the sales at a glance (schools, seats, pupils, who signed in this week), the
 * schools that need a look (a licence ending or ended, none sold yet, seats nearly used up) and the apps that sell. A
 * school's team has no dashboard: with one school they go straight into it, with several they pick one (`/schools`).
 */
export default function HomePage() {
  const account = useAccount();
  const router = useRouter();
  const me = useQuery({ queryKey: ["me", account.user?.uid], queryFn: loadMe, enabled: !!account.user, staleTime: 60_000 });
  const admin = !!me.data?.admin;
  const schools = useSchools(!!me.data && !admin);

  useEffect(() => {
    if (!me.data || admin || !schools.data) return;
    router.replace(schools.data.length === 1 ? `/school/overview?id=${encodeURIComponent(schools.data[0].id)}` : "/schools");
  }, [me.data, admin, schools.data, router]);

  return admin ? <Dashboard /> : null;
}

type Attention = { school: SchoolSummary; tone: Tone; text: string; rank: number };

/** A seat count this full is worth a word before it runs out. */
const NEARLY_FULL = 0.9;

function useAttention(list: SchoolSummary[]): Attention[] {
  const t = useTranslations("dashboard");
  return useMemo(() => {
    const out: Attention[] = [];
    for (const school of list) {
      const standing = licenceStanding(school);
      if (standing.kind === "expired") {
        out.push({ school, tone: "quiet", rank: 0, text: t("reasons.expired", { date: fmtDay(school.expiredOn!) }) });
      } else if (standing.kind === "ending") {
        const days = standing.days ?? 0;
        out.push({ school, tone: "warn", rank: 1 + days / 1000, text: days === 0 ? t("reasons.endsToday") : t("reasons.ending", { n: days }) });
      } else if (standing.kind === "none") {
        out.push({ school, tone: "quiet", rank: 2, text: t("reasons.none") });
      } else if (school.seats > 0 && school.pupils >= school.seats) {
        out.push({ school, tone: "warn", rank: 3, text: t("reasons.full") });
      } else if (school.seats > 0 && school.pupils / school.seats >= NEARLY_FULL) {
        out.push({ school, tone: "warn", rank: 4, text: t("reasons.nearlyFull", { n: Math.round((school.pupils / school.seats) * 100) }) });
      }
    }
    return out.sort((a, b) => a.rank - b.rank);
  }, [list, t]);
}

function Dashboard() {
  const t = useTranslations("dashboard");
  const panel = useTranslations("panel");
  const schoolsT = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const schools = useSchools();
  const newSchool = useNewSchool();
  const list = schools.data ?? [];
  const attention = useAttention(list);

  const totals = useMemo(() => {
    const sum = (pick: (s: SchoolSummary) => number) => list.reduce((n, s) => n + pick(s), 0);
    const seats = sum((s) => s.seats);
    const pupils = sum((s) => s.pupils);
    return {
      seats,
      pupils,
      active: sum((s) => s.activePupils),
      licensed: list.filter((s) => s.seats > 0).length,
      used: sum((s) => (s.seats > 0 ? Math.min(s.pupils, s.seats) : 0)),
    };
  }, [list]);
  const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

  return (
    <>
      <PageHeader
        title={panel("nav.overview")}
        actions={
          <button type="button" onClick={newSchool.start} className={primaryButton}>
            <Plus size={14} weight="bold" />
            {schoolsT("list.new")}
          </button>
        }
      />

      {schools.isError ? (
        <Empty title={errorText(schools.error)} />
      ) : schools.data?.length === 0 ? (
        <Empty art={<SchoolArt />} title={schoolsT("list.none")} onArtClick={newSchool.start} artLabel={schoolsT("list.new")} />
      ) : (
        <StatStrip
          loading={schools.isPending}
          items={[
            { label: t("stats.schools"), value: fmtNumber(list.length), note: t("stats.licensed", { n: totals.licensed }) },
            { label: t("stats.seats"), value: fmtNumber(totals.seats), note: totals.seats > 0 ? t("stats.used", { n: percent(totals.used, totals.seats) }) : "" },
            { label: t("stats.pupils"), value: fmtNumber(totals.pupils), note: list.length > 0 ? t("stats.perSchool", { n: Math.round(totals.pupils / list.length) }) : "" },
            { label: t("stats.active"), value: fmtNumber(totals.active), note: totals.pupils > 0 ? t("stats.ofPupils", { n: percent(totals.active, totals.pupils) }) : "" },
          ]}
        />
      )}

      <div className={`mt-10 ${schools.data?.length === 0 ? "" : "grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]"}`}>
        {schools.data && schools.data.length > 0 && (
          <Section title={t("attention.title")} count={attention.length}>
            {attention.length === 0 ? (
              <div className="flex items-center gap-2 px-1 py-6 text-sm font-bold text-app-muted">
                <CheckCircle size={18} weight="regular" />
                {t("attention.none")}
              </div>
            ) : (
              <div className="divide-y divide-app-border">
                {attention.map((a) => (
                  <Link
                    key={a.school.id}
                    href={`/school/overview?id=${encodeURIComponent(a.school.id)}`}
                    className="flex items-center gap-3 px-1 py-3 text-app-text no-underline hover:bg-app-surface-muted/30 sm:px-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-black">{a.school.name}</span>
                      <span className="block truncate text-xs text-app-muted">{a.school.city ?? " "}</span>
                    </span>
                    <StatusLine tone={a.tone}>{a.text}</StatusLine>
                    <CaretRight size={13} weight="bold" className="shrink-0 text-app-muted" />
                  </Link>
                ))}
              </div>
            )}
          </Section>
        )}
        {schools.isPending && (
          <Section title={t("attention.title")}>
            <SkeletonRows rows={3} />
          </Section>
        )}
        <Apps />
      </div>

      {newSchool.modal}
    </>
  );
}

function Apps() {
  const t = useTranslations("appPurchases");
  const panel = useTranslations("panel");
  const errorText = useErrorText();
  const apps = useApps();
  return (
    <Section title={panel("nav.apps")} count={apps.data?.length}>
      {apps.isPending ? (
        <SkeletonRows rows={2} />
      ) : apps.isError ? (
        <Empty title={errorText(apps.error)} />
      ) : apps.data.length === 0 ? (
        <Empty title={t("noApps")} />
      ) : (
        <div className="divide-y divide-app-border">
          {apps.data.map((app) => (
            <Link
              key={app.id}
              href={`/purchases/overview${appQuery({ appId: app.id })}`}
              className="flex items-center gap-3 px-1 py-3 text-app-text no-underline hover:bg-app-surface-muted/30 sm:px-3"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-black">{app.name}</span>
                <span className="block truncate text-xs text-app-muted">{app.playConfigured ? panel("playConnected") : t("playNotConfigured")}</span>
              </span>
              <CaretRight size={13} weight="bold" className="shrink-0 text-app-muted" />
            </Link>
          ))}
        </div>
      )}
    </Section>
  );
}

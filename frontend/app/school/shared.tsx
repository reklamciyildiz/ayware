"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AywareError } from "@/lib/ayware";
import { useSchoolView } from "@/lib/view";
import { useTranslations } from "@/lib/i18n";
import { PageHeader, type Tone } from "@/components/ui";
import { backend, Empty } from "../purchases/shared";

/*
 * Schools (backend `schools/`): an institution Ayware sells to, its licence, its team, its classes and its pupils'
 * accounts (14 December 2026, Selim: "Ayware'in ayrı panelini yap"). Ayware's admins see every school; a school's
 * manager and teachers only theirs, and the panel opens for them too.
 *
 * Pages, all `?id=<school>`: `/school/overview`, `/school/pupils` (pupil `&pupil=`), `/school/assignments`, `/school/classes`, `/school/team`,
 * `/school/licence`. The list of schools is `/schools`; the navigation (sidebar, bottom bar) is `components/Shell.tsx`.
 */

// ---------- the backend's answers (backend/schools/model.ts, pupils.ts) ----------

export type MemberRole = "manager" | "teacher";
export type SchoolRole = "admin" | MemberRole;

export interface SchoolInfo {
  id: string;
  name: string;
  code: string;
  city: string | null;
  createdAt: string;
}

export interface Licence {
  id: string;
  app: string;
  entitlement: string;
  seats: number;
  startsOn: string;
  endsOn: string;
  note: string | null;
  createdAt: string;
  revokedAt: string | null;
  active: boolean;
}

export interface Member {
  userId: string;
  name: string | null;
  email: string | null;
  role: MemberRole;
  createdAt: string;
}

export interface Invite {
  id: string;
  email: string;
  role: MemberRole;
  createdAt: string;
}

export interface SchoolClass {
  id: string;
  name: string;
  grade: number | null;
  pupils: number;
  createdAt: string;
}

export interface SchoolSummary extends SchoolInfo {
  role: SchoolRole;
  pupils: number;
  seats: number;
  licenceEndsOn: string | null;
  /** The day the licence that ran out last ended; null while one is open or none ever was. */
  expiredOn: string | null;
  /** Pupils who signed in during the last seven days. */
  activePupils: number;
}

export interface SchoolDetail {
  school: SchoolInfo;
  role: SchoolRole;
  me: string;
  pupils: number;
  seats: number;
  licences: Licence[];
  classes: SchoolClass[];
  members: Member[];
  invites: Invite[];
}

export interface Pupil {
  id: string;
  name: string;
  username: string;
  classId: string | null;
  createdAt: string;
  passwordSetAt: string;
  lastSignInAt: string | null;
}

export interface PupilWithPassword extends Pupil {
  password: string;
}

// ---------- reading ----------

export const schoolKeys = {
  list: () => ["schools"] as const,
  detail: (id: string) => ["schools", id] as const,
  pupils: (id: string, classId: string) => ["schools", id, "pupils", classId] as const,
};

export function useSchoolId(): string {
  return useSearchParams().get("id") ?? "";
}

export function useSchools(enabled = true) {
  return useQuery({
    queryKey: schoolKeys.list(),
    queryFn: () => backend<{ schools: SchoolSummary[] }>("GET", "/schools").then((r) => r.schools),
    enabled,
    staleTime: 30_000,
  });
}

export function useSchool(id: string) {
  const asTeam = useSchoolView();
  return useQuery({
    queryKey: schoolKeys.detail(id),
    queryFn: () => backend<SchoolDetail>("GET", `/schools/${encodeURIComponent(id)}`),
    enabled: !!id,
    // "Kurum olarak gör": an admin is shown the school as its manager sees it.
    select: (detail) => (asTeam && detail.role === "admin" ? { ...detail, role: "manager" as const } : detail),
  });
}

export const schoolPath = (id: string) => `/schools/${encodeURIComponent(id)}`;

/** A school's pupils; `classFilter` is a class id, `none` for those without one, empty for all. */
export function usePupils(id: string, classFilter = "") {
  return useQuery({
    queryKey: schoolKeys.pupils(id, classFilter),
    queryFn: () =>
      backend<{ pupils: Pupil[] }>("GET", `${schoolPath(id)}/pupils${classFilter ? `?class=${encodeURIComponent(classFilter)}` : ""}`).then((r) => r.pupils),
    enabled: !!id,
  });
}

/** An error's text: the schools' codes first, then the purchases' (shared ones: `not_admin`, `unreachable`). */
export function useSchoolErrorText() {
  const t = useTranslations("schools");
  const purchases = useTranslations("appPurchases");
  return (error: unknown): string => {
    const code = error instanceof AywareError ? error.code : error instanceof Error ? error.message : String(error);
    for (const tr of [t, purchases]) {
      const key = `errors.${code}`;
      const text = tr(key);
      if (!text.endsWith(key)) return text;
    }
    return purchases("errors.generic", { code });
  };
}

/** `2027-06-30` → "30 Haziran 2027". */
export const fmtDay = (day: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${day}T12:00:00`));

// ---------- a licence's standing ----------

export type LicenceKind = "active" | "ending" | "expired" | "none";

/** A licence running out within this many days is "ending". */
export const ENDING_DAYS = 30;

const MS_DAY = 24 * 60 * 60 * 1000;

/** Whole days from today to a `YYYY-MM-DD` day (the day itself counts: 0 is "today is the last day"). */
export function daysUntil(day: string): number {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = day.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - todayUtc) / MS_DAY);
}

export interface LicenceStanding {
  kind: LicenceKind;
  tone: Tone;
  /** Days left while open; days since while expired. */
  days: number | null;
}

export function licenceStanding(s: Pick<SchoolSummary, "licenceEndsOn" | "expiredOn">): LicenceStanding {
  if (s.licenceEndsOn) {
    const days = daysUntil(s.licenceEndsOn);
    return days <= ENDING_DAYS ? { kind: "ending", tone: "warn", days } : { kind: "active", tone: "good", days };
  }
  if (s.expiredOn) return { kind: "expired", tone: "quiet", days: -daysUntil(s.expiredOn) };
  return { kind: "none", tone: "quiet", days: null };
}

/** The standing as the lists word it: "Açık", "12 gün kaldı", "Süresi doldu", "Lisans yok". */
export function useStandingText() {
  const t = useTranslations("schools");
  return (standing: LicenceStanding): string => {
    if (standing.kind === "ending") return standing.days === 0 ? t("status.today") : t("status.daysLeft", { n: standing.days ?? 0 });
    return t(`status.${standing.kind}`);
  };
}

/** `2026-12-15T09:00:00Z` → "bugün", "dün", "3 gün önce"; further back, the date. */
export function fmtAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / MS_DAY);
  if (days < 0) return "";
  if (days >= 30) return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
  return new Intl.RelativeTimeFormat("tr-TR", { numeric: "auto" }).format(-days, "day");
}

// ---------- the frame ----------

export type SchoolTab = "overview" | "pupils" | "assignments" | "classes" | "team" | "licence";

/**
 * A school's page: its head (the tab's name, the page's actions) and the content. Which school it is, and the way
 * between its pages, is the shell's (sidebar, bottom bar, the name in the top bar).
 */
export function SchoolFrame({ tab, count, subtitle, actions, children }: { tab: SchoolTab; count?: number; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const school = useSchool(useSchoolId());
  return (
    <>
      <PageHeader title={t(`tabs.${tab}`)} count={count} subtitle={subtitle} actions={actions} />
      {school.isError ? <Empty title={errorText(school.error)} /> : <div className="space-y-6">{children}</div>}
    </>
  );
}

/** The seats in use, as a line under a heading: "24 / 30 öğrenci". */
export function SeatsLine({ pupils, seats }: { pupils: number; seats: number }) {
  const t = useTranslations("schools");
  return <span className="tabular-nums">{seats > 0 ? t("seatsOf", { used: pupils, seats }) : t("pupilsCount", { n: pupils })}</span>;
}

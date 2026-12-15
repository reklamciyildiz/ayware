"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CaretRight, MagnifyingGlass, Plus } from "@phosphor-icons/react";
import { Select } from "@/components/Select";
import { useTranslations } from "@/lib/i18n";
import { loadMe, useAccount } from "@/lib/account";
import { useQuery } from "@tanstack/react-query";
import { Meter, PageHeader, SchoolArt, StatusLine, Table } from "@/components/ui";
import { Empty, SkeletonRows, field, fmtNumber, primaryButton } from "../purchases/shared";
import { useNewSchool } from "../school/SchoolModal";
import { fmtDay, licenceStanding, useSchoolErrorText, useSchools, useStandingText, type LicenceKind, type SchoolSummary } from "../school/shared";

/**
 * Every school: Ayware's admins see all of them (search, a filter by licence) and open new ones; a school's team sees
 * theirs. A row is the school at a glance: its licence, how many of its seats are used, how many pupils came this week.
 */

const COLUMNS = "md:grid-cols-[minmax(0,1.6fr)_96px_minmax(0,1.2fr)_minmax(0,1.3fr)_88px_16px]";
const same = (a: string, b: string) => a.toLocaleLowerCase("tr-TR").includes(b.toLocaleLowerCase("tr-TR"));

export default function SchoolsPage() {
  const t = useTranslations("schools");
  const errorText = useSchoolErrorText();
  const account = useAccount();
  const me = useQuery({ queryKey: ["me", account.user?.uid], queryFn: loadMe, enabled: !!account.user, staleTime: 60_000 });
  const admin = !!me.data?.admin;
  const schools = useSchools();
  const newSchool = useNewSchool();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<LicenceKind | "">("");

  const shown = useMemo(() => {
    const q = query.trim();
    return (schools.data ?? []).filter(
      (s) => (!q || same(s.name, q) || same(s.city ?? "", q) || same(s.code, q)) && (!kind || licenceStanding(s).kind === kind),
    );
  }, [schools.data, query, kind]);
  const total = schools.data?.length ?? 0;

  return (
    <>
      <PageHeader
        title={admin ? t("list.title") : t("list.mine")}
        count={schools.data ? total : undefined}
        actions={
          admin && (
            <button type="button" onClick={newSchool.start} className={primaryButton}>
              <Plus size={14} weight="bold" />
              {t("list.new")}
            </button>
          )
        }
      />

      {schools.isError ? (
        <Empty title={errorText(schools.error)} />
      ) : schools.data?.length === 0 ? (
        <Empty
          art={<SchoolArt />}
          title={t("list.none")}
          onArtClick={admin ? newSchool.start : undefined}
          artLabel={t("list.new")}
        />
      ) : (
        <div className="space-y-4">
          {total > 5 && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative block w-full sm:w-80">
                <MagnifyingGlass size={15} weight="bold" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-app-muted" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("list.search")} className={`${field} pl-9`} />
              </label>
              <Select value={kind} onChange={(e) => setKind(e.target.value as LicenceKind | "")} className="w-48">
                <option value="">{t("list.everyLicence")}</option>
                <option value="active">{t("status.active")}</option>
                <option value="ending">{t("list.endingSoon")}</option>
                <option value="expired">{t("status.expired")}</option>
                <option value="none">{t("status.none")}</option>
              </Select>
            </div>
          )}

          {schools.isPending ? (
            <SkeletonRows rows={4} />
          ) : shown.length === 0 ? (
            <Empty title={t("list.noMatch")} />
          ) : (
            <Table
              columns={COLUMNS}
              head={
                <>
                  <span>{t("list.columns.school")}</span>
                  <span>{t("list.columns.code")}</span>
                  <span>{t("list.columns.licence")}</span>
                  <span>{t("list.columns.pupils")}</span>
                  <span className="text-right">{t("list.columns.active")}</span>
                  <span />
                </>
              }
            >
              {shown.map((s) => (
                <Row key={s.id} school={s} />
              ))}
            </Table>
          )}
        </div>
      )}
      {newSchool.modal}
    </>
  );
}

function Row({ school: s }: { school: SchoolSummary }) {
  const t = useTranslations("schools");
  const standingText = useStandingText();
  const standing = licenceStanding(s);
  const until = s.licenceEndsOn ? t("list.until", { date: fmtDay(s.licenceEndsOn) }) : s.expiredOn ? t("list.endedOn", { date: fmtDay(s.expiredOn) }) : "";
  const meta = [s.city, s.role !== "admin" && t(`roles.${s.role}`)].filter(Boolean).join(" · ");
  const seatsText = s.seats > 0 ? t("seatsOf", { used: fmtNumber(s.pupils), seats: fmtNumber(s.seats) }) : t("pupilsCount", { n: fmtNumber(s.pupils) });

  return (
    <Link
      href={`/school/overview?id=${encodeURIComponent(s.id)}`}
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 text-app-text no-underline hover:bg-app-surface-muted/25 md:gap-y-0 ${COLUMNS}`}
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-black">{s.name}</span>
        <span className="block truncate text-xs text-app-muted">{meta || "\u00A0"}</span>
      </span>
      <span className="hidden text-[13px] font-black tracking-[0.1em] tabular-nums text-app-muted md:block">{s.code}</span>
      <span className="col-span-2 row-start-2 min-w-0 md:col-span-1 md:row-start-auto">
        <StatusLine tone={standing.tone}>{standingText(standing)}</StatusLine>
        <span className="block truncate text-xs text-app-muted md:mt-0.5">{until || "\u00A0"}</span>
      </span>
      <span className="col-span-2 row-start-3 min-w-0 md:col-span-1 md:row-start-auto">
        <span className="block text-xs font-bold text-app-text tabular-nums">{seatsText}</span>
        {s.seats > 0 && <Meter value={s.pupils} max={s.seats} className="mt-1.5 max-w-[220px]" />}
      </span>
      <span className="hidden text-right text-sm font-bold tabular-nums text-app-text md:block">{fmtNumber(s.activePupils)}</span>
      <CaretRight size={13} weight="bold" className="col-start-2 row-start-1 shrink-0 text-app-muted md:col-start-auto md:row-start-auto" />
    </Link>
  );
}

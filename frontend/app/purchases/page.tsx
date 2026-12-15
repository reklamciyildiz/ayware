"use client";

import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react";
import { useTranslations } from "@/lib/i18n";
import { PageHeader, StatusLine, Table } from "@/components/ui";
import { BlankReceipt, Empty, SkeletonRows, appQuery, useApps, useErrorText } from "./shared";

/** The apps that sell (`purchases/apps.ts`), each opening its purchases: what is open, what is sold, who holds what. */

const COLUMNS = "md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_16px]";

export default function PurchasesPage() {
  const t = useTranslations("appPurchases");
  const panel = useTranslations("panel");
  const errorText = useErrorText();
  const apps = useApps();
  return (
    <>
      <PageHeader title={panel("nav.purchases")} count={apps.data?.length} />
      {apps.isPending ? (
        <SkeletonRows rows={2} />
      ) : apps.isError ? (
        <Empty title={errorText(apps.error)} />
      ) : apps.data.length === 0 ? (
        <Empty art={<BlankReceipt />} title={t("noApps")} />
      ) : (
        <Table
          columns={COLUMNS}
          head={
            <>
              <span>{t("list.app")}</span>
              <span>{t("list.package")}</span>
              <span>{t("stores.play")}</span>
              <span />
            </>
          }
        >
          {apps.data.map((app) => (
            <Link
              key={app.id}
              href={`/purchases/overview${appQuery({ appId: app.id })}`}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3.5 text-app-text no-underline hover:bg-app-surface-muted/25 ${COLUMNS}`}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-black">{app.name}</span>
                <span className="block truncate text-xs text-app-muted md:hidden">{app.packageName}</span>
              </span>
              <span className="hidden truncate text-[13px] text-app-muted md:block">{app.packageName}</span>
              <span className="col-span-2 mt-1 md:col-span-1 md:mt-0">
                <StatusLine tone={app.playConfigured ? "good" : "quiet"}>{app.playConfigured ? panel("playConnected") : t("playNotConfigured")}</StatusLine>
              </span>
              <CaretRight size={13} weight="bold" className="col-start-2 row-start-1 text-app-muted md:col-start-auto md:row-start-auto" />
            </Link>
          ))}
        </Table>
      )}
    </>
  );
}

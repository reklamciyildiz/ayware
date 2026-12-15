"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "@/lib/i18n";
import {
  AppFrame,
  BlankReceipt,
  Empty,
  Section,
  SkeletonRows,
  StateBadge,
  StoreBadge,
  appQuery,
  backend,
  fmtDate,
  fmtNumber,
  keys,
  useAppParams,
  useErrorText,
  type Overview,
} from "../shared";

/** The app at a glance: who has what, what is open by product, the latest purchases and store notifications. */
function OverviewPage() {
  const t = useTranslations("appPurchases");
  const p = useAppParams();
  const errorText = useErrorText();
  const overview = useQuery({
    queryKey: keys.overview(p.appId),
    queryFn: () => backend<Overview>("GET", `/admin/purchases/${encodeURIComponent(p.appId)}/overview`),
    enabled: !!p.appId,
  });

  return (
    <AppFrame tab="overview">
      {overview.isPending ? (
        <SkeletonRows />
      ) : overview.error ? (
        <Empty title={errorText(overview.error)} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label={t("overview.installs")} value={fmtNumber(overview.data.customers)} />
            {overview.data.entitlements.map((e) => (
              <Stat key={e.key} label={t("overview.withEntitlement", { name: e.name })} value={fmtNumber(e.people)} />
            ))}
          </div>

          <Section title={t("overview.products")}>
            {overview.data.products.length === 0 ? (
              <Empty title={t("overview.noActive")} art={<BlankReceipt />} />
            ) : (
              <div className="divide-y divide-app-border">
                {overview.data.products.map((row) => (
                  <div key={`${row.store}:${row.productId}`} className="flex items-center gap-3 py-2.5">
                    <StoreBadge store={row.store} />
                    <span className="min-w-0 flex-1 truncate text-sm font-bold text-app-text">{row.productId}</span>
                    <span className="text-sm tabular-nums text-app-text">{t("overview.active", { n: fmtNumber(row.active) })}</span>
                    <span className="hidden w-32 text-right text-xs tabular-nums text-app-muted sm:block">
                      {t("overview.renewing", { n: fmtNumber(row.renewing) })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title={t("overview.recent")}>
            {overview.data.recent.length === 0 ? (
              <Empty title={t("overview.noPurchases")} art={<BlankReceipt />} />
            ) : (
              <div className="divide-y divide-app-border">
                {overview.data.recent.map((row) => {
                  const inner = (
                    <>
                      <StoreBadge store={row.store} />
                      <span className="min-w-0 flex-1 truncate text-sm text-app-text">{row.productId}</span>
                      {row.environment === "sandbox" && <span className="text-[11px] font-bold text-app-muted">{t("sandbox")}</span>}
                      <StateBadge state={row.state} active={row.active} />
                      <span className="hidden w-28 text-right text-xs text-app-muted sm:block">{fmtDate(row.updatedAt)}</span>
                    </>
                  );
                  return row.customerId ? (
                    <Link
                      key={`${row.store}:${row.id}`}
                      href={`/purchases/customers${appQuery(p, { customer: row.customerId })}`}
                      className="flex items-center gap-3 py-2.5 no-underline hover:bg-app-surface-muted/30"
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div key={`${row.store}:${row.id}`} className="flex items-center gap-3 py-2.5">
                      {inner}
                    </div>
                  );
                })}
              </div>
            )}
          </Section>

          {overview.data.events.length > 0 && (
            <Section title={t("overview.events")}>
              <div className="divide-y divide-app-border">
                {overview.data.events.map((e, i) => (
                  <div key={i} className="flex items-center gap-3 py-2 text-sm">
                    <StoreBadge store={e.store === "apple" ? "apple" : e.store === "test" ? "test" : "play"} />
                    <span className="min-w-0 flex-1 truncate text-app-text">{e.type}</span>
                    <span className="text-xs text-app-muted">{fmtDate(e.receivedAt, true)}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </>
      )}
    </AppFrame>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-app-border bg-app-surface p-4">
      <p className="truncate text-xs font-bold text-app-muted">{label}</p>
      <p className="mt-1 text-2xl font-black tabular-nums tracking-tight text-app-text">{value}</p>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <OverviewPage />
    </Suspense>
  );
}

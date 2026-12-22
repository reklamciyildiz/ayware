"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { Select } from "@/components/Select";
import { useTranslations } from "@/lib/i18n";
import { offerUndo } from "@/lib/undo";
import {
  AppFrame,
  BlankReceipt,
  Empty,
  Modal,
  Property,
  Section,
  SidePanel,
  SkeletonRows,
  StateBadge,
  StoreBadge,
  appQuery,
  backend,
  field,
  fmtDate,
  keys,
  primaryButton,
  rowClass,
  secondaryButton,
  shortId,
  useAppParams,
  useErrorText,
  type Catalog,
  type CustomerDetail,
  type CustomerSummary,
} from "../shared";

/*
 * Customers: an install is a customer; signed in, it belongs to an account (its installs share what they hold). Search
 * by customer id, a purchase's id (Apple transaction, Play token or order) or the account's e-mail; filter by an
 * entitlement held now. A customer opens in the side panel (`&customer=`): what they hold, their purchases, the
 * entitlements given by hand.
 */

function CustomersPage() {
  const t = useTranslations("appPurchases");
  const p = useAppParams();
  const router = useRouter();
  const errorText = useErrorText();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [entitlement, setEntitlement] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const read = () => setSelected(new URLSearchParams(window.location.search).get("customer"));
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  const open = (id: string | null) => {
    setSelected(id);
    router.replace(`/purchases/customers${appQuery(p, { customer: id })}`, { scroll: false });
  };

  const base = `/admin/purchases/${encodeURIComponent(p.appId)}`;
  const catalog = useQuery({
    queryKey: keys.catalog(p.appId),
    queryFn: () => backend<Catalog>("GET", `${base}/catalog`),
    enabled: !!p.appId,
  });
  const customers = useQuery({
    queryKey: keys.customers(p.appId, search, entitlement),
    queryFn: () => {
      const q = new URLSearchParams();
      if (search) q.set("q", search);
      if (entitlement) q.set("entitlement", entitlement);
      const tail = q.toString();
      return backend<{ customers: CustomerSummary[] }>("GET", `${base}/customers${tail ? `?${tail}` : ""}`).then((r) => r.customers);
    },
    enabled: !!p.appId,
  });
  const entitlementName = (key: string) => catalog.data?.entitlements.find((e) => e.key === key)?.name ?? key;

  return (
    <AppFrame tab="customers">
      <div className="flex flex-wrap items-center gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(query.trim());
          }}
          className="relative min-w-[220px] flex-1"
        >
          <MagnifyingGlass size={14} weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("customers.search")} className={`${field} pl-8`} />
        </form>
        <Select value={entitlement} onChange={(e) => setEntitlement(e.target.value)} className="w-48">
          <option value="">{t("customers.everyone")}</option>
          {(catalog.data?.entitlements ?? []).map((e) => (
            <option key={e.key} value={e.key}>
              {t("customers.holding", { name: e.name })}
            </option>
          ))}
        </Select>
      </div>

      <Section title={search ? t("customers.results") : t("customers.recent")} count={customers.data?.length}>
        {customers.isPending ? (
          <SkeletonRows />
        ) : customers.error ? (
          <Empty title={errorText(customers.error)} />
        ) : customers.data.length === 0 ? (
          <Empty title={search || entitlement ? t("customers.noMatch") : t("customers.none")} art={<BlankReceipt />} />
        ) : (
          <div>
            {customers.data.map((c) => (
              <button key={c.id} type="button" onClick={() => open(c.id)} className={rowClass(selected === c.id)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-app-text">{c.email ?? t("customers.noAccount")}</span>
                  <code className="block truncate text-xs text-app-muted">{shortId(c.id)}</code>
                </span>
                <span className="hidden max-w-[220px] truncate text-xs font-bold text-app-text sm:block">
                  {c.entitlements.map(entitlementName).join(", ")}
                </span>
                <span className="w-28 text-right text-xs text-app-muted">{fmtDate(c.lastSeenAt)}</span>
              </button>
            ))}
          </div>
        )}
      </Section>

      {selected && <CustomerPanel id={selected} catalog={catalog.data ?? null} onClose={() => open(null)} />}
    </AppFrame>
  );
}

function CustomerPanel({ id, catalog, onClose }: { id: string; catalog: Catalog | null; onClose: () => void }) {
  const t = useTranslations("appPurchases");
  const p = useAppParams();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const [granting, setGranting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/admin/purchases/${encodeURIComponent(p.appId)}`;
  const key = keys.customer(p.appId, id);
  const detail = useQuery({
    queryKey: key,
    queryFn: () => backend<CustomerDetail>("GET", `${base}/customers/${encodeURIComponent(id)}`),
  });
  const entitlementName = (k: string) => catalog?.entitlements.find((e) => e.key === k)?.name ?? k;

  /** A write answers the customer again: it replaces the panel and the lists go stale. */
  const apply = (next: CustomerDetail) => {
    queryClient.setQueryData(key, next);
    void queryClient.invalidateQueries({ queryKey: ["purchases", p.appId, "customers"] });
    void queryClient.invalidateQueries({ queryKey: keys.overview(p.appId) });
  };

  const revoke = async (grant: CustomerDetail["grants"][number]) => {
    setError(null);
    try {
      apply(await backend<CustomerDetail>("DELETE", `${base}/grants/${grant.id}`));
      offerUndo(t("customers.grantRevoked", { name: entitlementName(grant.entitlement) }), async () => {
        apply(
          await backend<CustomerDetail>("POST", `${base}/customers/${encodeURIComponent(id)}/grants`, {
            entitlement: grant.entitlement,
            expiresAt: grant.expiresAt && Date.parse(grant.expiresAt) > Date.now() ? grant.expiresAt : null,
            note: grant.note,
          }),
        );
      });
    } catch (err) {
      setError(errorText(err));
    }
  };

  const d = detail.data;
  return (
    <SidePanel
      title={d?.customer.email ?? shortId(id)}
      menu={
        d && catalog && catalog.entitlements.length > 0 ? (
          <button type="button" onClick={() => setGranting(true)} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
            {t("customers.grant")}
          </button>
        ) : undefined
      }
      onClose={onClose}
    >
      {detail.isPending ? (
        <SkeletonRows rows={3} />
      ) : detail.error ? (
        <p className="text-sm text-app-muted">{errorText(detail.error)}</p>
      ) : d ? (
        <div className="space-y-5">
          <dl>
            <Property label={t("customers.customerId")}>
              <code className="break-all text-xs">{d.customer.id}</code>
            </Property>
            <Property label={t("customers.account")}>{d.customer.email ?? (d.customer.userId ? shortId(d.customer.userId) : t("customers.noAccount"))}</Property>
            {d.linked.length > 0 && <Property label={t("customers.otherInstalls")}>{d.linked.length}</Property>}
            <Property label={t("customers.firstSeen")}>{fmtDate(d.customer.createdAt)}</Property>
            <Property label={t("customers.lastSeen")}>{fmtDate(d.customer.lastSeenAt, true)}</Property>
          </dl>

          <div>
            <p className="mb-2 border-b border-app-border pb-1.5 text-xs font-black text-app-text">{t("customers.holds")}</p>
            {d.entitlements.length === 0 ? (
              <p className="text-sm text-app-muted">{t("customers.holdsNothing")}</p>
            ) : (
              <ul className="space-y-1.5">
                {d.entitlements.map((e) => (
                  <li key={e.key} className="flex items-center gap-2 text-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span className="font-bold text-app-text">{entitlementName(e.key)}</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-app-muted">
                      {e.source === "grant" ? t("customers.byHand") : e.productId}
                      {" · "}
                      {e.expiresAt ? t("customers.until", { date: fmtDate(e.expiresAt) }) : t("customers.forGood")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="mb-2 border-b border-app-border pb-1.5 text-xs font-black text-app-text">{t("customers.purchases")}</p>
            {d.purchases.length === 0 ? (
              <p className="text-sm text-app-muted">{t("customers.noPurchases")}</p>
            ) : (
              <ul className="space-y-3">
                {d.purchases.map((x) => (
                  <li key={`${x.store}:${x.id}`} className="rounded-xl border border-app-border p-3">
                    <div className="flex items-center gap-2">
                      <StoreBadge store={x.store} />
                      <span className="min-w-0 flex-1 truncate text-sm font-bold text-app-text">{x.productId}</span>
                      <StateBadge state={x.state} active={x.active} />
                    </div>
                    <p className="mt-1.5 text-xs text-app-muted">
                      {[
                        t(`kinds.${x.kind}`),
                        x.purchasedAt && t("customers.bought", { date: fmtDate(x.purchasedAt) }),
                        x.expiresAt && t("customers.until", { date: fmtDate(x.expiresAt) }),
                        x.willRenew === false && t("customers.wontRenew"),
                        x.environment === "sandbox" && t("sandbox"),
                        x.familyShared && t("customers.familyShared"),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <code className="mt-1 block truncate text-[11px] text-app-muted" title={x.id}>
                      {x.id}
                    </code>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {d.grants.length > 0 && (
            <div>
              <p className="mb-2 border-b border-app-border pb-1.5 text-xs font-black text-app-text">{t("customers.grants")}</p>
              <ul className="space-y-2">
                {d.grants.map((g) => (
                  <li key={g.id} className={`flex items-start gap-2 text-sm ${g.revokedAt ? "opacity-50" : ""}`}>
                    <span className="min-w-0 flex-1">
                      <span className="font-bold text-app-text">{entitlementName(g.entitlement)}</span>
                      <span className="block text-xs text-app-muted">
                        {[
                          fmtDate(g.createdAt),
                          g.expiresAt ? t("customers.until", { date: fmtDate(g.expiresAt) }) : t("customers.forGood"),
                          g.revokedAt && t("customers.revoked"),
                          g.note,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    {!g.revokedAt && (
                      <button type="button" onClick={() => void revoke(g)} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
                        {t("customers.revoke")}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {d.events.length > 0 && (
            <div>
              <p className="mb-2 border-b border-app-border pb-1.5 text-xs font-black text-app-text">{t("overview.events")}</p>
              <ul className="space-y-1">
                {d.events.map((e, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate text-app-text">{e.type}</span>
                    <span className="text-app-muted">{fmtDate(e.receivedAt, true)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>
      ) : null}

      {granting && catalog && d && (
        <GrantModal
          catalog={catalog}
          onClose={() => setGranting(false)}
          onGrant={async (body) => {
            apply(await backend<CustomerDetail>("POST", `${base}/customers/${encodeURIComponent(id)}/grants`, body));
            setGranting(false);
          }}
        />
      )}
    </SidePanel>
  );
}

const DURATIONS = ["30", "90", "365", "forever"] as const;

/** Give an entitlement by hand: which, for how long, why. */
function GrantModal({
  catalog,
  onClose,
  onGrant,
}: {
  catalog: Catalog;
  onClose: () => void;
  onGrant: (body: { entitlement: string; expiresAt: string | null; note: string | null }) => Promise<void>;
}) {
  const t = useTranslations("appPurchases");
  const errorText = useErrorText();
  const [entitlement, setEntitlement] = useState(catalog.entitlements[0]?.key ?? "");
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>("30");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const expiresAt = duration === "forever" ? null : new Date(Date.now() + Number(duration) * 24 * 60 * 60 * 1000).toISOString();
      await onGrant({ entitlement, expiresAt, note: note.trim() || null });
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={t("customers.grant")} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("customers.entitlement")}</span>
          <Select value={entitlement} onChange={(e) => setEntitlement(e.target.value)} className="w-full">
            {catalog.entitlements.map((x) => (
              <option key={x.key} value={x.key}>
                {x.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("customers.duration")}</span>
          <Select value={duration} onChange={(e) => setDuration(e.target.value as (typeof DURATIONS)[number])} className="w-full">
            {DURATIONS.map((x) => (
              <option key={x} value={x}>
                {x === "forever" ? t("customers.forGood") : t("customers.days", { n: x })}
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-app-muted">{t("customers.note")}</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className={field} />
        </label>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={busy || !entitlement} className={primaryButton}>
            {t("customers.grant")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CustomersPage />
    </Suspense>
  );
}

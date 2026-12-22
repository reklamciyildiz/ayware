"use client";

import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { X } from "@phosphor-icons/react";
import { accountToken } from "@/lib/account";
import { aywareFetch, AywareError } from "@/lib/ayware";
import { localeTag, useTranslations } from "@/lib/i18n";
import { PageHeader } from "@/components/ui";

/*
 * The purchases (RevenueCat's layers, backend `purchases/admin.ts`): entitlement (premium) ← product (the store's id);
 * offering (what the paywall sells); customer (an install, tied to the account once it signs in). The pages came from
 * Speys Business' "Uygulama İçi Satın Almalar" (Selim, 10 December 2026: "Business'la uğraşmayalım, Ayware'in içinde
 * bir panel"); here they call Ayware's backend directly with the admin's sign-in.
 *
 * Pages: the apps `/`; an app `/purchases/overview`, `/purchases/catalog` (layers, record `&item=`),
 * `/purchases/customers` (customer `&customer=`), all `?app=<id>`.
 */

export const field =
  "w-full rounded-xl border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text outline-none focus:border-app-muted";
export const primaryButton =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand px-4 text-[13px] font-bold text-brand-ink no-underline cursor-pointer disabled:opacity-40";
export const secondaryButton =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-app-border px-4 text-[13px] font-bold text-app-text no-underline cursor-pointer disabled:opacity-40";

// ---------- the backend's answers (backend/purchases/admin.ts) ----------

/** The stores a catalog product belongs to. */
export type Store = "apple" | "play";
/** Where a purchase came from: a store, or the test store (a local backend's, no payment; purchases/test-store.ts). */
export type PurchaseStore = Store | "test";

export interface AdminApp {
  id: string;
  name: string;
  bundleId: string;
  packageName: string;
  playConfigured: boolean;
}

export interface EntitlementView {
  key: string;
  expiresAt: string | null;
  willRenew: boolean | null;
  source: "purchase" | "grant" | "school";
  store: PurchaseStore | null;
  productId: string | null;
}

export interface PurchaseView {
  store: PurchaseStore;
  id: string;
  customerId: string | null;
  productId: string;
  kind: "one_time" | "subscription";
  state: "active" | "grace" | "on_hold" | "paused" | "pending" | "expired" | "revoked";
  active: boolean;
  purchasedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  willRenew: boolean | null;
  environment: "production" | "sandbox";
  familyShared: boolean;
  replacedBy: string | null;
  updatedAt: string;
}

export interface StoreEvent {
  store: string;
  type: string;
  purchaseId: string | null;
  receivedAt: string;
}

export interface Overview {
  customers: number;
  entitlements: { key: string; name: string; people: number }[];
  products: { store: PurchaseStore; productId: string; active: number; renewing: number }[];
  recent: PurchaseView[];
  events: StoreEvent[];
}

export interface OfferingPackage {
  key: string;
  play: { productId: string; plan: string | null } | null;
  apple: { productId: string } | null;
  /** The test store's price, as written; a local backend's paywall shows it (purchases/test-store.ts). */
  testPrice: string | null;
}

export interface Catalog {
  entitlements: { key: string; name: string }[];
  products: { store: Store; productId: string; kind: "one_time" | "subscription"; name: string | null; entitlements: string[] }[];
  offerings: { key: string; name: string; current: boolean; packages: OfferingPackage[] }[];
}

export interface CustomerSummary {
  id: string;
  userId: string | null;
  email: string | null;
  createdAt: string;
  lastSeenAt: string;
  entitlements: string[];
}

export interface GrantView {
  id: string;
  customerId: string;
  entitlement: string;
  expiresAt: string | null;
  note: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface CustomerDetail {
  customer: CustomerSummary & { displayName: string | null };
  linked: string[];
  entitlements: EntitlementView[];
  purchases: PurchaseView[];
  grants: GrantView[];
  events: StoreEvent[];
}

/** A call to `/admin/purchases/...` with the admin's sign-in. Errors are `AywareError` (its `code`). */
export async function backend<T>(method: "GET" | "PUT" | "POST" | "DELETE", path: string, body?: unknown): Promise<T> {
  return aywareFetch<T>(path, await accountToken(), {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** An error's text: the backend's codes are translated, the rest shown as they come. */
export function useErrorText() {
  const t = useTranslations("appPurchases");
  return (error: unknown): string => {
    const code = error instanceof AywareError ? error.code : error instanceof Error ? error.message : String(error);
    const key = `errors.${code}`;
    const text = t(key);
    return text.endsWith(key) ? t("errors.generic", { code }) : text;
  };
}

// ---------- where we are ----------

export function useAppParams() {
  const params = useSearchParams();
  return { appId: params.get("app") ?? "" };
}

/** `?app=…` plus extras; empty extras are left out. */
export function appQuery(p: { appId: string }, extra: Record<string, string | null | undefined> = {}) {
  const q = new URLSearchParams({ app: p.appId });
  for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v);
  return `?${q.toString()}`;
}

export const keys = {
  apps: () => ["purchases", "apps"] as const,
  overview: (a: string) => ["purchases", a, "overview"] as const,
  catalog: (a: string) => ["purchases", a, "catalog"] as const,
  customers: (a: string, q: string, e: string) => ["purchases", a, "customers", q, e] as const,
  customer: (a: string, id: string) => ["purchases", a, "customer", id] as const,
};

/** The apps that sell (`purchases/apps.ts` → `PURCHASE_APPS`). */
export function useApps(enabled = true) {
  return useQuery({
    enabled,
    queryKey: keys.apps(),
    queryFn: () => backend<{ apps: AdminApp[] }>("GET", "/admin/purchases/apps").then((r) => r.apps),
    staleTime: 5 * 60_000,
  });
}

// ---------- formatting ----------

export const fmtDate = (iso: string | null, withTime = false) =>
  iso
    ? new Date(iso).toLocaleString(localeTag(), {
        day: "numeric",
        month: "short",
        year: "numeric",
        ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
      })
    : "";

export const fmtNumber = (n: number) => new Intl.NumberFormat(localeTag()).format(n);

/** A long id (customer, purchase token) shortened for a row; the whole one is in the panel. */
export const shortId = (id: string) => (id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id);

export function StoreBadge({ store }: { store: PurchaseStore }) {
  const t = useTranslations("appPurchases");
  return (
    <span className="inline-flex shrink-0 items-center rounded-md bg-app-surface-muted px-1.5 py-0.5 text-[11px] font-bold text-app-muted">
      {t(`stores.${store}`)}
    </span>
  );
}

export function StateBadge({ state, active }: { state: PurchaseView["state"]; active: boolean }) {
  const t = useTranslations("appPurchases");
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-bold ${active ? "text-app-text" : "text-app-muted"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : state === "pending" || state === "on_hold" ? "bg-amber-500" : "bg-app-border"}`} />
      {t(`states.${state}`)}
    </span>
  );
}

// ---------- the frame ----------

export type AppTab = "overview" | "catalog" | "customers";

/**
 * An app's page: its head (the tab's name, the page's actions) and the content. The app and the way between its pages
 * is the shell's (components/Shell.tsx).
 */
export function AppFrame({ tab, actions, children }: { tab: AppTab; actions?: ReactNode; children: ReactNode }) {
  const t = useTranslations("appPurchases");
  const apps = useApps();
  return (
    <>
      <PageHeader title={t(`tabs.${tab}`)} actions={actions} />
      {apps.isError ? <Empty title={t("unreachableTitle")} /> : <div className="space-y-6">{children}</div>}
    </>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-app-border border-t-app-text" />
    </div>
  );
}

/** Rows standing in for a list while it loads (an empty state never flashes first). */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-app-border">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-3">
          <div className="h-3 w-40 rounded bg-app-surface-muted" />
          <div className="h-3 w-24 rounded bg-app-surface-muted" />
        </div>
      ))}
    </div>
  );
}

export function Empty({ title, body, art, onArtClick, artLabel }: { title: string; body?: string; art?: ReactNode; onArtClick?: () => void; artLabel?: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {art &&
        (onArtClick ? (
          <button type="button" aria-label={artLabel ?? title} onClick={onArtClick} className="cursor-pointer rounded-2xl p-3 transition-transform hover:-translate-y-0.5 active:translate-y-0">
            {art}
          </button>
        ) : (
          art
        ))}
      <p className="mt-3 text-sm font-bold text-app-muted">{title}</p>
      {body && <p className="mt-1 max-w-sm text-xs leading-relaxed text-app-muted">{body}</p>}
    </div>
  );
}

/** Empty states' drawing: the store's receipt, blank. */
export function BlankReceipt() {
  return (
    <svg width="72" height="80" viewBox="0 0 72 80" aria-hidden className="text-app-border">
      <path
        d="M10 6C10 3.8 11.8 2 14 2H58C60.2 2 62 3.8 62 6V74L55.5 69L49 74L42.5 69L36 74L29.5 69L23 74L16.5 69L10 74Z"
        fill="currentColor"
        fillOpacity="0.35"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M20 18H52M20 28H52M20 38H38" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
    </svg>
  );
}

/** A part of a page: a heading, its actions, its content. */
export function Section({ title, count, actions, children }: { title: string; count?: number; actions?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-app-border pb-2">
        <h2 className="text-sm font-black text-app-text">
          {title}
          {count !== undefined && <span className="ml-1.5 font-bold text-app-muted tabular-nums">{count}</span>}
        </h2>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** Short work: a window in the middle; on a phone a bottom sheet. Esc or a tap outside closes it. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTranslations("appPurchases");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[6000] flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="sheet-in max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-b-0 border-app-border bg-app-bg p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-2xl sm:border-b sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-lg font-black tracking-tight text-app-text">{title}</p>
          <button type="button" aria-label={t("close")} onClick={onClose} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-app-muted hover:bg-app-surface-muted/40">
            <X size={16} weight="bold" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * A record's detail: a panel on the right, under the top bar; the list stays where it is and usable (no dimming, as in
 * Speys Business' side window). Wide enough, the page makes room for it (`data-side-panel`, components/Shell.tsx);
 * narrower, it opens over the page. The menu (⋯) and the close button share the title row.
 */
export function SidePanel({ title, menu, onClose, children }: { title: string; menu?: ReactNode; onClose: () => void; children: ReactNode }) {
  const t = useTranslations("appPurchases");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <aside
      role="dialog"
      aria-label={title}
      data-side-panel
      className="panel-in fixed bottom-0 right-0 top-14 z-[5000] flex w-full max-w-[460px] flex-col border-l border-app-border bg-app-bg shadow-2xl"
    >
      <div className="flex h-[52px] shrink-0 items-center gap-2 border-b border-app-border px-5">
        <p className="min-w-0 flex-1 truncate text-[13px] font-black text-app-text">{title}</p>
        {menu}
        <button type="button" aria-label={t("close")} onClick={onClose} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-app-muted hover:bg-app-surface-muted/40">
          <X size={15} weight="bold" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
    </aside>
  );
}

/** A row in a detail: name on the left, value on the right. */
export function Property({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-start gap-3 py-1">
      <dt className="w-32 shrink-0 pt-0.5 text-xs font-bold text-app-muted">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-sm text-app-text">{children}</dd>
    </div>
  );
}

/** A list row; the one open in the side panel is marked (light grey, a thin line on the left). */
export const rowClass = (selected: boolean) =>
  `relative flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left ${
    selected ? "bg-app-surface-muted/60 before:absolute before:inset-y-1 before:left-0 before:w-[2px] before:rounded-full before:bg-app-text/40" : "hover:bg-app-surface-muted/30"
  }`;

"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash } from "@phosphor-icons/react";
import { Select } from "@/components/Select";
import { useTranslations } from "@/lib/i18n";
import { offerUndo } from "@/lib/undo";
import {
  AppFrame,
  BlankReceipt,
  Empty,
  Property,
  Section,
  SidePanel,
  SkeletonRows,
  StoreBadge,
  appQuery,
  backend,
  field,
  keys,
  primaryButton,
  rowClass,
  secondaryButton,
  useAppParams,
  useErrorText,
  type Catalog,
  type OfferingPackage,
  type Store,
} from "../shared";

/*
 * The layers, RevenueCat's way: entitlements (what a customer gets), products (a store's product and the entitlements
 * it grants), offerings (what the paywall sells, package by package). A record opens in the side panel (`&item=`):
 * `entitlement:<key>`, `product:<store>:<id>`, `offering:<key>`, or `new:<kind>`.
 */

type Kind = "entitlement" | "product" | "offering";

function useCatalog() {
  const p = useAppParams();
  return useQuery({
    queryKey: keys.catalog(p.appId),
    queryFn: () => backend<Catalog>("GET", `/admin/purchases/${encodeURIComponent(p.appId)}/catalog`),
    enabled: !!p.appId,
  });
}

/** Writes to the backend; every write answers the whole catalog, which replaces the cached one. */
function useCatalogWrite() {
  const p = useAppParams();
  const queryClient = useQueryClient();
  return async (method: "PUT" | "DELETE", path: string, body?: unknown) => {
    const catalog = await backend<Catalog>(method, `/admin/purchases/${encodeURIComponent(p.appId)}${path}`, body);
    queryClient.setQueryData(keys.catalog(p.appId), catalog);
    void queryClient.invalidateQueries({ queryKey: keys.overview(p.appId) });
    return catalog;
  };
}

const productPath = (store: Store, productId: string) => `/products/${store}/${encodeURIComponent(productId)}`;

function CatalogPage() {
  const t = useTranslations("appPurchases");
  const p = useAppParams();
  const router = useRouter();
  const catalog = useCatalog();
  const errorText = useErrorText();
  const [item, setItem] = useState<string | null>(null);

  // The open record is in the address (`&item=`), so a link or a reload opens it again.
  useEffect(() => {
    const read = () => setItem(new URLSearchParams(window.location.search).get("item"));
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  const open = (next: string | null) => {
    setItem(next);
    router.replace(`/purchases/catalog${appQuery(p, { item: next })}`, { scroll: false });
  };

  const data = catalog.data;
  const newButton = (kind: Kind) => (
    <button type="button" onClick={() => open(`new:${kind}`)} className="flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
      <Plus size={13} weight="bold" />
      {t(`catalog.new.${kind}`)}
    </button>
  );

  return (
    <AppFrame tab="catalog">
      {catalog.isPending ? (
        <SkeletonRows />
      ) : catalog.error ? (
        <Empty title={errorText(catalog.error)} />
      ) : data ? (
        <>
          <Section title={t("catalog.entitlements")} count={data.entitlements.length} actions={newButton("entitlement")}>
            {data.entitlements.length === 0 ? (
              <EmptyAdd title={t("catalog.noEntitlements")} onAdd={() => open("new:entitlement")} />
            ) : (
              <div>
                {data.entitlements.map((e) => {
                  const granting = data.products.filter((x) => x.entitlements.includes(e.key)).length;
                  return (
                    <button key={e.key} type="button" onClick={() => open(`entitlement:${e.key}`)} className={rowClass(item === `entitlement:${e.key}`)}>
                      <span className="min-w-0 flex-1 truncate text-sm font-bold text-app-text">{e.name}</span>
                      <code className="text-xs text-app-muted">{e.key}</code>
                      <span className="w-24 text-right text-xs text-app-muted">{t("catalog.productsCount", { n: granting })}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </Section>

          <Section title={t("catalog.products")} count={data.products.length} actions={newButton("product")}>
            {data.products.length === 0 ? (
              <EmptyAdd title={t("catalog.noProducts")} onAdd={() => open("new:product")} />
            ) : (
              <div>
                {data.products.map((x) => {
                  const id = `product:${x.store}:${x.productId}`;
                  return (
                    <button key={id} type="button" onClick={() => open(id)} className={rowClass(item === id)}>
                      <StoreBadge store={x.store} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-app-text">{x.name || x.productId}</span>
                        {x.name && <span className="block truncate text-xs text-app-muted">{x.productId}</span>}
                      </span>
                      <span className="hidden text-xs text-app-muted sm:block">{t(`kinds.${x.kind}`)}</span>
                      <span className="w-28 truncate text-right text-xs font-bold text-app-text">
                        {x.entitlements.map((k) => data.entitlements.find((e) => e.key === k)?.name ?? k).join(", ") || (
                          <span className="font-normal text-app-muted">{t("catalog.grantsNothing")}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Section>

          <Section title={t("catalog.offerings")} count={data.offerings.length} actions={newButton("offering")}>
            {data.offerings.length === 0 ? (
              <EmptyAdd title={t("catalog.noOfferings")} onAdd={() => open("new:offering")} />
            ) : (
              <div>
                {data.offerings.map((o) => (
                  <button key={o.key} type="button" onClick={() => open(`offering:${o.key}`)} className={rowClass(item === `offering:${o.key}`)}>
                    <span className="min-w-0 flex-1 truncate text-sm font-bold text-app-text">{o.name}</span>
                    {o.current && <span className="rounded-md bg-app-surface-muted px-1.5 py-0.5 text-[11px] font-bold text-app-text">{t("catalog.current")}</span>}
                    <span className="w-40 truncate text-right text-xs text-app-muted">{o.packages.map((x) => x.key).join(" · ")}</span>
                  </button>
                ))}
              </div>
            )}
          </Section>

          {item && <ItemPanel item={item} catalog={data} onClose={() => open(null)} onOpen={open} />}
        </>
      ) : null}
    </AppFrame>
  );
}

function EmptyAdd({ title, onAdd }: { title: string; onAdd: () => void }) {
  return (
    <button type="button" onClick={onAdd} className="block w-full cursor-pointer">
      <Empty title={title} art={<BlankReceipt />} />
    </button>
  );
}

/** The record in the side panel: read first; Edit turns it into the form, Save / Cancel back. */
function ItemPanel({ item, catalog, onClose, onOpen }: { item: string; catalog: Catalog; onClose: () => void; onOpen: (item: string | null) => void }) {
  const t = useTranslations("appPurchases");
  const [kind, ...rest] = item.split(":");
  const isNew = kind === "new";
  const [editing, setEditing] = useState(isNew);
  useEffect(() => setEditing(isNew), [item, isNew]);

  if (isNew) {
    const what = rest[0] as Kind;
    return (
      <SidePanel title={t(`catalog.new.${what}`)} onClose={onClose}>
        {what === "entitlement" && <EntitlementForm catalog={catalog} onDone={(key) => onOpen(key ? `entitlement:${key}` : null)} />}
        {what === "product" && <ProductForm catalog={catalog} onDone={(id) => onOpen(id ? `product:${id}` : null)} />}
        {what === "offering" && <OfferingForm catalog={catalog} onDone={(key) => onOpen(key ? `offering:${key}` : null)} />}
      </SidePanel>
    );
  }

  const editButton = !editing && (
    <button type="button" onClick={() => setEditing(true)} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40">
      {t("edit")}
    </button>
  );

  if (kind === "entitlement") {
    const entitlement = catalog.entitlements.find((e) => e.key === rest.join(":"));
    if (!entitlement) return <Gone onClose={onClose} />;
    return (
      <SidePanel title={entitlement.name} menu={editButton} onClose={onClose}>
        {editing ? (
          <EntitlementForm catalog={catalog} entitlement={entitlement} onDone={() => setEditing(false)} onRemoved={onClose} />
        ) : (
          <dl>
            <Property label={t("fields.key")}>
              <code>{entitlement.key}</code>
            </Property>
            <Property label={t("catalog.grantedBy")}>
              <ProductList catalog={catalog} filter={(x) => x.entitlements.includes(entitlement.key)} onOpen={onOpen} />
            </Property>
          </dl>
        )}
      </SidePanel>
    );
  }

  if (kind === "product") {
    const [store, ...idParts] = rest;
    const product = catalog.products.find((x) => x.store === store && x.productId === idParts.join(":"));
    if (!product) return <Gone onClose={onClose} />;
    return (
      <SidePanel title={product.name || product.productId} menu={editButton} onClose={onClose}>
        {editing ? (
          <ProductForm catalog={catalog} product={product} onDone={() => setEditing(false)} onRemoved={onClose} />
        ) : (
          <dl>
            <Property label={t("fields.store")}>{t(`stores.${product.store}`)}</Property>
            <Property label={t("fields.productId")}>
              <code className="break-all">{product.productId}</code>
            </Property>
            <Property label={t("fields.kind")}>{t(`kinds.${product.kind}`)}</Property>
            <Property label={t("catalog.grants")}>
              {product.entitlements.length ? product.entitlements.map((k) => catalog.entitlements.find((e) => e.key === k)?.name ?? k).join(", ") : t("catalog.grantsNothing")}
            </Property>
          </dl>
        )}
      </SidePanel>
    );
  }

  const offering = catalog.offerings.find((o) => o.key === rest.join(":"));
  if (!offering) return <Gone onClose={onClose} />;
  return (
    <SidePanel title={offering.name} menu={editButton} onClose={onClose}>
      {editing ? (
        <OfferingForm catalog={catalog} offering={offering} onDone={() => setEditing(false)} onRemoved={onClose} />
      ) : (
        <dl>
          <Property label={t("fields.key")}>
            <code>{offering.key}</code>
          </Property>
          <Property label={t("catalog.current")}>{offering.current ? t("yes") : t("no")}</Property>
          <div className="mt-4 border-t border-app-border pt-3">
            <p className="mb-2 text-xs font-bold text-app-muted">{t("catalog.packages")}</p>
            {offering.packages.length === 0 ? (
              <p className="text-sm text-app-muted">{t("catalog.noPackages")}</p>
            ) : (
              <ol className="space-y-2">
                {offering.packages.map((pkg) => (
                  <li key={pkg.key} className="rounded-xl border border-app-border p-3">
                    <p className="text-sm font-black text-app-text">
                      {pkg.key}
                      {!t(`packages.${pkg.key}`).endsWith(`packages.${pkg.key}`) && <span className="ml-1.5 font-bold text-app-muted">{t(`packages.${pkg.key}`)}</span>}
                    </p>
                    <PackageStores pkg={pkg} />
                  </li>
                ))}
              </ol>
            )}
          </div>
        </dl>
      )}
    </SidePanel>
  );
}

function PackageStores({ pkg }: { pkg: OfferingPackage }) {
  const t = useTranslations("appPurchases");
  return (
    <div className="mt-1 space-y-0.5 text-xs text-app-muted">
      <p>
        {t("stores.play")}: {pkg.play ? `${pkg.play.productId}${pkg.play.plan ? ` · ${pkg.play.plan}` : ""}` : t("notSold")}
      </p>
      <p>
        {t("stores.apple")}: {pkg.apple ? pkg.apple.productId : t("notSold")}
      </p>
      {pkg.testPrice && (
        <p>
          {t("stores.test")}: {pkg.testPrice}
        </p>
      )}
    </div>
  );
}

function ProductList({ catalog, filter, onOpen }: { catalog: Catalog; filter: (x: Catalog["products"][number]) => boolean; onOpen: (item: string) => void }) {
  const t = useTranslations("appPurchases");
  const list = catalog.products.filter(filter);
  if (list.length === 0) return <span className="text-app-muted">{t("catalog.noProductsGrant")}</span>;
  return (
    <span className="flex flex-col items-start gap-1">
      {list.map((x) => (
        <button key={`${x.store}:${x.productId}`} type="button" onClick={() => onOpen(`product:${x.store}:${x.productId}`)} className="flex cursor-pointer items-center gap-1.5 text-left">
          <StoreBadge store={x.store} />
          <span className="break-all underline decoration-app-border underline-offset-2">{x.name || x.productId}</span>
        </button>
      ))}
    </span>
  );
}

function Gone({ onClose }: { onClose: () => void }) {
  const t = useTranslations("appPurchases");
  return (
    <SidePanel title="" onClose={onClose}>
      <p className="text-sm text-app-muted">{t("catalog.gone")}</p>
    </SidePanel>
  );
}

// ---------- forms ----------

function FormButtons({ busy, error, onCancel, onRemove }: { busy: boolean; error: string | null; onCancel?: () => void; onRemove?: () => void }) {
  const t = useTranslations("appPurchases");
  return (
    <>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <div className="flex items-center justify-between gap-3 pt-2">
        {onRemove ? (
          <button type="button" onClick={onRemove} disabled={busy} className="flex cursor-pointer items-center gap-1 text-xs font-bold text-red-500 disabled:opacity-40">
            <Trash size={13} weight="bold" />
            {t("remove")}
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} className={secondaryButton}>
              {t("cancel")}
            </button>
          )}
          <button type="submit" disabled={busy} className={primaryButton}>
            {t("save")}
          </button>
        </div>
      </div>
    </>
  );
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-app-muted">{label}</span>
      {children}
    </label>
  );
}

/** Lowercase key from a name ("No ads" → `no_ads`). */
const toKey = (name: string) =>
  name
    .toLocaleLowerCase("en")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

function useForm() {
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

function EntitlementForm({
  catalog,
  entitlement,
  onDone,
  onRemoved,
}: {
  catalog: Catalog;
  entitlement?: Catalog["entitlements"][number];
  onDone: (key?: string) => void;
  onRemoved?: () => void;
}) {
  const t = useTranslations("appPurchases");
  const write = useCatalogWrite();
  const { busy, error, run } = useForm();
  const [name, setName] = useState(entitlement?.name ?? "");
  const [key, setKey] = useState(entitlement?.key ?? "");
  const [keyTouched, setKeyTouched] = useState(false);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await write("PUT", `/entitlements/${encodeURIComponent(key)}`, { name });
      onDone(key);
    });
  };
  const remove = entitlement
    ? () =>
        void run(async () => {
          const products = catalog.products.filter((x) => x.entitlements.includes(entitlement.key));
          await write("DELETE", `/entitlements/${encodeURIComponent(entitlement.key)}`);
          onRemoved?.();
          offerUndo(t("removed", { name: entitlement.name }), async () => {
            await write("PUT", `/entitlements/${encodeURIComponent(entitlement.key)}`, { name: entitlement.name });
            for (const x of products) {
              await write("PUT", productPath(x.store, x.productId), { kind: x.kind, name: x.name, entitlements: x.entitlements });
            }
          });
        })
    : undefined;

  return (
    <form onSubmit={save} className="space-y-3">
      <Labeled label={t("fields.name")}>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!entitlement && !keyTouched) setKey(toKey(e.target.value));
          }}
          required
          maxLength={80}
          className={field}
          autoFocus
        />
      </Labeled>
      <Labeled label={t("fields.key")}>
        <input
          value={key}
          onChange={(e) => {
            setKeyTouched(true);
            setKey(e.target.value);
          }}
          disabled={!!entitlement}
          required
          pattern="[a-z0-9_]{1,40}"
          className={`${field} font-mono disabled:opacity-60`}
        />
      </Labeled>
      <FormButtons busy={busy} error={error} onCancel={entitlement ? () => onDone() : undefined} onRemove={remove} />
    </form>
  );
}

/** Chips to pick entitlements: the chosen one a shade lighter, a thin grey line, bright text. */
function EntitlementPicker({ catalog, value, onChange }: { catalog: Catalog; value: string[]; onChange: (next: string[]) => void }) {
  const t = useTranslations("appPurchases");
  if (catalog.entitlements.length === 0) return <p className="text-sm text-app-muted">{t("catalog.noEntitlements")}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {catalog.entitlements.map((e) => {
        const on = value.includes(e.key);
        return (
          <button
            key={e.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((k) => k !== e.key) : [...value, e.key])}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${on ? "border border-app-border bg-app-surface-muted text-app-text" : "border border-transparent text-app-muted"}`}
          >
            {e.name}
          </button>
        );
      })}
    </div>
  );
}

function ProductForm({
  catalog,
  product,
  onDone,
  onRemoved,
}: {
  catalog: Catalog;
  product?: Catalog["products"][number];
  onDone: (id?: string) => void;
  onRemoved?: () => void;
}) {
  const t = useTranslations("appPurchases");
  const write = useCatalogWrite();
  const { busy, error, run } = useForm();
  const [store, setStore] = useState<Store>(product?.store ?? "play");
  const [productId, setProductId] = useState(product?.productId ?? "");
  const [kind, setKind] = useState<"one_time" | "subscription">(product?.kind ?? "subscription");
  const [name, setName] = useState(product?.name ?? "");
  const [entitlements, setEntitlements] = useState<string[]>(product?.entitlements ?? catalog.entitlements.slice(0, 1).map((e) => e.key));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await write("PUT", productPath(store, productId.trim()), { kind, name: name || null, entitlements });
      onDone(`${store}:${productId.trim()}`);
    });
  };
  const remove = product
    ? () =>
        void run(async () => {
          await write("DELETE", productPath(product.store, product.productId));
          onRemoved?.();
          offerUndo(t("removed", { name: product.name || product.productId }), async () => {
            await write("PUT", productPath(product.store, product.productId), { kind: product.kind, name: product.name, entitlements: product.entitlements });
          });
        })
    : undefined;

  return (
    <form onSubmit={save} className="space-y-3">
      <Labeled label={t("fields.store")}>
        <Select value={store} onChange={(e) => setStore(e.target.value as Store)} disabled={!!product} className="w-full">
          <option value="play">{t("stores.play")}</option>
          <option value="apple">{t("stores.apple")}</option>
        </Select>
      </Labeled>
      <Labeled label={t("fields.productId")}>
        <input value={productId} onChange={(e) => setProductId(e.target.value)} disabled={!!product} required maxLength={150} className={`${field} font-mono disabled:opacity-60`} autoFocus={!product} />
      </Labeled>
      <Labeled label={t("fields.kind")}>
        <Select value={kind} onChange={(e) => setKind(e.target.value as "one_time" | "subscription")} className="w-full">
          <option value="subscription">{t("kinds.subscription")}</option>
          <option value="one_time">{t("kinds.one_time")}</option>
        </Select>
      </Labeled>
      <Labeled label={t("fields.displayName")}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={field} />
      </Labeled>
      <div>
        <span className="mb-1.5 block text-xs font-bold text-app-muted">{t("catalog.grants")}</span>
        <EntitlementPicker catalog={catalog} value={entitlements} onChange={setEntitlements} />
      </div>
      <FormButtons busy={busy} error={error} onCancel={product ? () => onDone() : undefined} onRemove={remove} />
    </form>
  );
}

interface PackageDraft {
  key: string;
  playProduct: string;
  playPlan: string;
  appleProduct: string;
  testPrice: string;
}

const toDraft = (pkg: OfferingPackage): PackageDraft => ({
  key: pkg.key,
  playProduct: pkg.play?.productId ?? "",
  playPlan: pkg.play?.plan ?? "",
  appleProduct: pkg.apple?.productId ?? "",
  testPrice: pkg.testPrice ?? "",
});

function OfferingForm({
  catalog,
  offering,
  onDone,
  onRemoved,
}: {
  catalog: Catalog;
  offering?: Catalog["offerings"][number];
  onDone: (key?: string) => void;
  onRemoved?: () => void;
}) {
  const t = useTranslations("appPurchases");
  const write = useCatalogWrite();
  const { busy, error, run } = useForm();
  const [name, setName] = useState(offering?.name ?? "");
  const [key, setKey] = useState(offering?.key ?? "");
  const [current, setCurrent] = useState(offering?.current ?? catalog.offerings.length === 0);
  const [packages, setPackages] = useState<PackageDraft[]>(offering?.packages.map(toDraft) ?? []);
  const playProducts = catalog.products.filter((x) => x.store === "play");
  const appleProducts = catalog.products.filter((x) => x.store === "apple");

  const body = (o: { name: string; current: boolean; packages: PackageDraft[] }) => ({
    name: o.name,
    current: o.current,
    packages: o.packages.map((x) => ({ key: x.key, playProduct: x.playProduct || null, playPlan: x.playPlan || null, appleProduct: x.appleProduct || null, testPrice: x.testPrice.trim() || null })),
  });
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await write("PUT", `/offerings/${encodeURIComponent(key)}`, body({ name, current, packages }));
      onDone(key);
    });
  };
  const remove = offering
    ? () =>
        void run(async () => {
          await write("DELETE", `/offerings/${encodeURIComponent(offering.key)}`);
          onRemoved?.();
          offerUndo(t("removed", { name: offering.name }), async () => {
            await write("PUT", `/offerings/${encodeURIComponent(offering.key)}`, body({ name: offering.name, current: offering.current, packages: offering.packages.map(toDraft) }));
          });
        })
    : undefined;

  const change = (i: number, next: Partial<PackageDraft>) => setPackages((list) => list.map((x, j) => (j === i ? { ...x, ...next } : x)));
  const move = (i: number, by: number) =>
    setPackages((list) => {
      const next = [...list];
      const [x] = next.splice(i, 1);
      next.splice(i + by, 0, x);
      return next;
    });

  return (
    <form onSubmit={save} className="space-y-3">
      <Labeled label={t("fields.name")}>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!offering) setKey(toKey(e.target.value));
          }}
          required
          maxLength={80}
          className={field}
          autoFocus={!offering}
        />
      </Labeled>
      {!offering && (
        <Labeled label={t("fields.key")}>
          <input value={key} onChange={(e) => setKey(e.target.value)} required pattern="[a-z0-9_]{1,40}" className={`${field} font-mono`} />
        </Labeled>
      )}
      <div>
        <span className="mb-1.5 block text-xs font-bold text-app-muted">{t("catalog.current")}</span>
        <div className="inline-flex rounded-xl bg-app-surface-muted p-1">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              type="button"
              onClick={() => setCurrent(v)}
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${current === v ? "bg-app-surface text-app-text shadow-sm" : "text-app-muted"}`}
            >
              {v ? t("yes") : t("no")}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-app-border pt-3">
        <span className="mb-2 block text-xs font-bold text-app-muted">{t("catalog.packages")}</span>
        <ol className="space-y-2">
          {packages.map((pkg, i) => (
            <li key={i} className="space-y-2 rounded-xl border border-app-border p-3">
              <div className="flex items-center gap-1">
                <input
                  value={pkg.key}
                  onChange={(e) => change(i, { key: e.target.value })}
                  required
                  pattern="[a-z0-9_]{1,40}"
                  placeholder={t("fields.packageKey")}
                  aria-label={t("fields.packageKey")}
                  className={`${field} font-mono`}
                />
                <button type="button" aria-label={t("moveUp")} disabled={i === 0} onClick={() => move(i, -1)} className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-app-muted hover:bg-app-surface-muted/40 disabled:opacity-30">
                  <ArrowUp size={13} weight="bold" />
                </button>
                <button type="button" aria-label={t("moveDown")} disabled={i === packages.length - 1} onClick={() => move(i, 1)} className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-app-muted hover:bg-app-surface-muted/40 disabled:opacity-30">
                  <ArrowDown size={13} weight="bold" />
                </button>
                <button type="button" aria-label={t("remove")} onClick={() => setPackages((list) => list.filter((_, j) => j !== i))} className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-app-muted hover:bg-app-surface-muted/40">
                  <Trash size={13} weight="bold" />
                </button>
              </div>
              <div className="grid grid-cols-[1fr_96px] gap-2">
                <Select value={pkg.playProduct} onChange={(e) => change(i, { playProduct: e.target.value })} className="w-full">
                  <option value="">{`${t("stores.play")}: ${t("notSold")}`}</option>
                  {playProducts.map((x) => (
                    <option key={x.productId} value={x.productId}>
                      {`${t("stores.play")}: ${x.name || x.productId}`}
                    </option>
                  ))}
                </Select>
                <input
                  value={pkg.playPlan}
                  onChange={(e) => change(i, { playPlan: e.target.value })}
                  disabled={!pkg.playProduct || playProducts.find((x) => x.productId === pkg.playProduct)?.kind !== "subscription"}
                  placeholder={t("fields.basePlan")}
                  aria-label={t("fields.basePlan")}
                  className={`${field} disabled:opacity-40`}
                />
              </div>
              <Select value={pkg.appleProduct} onChange={(e) => change(i, { appleProduct: e.target.value })} className="w-full">
                <option value="">{`${t("stores.apple")}: ${t("notSold")}`}</option>
                {appleProducts.map((x) => (
                  <option key={x.productId} value={x.productId}>
                    {`${t("stores.apple")}: ${x.name || x.productId}`}
                  </option>
                ))}
              </Select>
              <input
                value={pkg.testPrice}
                onChange={(e) => change(i, { testPrice: e.target.value })}
                maxLength={24}
                placeholder={t("fields.testPrice")}
                aria-label={t("fields.testPrice")}
                className={field}
              />
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setPackages((list) => [...list, { key: "", playProduct: "", playPlan: "", appleProduct: "", testPrice: "" }])}
              className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-dashed border-app-border py-3 text-xs font-bold text-app-muted hover:bg-app-surface-muted/40"
            >
              <Plus size={13} weight="bold" />
              {t("catalog.addPackage")}
            </button>
          </li>
        </ol>
      </div>
      <FormButtons busy={busy} error={error} onCancel={offering ? () => onDone() : undefined} onRemove={remove} />
    </form>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CatalogPage />
    </Suspense>
  );
}

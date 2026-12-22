"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { PremiumButton, TopBar } from "@/components/game/GameParts";
import { LockIcon } from "@/components/icons";
import { Sheet } from "@/components/Sheet";
import { t, type MessageKey } from "@/lib/i18n";
import { money } from "@/lib/market/engine";
import { accepts, buy, capacity, MAX_LEVEL, prices, sell, STALL_ITEMS, upgrade, upgradePrice, type StallState } from "@/lib/market/stall";
import { itemName, MARKET, saveStall, useStall } from "@/lib/market/store";
import { usePremium, usePremiumHidden } from "@/lib/premium";
import { buzz, sounds } from "@/lib/sound";
import { useHydrated } from "@/lib/storage";

type Note = { key: MessageKey; good: boolean; vars?: Record<string, string | number> };

/**
 * Kendi Tezgâhın (Kotlin's MarketStallScreen; Selim, 7 December 2026): the till and what the stall has done, growing the
 * stall, the wholesaler's six products to stock up on. Selling is short work, so it opens in a sheet: the customer, the
 * three prices with what each would earn. Every move is saved. Premium, as in Kotlin; without it the stall shows faded
 * and the door to Premium is the one button.
 */
export default function MarketStallPage() {
  const hydrated = useHydrated();
  const premium = usePremium();
  const stall = useStall();
  const [selling, setSelling] = useState<number | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [refused, setRefused] = useState(false);
  const locked = hydrated && !premium;
  // Where Premium is hidden (the iPhone) the stall isn't offered: an old link lands back at the Pazar.
  const router = useRouter();
  const hidden = usePremiumHidden();
  useEffect(() => {
    if (hidden) router.replace("/games/market");
  }, [hidden, router]);

  /** Saves a move the engine allowed (it returns the same state when not). */
  const apply = (next: StallState, done: Note) => {
    if (next === stall) return false;
    saveStall(next);
    setNote(done);
    return true;
  };
  const onBuy = (i: number) => {
    if (apply(buy(stall, i), { key: "market.stall.bought", good: true, vars: { item: itemName(STALL_ITEMS[i].item) } })) sounds.tap();
  };
  const onUpgrade = () => {
    const next = upgrade(stall);
    if (apply(next, { key: "market.stall.grown", good: true, vars: { n: capacity(next) } })) sounds.level();
  };
  const onSell = (i: number, price: number) => {
    // The customer won't pay more than the fair price: the sale doesn't happen, the sheet stays.
    if (!accepts(i, price)) {
      setRefused(true);
      sounds.wrong();
      buzz(60);
      return;
    }
    if (apply(sell(stall, i, price), { key: "market.stall.sold", good: true, vars: { v: money(price - STALL_ITEMS[i].wholesale) } })) {
      sounds.coin();
      closeSale();
    }
  };
  const openSale = (i: number) => {
    setRefused(false);
    setSelling(i);
  };
  const closeSale = () => {
    setSelling(null);
    setRefused(false);
  };

  const cap = capacity(stall);
  const maxed = stall.level >= MAX_LEVEL;

  return (
    <main className="market world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar title={t("market.stall.name")} back="/games/market" />

        <div className={locked ? "pointer-events-none opacity-35 select-none" : ""} inert={locked}>
          <p className="mb-3 text-center text-sm font-bold text-ink-soft">{t("market.stall.goal")}</p>

          <section className="grid grid-cols-3 gap-2">
            <div className="col-span-3 rounded-[18px] bg-tone p-4">
              <p className="text-sm text-ink-soft">{t("market.stall.wallet")}</p>
              <p className="text-3xl font-black text-gold tabular-nums">{hydrated ? money(stall.wallet) : ""}</p>
              <p className="mt-1 font-bold tabular-nums" style={{ color: MARKET.turquoise }}>
                {t("market.stall.profit")}: {hydrated ? money(stall.profit) : ""}
              </p>
            </div>
            <Info label={t("market.stall.level")} value={hydrated ? `${stall.level}/${MAX_LEVEL}` : ""} />
            <Info label={t("market.stall.capacity")} value={hydrated ? String(cap) : ""} />
            <Info label={t("market.stall.sales")} value={hydrated ? String(stall.sales) : ""} />
          </section>

          <Button kind="quiet" size="md" className="mt-2.5 w-full" disabled={maxed || stall.wallet < upgradePrice(stall)} onClick={onUpgrade}>
            {maxed ? t("market.stall.maxed") : t("market.stall.upgrade", { price: money(upgradePrice(stall)) })}
          </Button>

          {note && (
            <p role="status" className="anim-fade mt-3 rounded-xl p-3 text-sm font-bold" style={{ background: note.good ? MARKET.good : MARKET.bad }}>
              {t(note.key, note.vars)}
            </p>
          )}

          <h2 className="mt-4 mb-2 text-sm font-bold text-ink-soft">{t("market.stall.stockUp")}</h2>
          <ul className="grid grid-cols-2 gap-2.5 pb-6">
            {STALL_ITEMS.map((x, i) => {
              const name = itemName(x.item);
              const q = stall.stock[i];
              return (
                <li key={x.item} className="flex flex-col gap-1.5 rounded-[18px] border border-line bg-card p-3">
                  <p className="truncate font-bold">{name}</p>
                  <p className="text-sm font-bold text-gold tabular-nums">{t("market.stall.cost", { price: money(x.wholesale) })}</p>
                  <p className="text-sm text-ink-soft tabular-nums">{t("market.stall.inStock", { n: q, of: cap })}</p>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <StallButton label={t("market.stall.buyLabel", { item: name })} enabled={q < cap && stall.wallet >= x.wholesale} onPress={() => onBuy(i)}>
                      {t("market.stall.buy")}
                    </StallButton>
                    <StallButton label={t("market.stall.sellLabel", { item: name })} enabled={q > 0} onPress={() => openSale(i)}>
                      {t("market.stall.sell")}
                    </StallButton>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {locked && (
          <div className="dock pb-safe-5 sticky bottom-0 z-10 -mx-4 mt-auto px-4 pt-6">
            <p className="mb-2 flex items-center justify-center gap-1.5 text-sm font-bold text-[#fcd34d]">
              <LockIcon size={16} />
              {t("premium.locked")}
            </p>
            <PremiumButton />
          </div>
        )}
      </div>

      <Sheet open={selling !== null} onClose={closeSale} title={t("market.stall.customer")}>
        {selling !== null && (
          <div className="flex flex-col gap-3">
            <p className="font-bold">
              {t("market.stall.offer", {
                item: itemName(STALL_ITEMS[selling].item),
                cost: money(STALL_ITEMS[selling].wholesale),
                fair: money(STALL_ITEMS[selling].fair),
              })}
            </p>
            <p className="text-sm text-ink-soft tabular-nums">{t("market.stall.inStock", { n: stall.stock[selling], of: cap })}</p>
            <ul className="flex flex-col gap-2">
              {prices(selling).map((price) => {
                const fair = accepts(selling, price);
                return (
                  <li key={price}>
                    <button
                      type="button"
                      onClick={() => onSell(selling, price)}
                      className="press flex min-h-14 w-full items-center justify-between gap-3 rounded-[14px] border border-line bg-tone px-4 text-left"
                    >
                      <span className="text-lg font-extrabold tabular-nums">{t("market.stall.sellAt", { price: money(price) })}</span>
                      <span className="text-sm text-ink-soft tabular-nums">
                        {fair ? t("market.stall.gain", { v: money(price - STALL_ITEMS[selling].wholesale) }) : t("market.stall.tooDear")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {refused && (
              <p role="status" className="anim-fade rounded-xl p-3 text-sm font-bold" style={{ background: MARKET.bad }}>
                {t("market.stall.refused")}
              </p>
            )}
          </div>
        )}
      </Sheet>
    </main>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] border border-line bg-[#1b4962] px-3 py-2">
      <p className="text-xs text-[#aeede4]">{label}</p>
      <p className="text-lg font-black tabular-nums">{value}</p>
    </div>
  );
}

function StallButton({ label, enabled, onPress, children }: { label: string; enabled: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={!enabled}
      onClick={onPress}
      className="press flex min-h-11 items-center justify-center rounded-xl border border-[#51e4cb] font-bold disabled:opacity-40"
    >
      {children}
    </button>
  );
}

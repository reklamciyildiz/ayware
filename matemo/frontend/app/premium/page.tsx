"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { TopBar } from "@/components/game/GameParts";
import { BookIcon, CheckIcon, CrownIcon, FaceIcon, GamepadIcon, InfinityIcon, StarFilledIcon, StoreIcon } from "@/components/icons";
import { ParentGate } from "@/components/ParentGate";
import { buy, canBuy, loadOffers, manageSubscription, restore, storeName, type BuyResult, type Offer } from "@/lib/billing";
import { t, type MessageKey } from "@/lib/i18n";
import { codeActive, DAILY_BONUS, FREE_MAZE_ROUNDS, FREE_SHOPS, premiumHiddenHere, useCodeState, usePremium, usePremiumState, type Plan } from "@/lib/premium";
import { activateCode, canUseCodes, type CodeResult } from "@/lib/premium-code";
import { resetTestPurchases, testStoreOpen } from "@/lib/purchases";
import { useHydrated } from "@/lib/storage";

/**
 * Premium (the Kotlin app's PremiumAdventureUI, without its paragraphs): what it opens, Play's plans with Play's prices,
 * one button. The purchase waits behind the grown-up's door. On the web nothing is sold: Premium is bought in the
 * phone app; the phone's store sells it (Google Play, the App Store on the iPhone since 22 December 2026). A premium code (lib/premium-code.ts) is entered under the buttons, behind the same door.
 *
 * On the dev server the web page sells from the local backend's test store instead (Selim, 10 December 2026: "localde
 * deneme amaçlı buraya demo şeyleri koyalım"): the same plans and door, no price and no payment, a line saying so, and
 * a link that takes the test purchases back (lib/purchases.ts).
 */
/** Apple's standard licence agreement, which the App Store listing also names. */
const APPLE_EULA = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

const PLAY_URL = "https://play.google.com/store/apps/details?id=com.yigit033.matematikmacarasi";

const OPENS: { icon: React.ReactNode; title: MessageKey; free: MessageKey; vars?: Record<string, number> }[] = [
  { icon: <GamepadIcon size={22} />, title: "premium.opens.tiers", free: "premium.free.tiers" },
  { icon: <BookIcon size={22} />, title: "premium.opens.lessons", free: "premium.free.lessons" },
  { icon: <InfinityIcon size={22} />, title: "premium.opens.maze", free: "premium.free.maze", vars: { n: FREE_MAZE_ROUNDS } },
  { icon: <StoreIcon size={22} />, title: "premium.opens.shops", free: "premium.free.shops", vars: { n: FREE_SHOPS } },
  { icon: <FaceIcon size={22} />, title: "premium.opens.avatars", free: "premium.free.avatars" },
  { icon: <StarFilledIcon size={22} />, title: "premium.opens.bonus", free: "premium.free.bonus", vars: { n: DAILY_BONUS } },
];

export default function PremiumPage() {
  const hydrated = useHydrated();
  const premium = usePremium();
  const state = usePremiumState();
  const native = hydrated && canBuy();
  const [testStore, setTestStore] = useState(false);
  const sells = native || testStore;
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [plan, setPlan] = useState<Plan>("yearly");
  const [gate, setGate] = useState<"buy" | "code" | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BuyResult | "restored" | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const codeState = useCodeState();
  const fromCode = hydrated && codeActive(codeState, Date.now());
  const codes = hydrated && canUseCodes();

  const load = () => {
    setOffers(null);
    void loadOffers().then((list) => {
      setOffers(list);
      if (list.length && !list.some((o) => o.plan === plan)) setPlan(list[0].plan);
    });
  };
  useEffect(() => {
    if (hydrated && !native && !premiumHiddenHere()) void testStoreOpen().then(setTestStore);
  }, [hydrated, native]);
  useEffect(() => {
    if (sells && !premium) load();
    // Loaded once the device is known; a plan change doesn't reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sells, premium]);

  const chosen = offers?.find((o) => o.plan === plan);
  const subscribed = hydrated && !!state.subscription && !state.lifetime;

  const purchase = async () => {
    if (!chosen) return;
    setBusy(true);
    setResult(await buy(chosen));
    setBusy(false);
  };

  const resetTest = async () => {
    setBusy(true);
    setResult(null);
    await resetTestPurchases();
    setBusy(false);
  };

  // The test store's: takes the test purchases back, to buy again.
  const resetLink = testStore && (
    <button
      type="button"
      disabled={busy}
      onClick={() => void resetTest()}
      className="mx-auto min-h-9 px-3 text-xs font-bold text-ink-soft underline underline-offset-2 disabled:opacity-50"
    >
      {t("premium.test.reset")}
    </button>
  );

  return (
    <main className="world min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-10">
        <TopBar title={t("premium.title")} back="/profile" />

        {/* No headline card (Selim, 10 December 2026: "Bütün macera açılsın"a gerek yok, üstte açıklama olmasın): the
            list says what Premium opens; only when it is on, one line says so. */}
        {hydrated && premium && (
          <p className="mb-3 flex items-center gap-2 font-extrabold text-[#fcd34d]">
            <CrownIcon size={22} />
            {t("premium.on")}
          </p>
        )}

        <ul className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card">
          {OPENS.map(({ icon, title, free, vars }) => (
            <li key={title} className="flex min-h-15 items-center gap-3 border-b border-line px-3.5 py-2.5 last:border-b-0">
              <span className="text-[#fcd34d]">{icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">{t(title, vars)}</span>
                <span className="block text-sm text-ink-soft">{t(free, vars)}</span>
              </span>
            </li>
          ))}
        </ul>

        {hydrated && premium ? (
          <>
            {fromCode && <p className="mt-5 text-center font-bold text-[#fcd34d]">{t("premium.code.active")}</p>}
            {subscribed && (
              <Button kind="quiet" className="mt-5" onClick={() => void manageSubscription()}>
                {t("premium.manage", { store: storeName() })}
              </Button>
            )}
            {testStore && <div className="mt-5 flex flex-col">{resetLink}</div>}
          </>
        ) : !hydrated ? null : premiumHiddenHere() ? (
          <p className="mt-5 text-center font-bold text-ink-soft">{t("premium.soon")}</p>
        ) : !sells ? (
          <div className="mt-5">
            <p className="mb-3 text-center font-bold text-ink-soft">{t("premium.phoneOnly")}</p>
            <a href={PLAY_URL} target="_blank" rel="noreferrer" className="press flex min-h-14 items-center justify-center rounded-2xl bg-accent px-5 text-lg font-bold text-accent-ink">
              {t("premium.openPlay")}
            </a>
          </div>
        ) : (
          <>
            {testStore && <p className="mt-5 rounded-2xl border border-dashed border-line px-4 py-3 text-center text-sm font-bold text-ink-soft">{t("premium.test.note")}</p>}
            <div role="radiogroup" aria-label={t("premium.plans")} className="mt-5 flex flex-col gap-2">
              {offers === null ? (
                <p className="py-4 text-center text-ink-soft">{t("premium.loading")}</p>
              ) : offers.length === 0 ? (
                <div className="py-2 text-center">
                  <p className="text-ink-soft">{t("premium.noOffers", { store: storeName() })}</p>
                  <Button kind="quiet" size="md" className="mt-3" onClick={load}>
                    {t("premium.retry")}
                  </Button>
                </div>
              ) : (
                offers.map((offer) => (
                  <PlanRow key={offer.plan} offer={offer} chosen={offer.plan === plan} onPick={() => setPlan(offer.plan)} />
                ))
              )}
            </div>
            {result && result !== "canceled" && <p className="mt-3 text-center font-bold text-[#fcd34d]">{t(`premium.result.${result}` as MessageKey, { store: storeName() })}</p>}
            {codeOpen && <CodeForm />}

            <div className="mt-4 flex flex-col gap-1.5">
              {/* Small, as in Everydle (Selim, 7 December 2026): restoring, the renewal terms, the privacy policy. */}
              {resetLink}
              {native && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await restore();
                    setBusy(false);
                    setResult("restored");
                  }}
                  className="mx-auto min-h-9 px-3 text-xs font-bold text-ink-soft underline underline-offset-2 disabled:opacity-50"
                >
                  {t("premium.restore")}
                </button>
              )}
              {codes && !codeOpen && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setGate("code")}
                  className="mx-auto min-h-9 px-3 text-xs font-bold text-ink-soft underline underline-offset-2 disabled:opacity-50"
                >
                  {t("premium.code.open")}
                </button>
              )}
              {chosen && !chosen.test && chosen.plan !== "lifetime" && (
                <p className="text-center text-[11px] leading-snug text-ink-soft">{t(storeName() === "App Store" ? "premium.terms.ios" : "premium.terms")}</p>
              )}
              {/* App Store rule 3.1.2: a subscription's page links to the terms of use (Apple's standard EULA) and the privacy policy. */}
              {chosen && !chosen.test && chosen.plan !== "lifetime" && storeName() === "App Store" && (
                <a href={APPLE_EULA} target="_blank" rel="noreferrer" className="mx-auto min-h-8 px-3 text-[11px] font-bold text-ink-soft underline underline-offset-2">
                  {t("premium.eula")}
                </a>
              )}
              <Link href="/privacy" className="mx-auto min-h-8 px-3 text-[11px] font-bold text-ink-soft underline underline-offset-2">
                {t("privacy.link")}
              </Link>
            </div>
            {/* Only the button stays on screen (Selim, 10 December 2026: the lines under it, always open, covered the
                page). The small lines come before it, so the button ends the page and its ground meets the page's
                (under it they sat on another blue). */}
            <div className="dock pb-safe-5 sticky bottom-0 z-10 -mx-4 mt-auto flex flex-col px-4 pt-6">
              <Button disabled={!chosen || busy} onClick={() => setGate("buy")}>
                <CrownIcon size={22} />
                {t("premium.buy")}
              </Button>
            </div>
          </>
        )}
      </div>
      <ParentGate
        open={gate !== null}
        onClose={() => setGate(null)}
        onPass={() => {
          const next = gate;
          setGate(null);
          if (next === "buy") void purchase();
          if (next === "code") setCodeOpen(true);
        }}
      />
    </main>
  );
}

/** The code, typed by the grown-up (Kotlin's "Premium Kodunu Etkinleştir"); on success the page turns to "Premium açık". */
function CodeForm() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CodeResult | null>(null);

  const submit = async () => {
    if (busy || !code.trim()) return;
    setBusy(true);
    setResult(null);
    const next = await activateCode(code);
    setBusy(false);
    if (next !== "done") setResult(next);
  };

  return (
    <section className="mt-5 rounded-2xl border border-line bg-card p-4">
      <h3 className="font-extrabold">{t("premium.code.title")}</h3>
      <p className="mt-1 text-sm text-ink-soft">{t("premium.code.hint")}</p>
      <input
        value={code}
        onChange={(e) => {
          setCode(e.target.value);
          setResult(null);
        }}
        onKeyDown={(e) => e.key === "Enter" && void submit()}
        placeholder={t("premium.code.placeholder")}
        aria-label={t("premium.code.placeholder")}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={128}
        className="mt-3 h-14 w-full rounded-2xl border border-line bg-tone px-4 text-center text-lg font-black tracking-wider text-ink outline-none focus:border-accent"
        aria-invalid={result === "invalid"}
      />
      {result && <p className="mt-2 text-center text-sm font-bold text-[#fcd34d]">{t(`premium.code.result.${result}` as MessageKey)}</p>}
      <Button size="md" className="mt-3 w-full" disabled={busy || !code.trim()} onClick={() => void submit()}>
        {t("premium.code.submit")}
      </Button>
    </section>
  );
}

function PlanRow({ offer, chosen, onPick }: { offer: Offer; chosen: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      onClick={onPick}
      className={`press flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left ${chosen ? "border-[#fcd34d] bg-[#fcd34d]/10" : "border-line bg-card"}`}
    >
      <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${chosen ? "border-[#fcd34d] bg-[#fcd34d] text-[#4a2c05]" : "border-[#3b6ea5]"}`}>
        {chosen && <CheckIcon size={16} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-extrabold">
          {t(`premium.plan.${offer.plan}` as MessageKey)}
          {offer.plan === "yearly" && <span className="rounded-md bg-[#fcd34d] px-1.5 py-0.5 text-xs font-black text-[#4a2c05]">{t("premium.best")}</span>}
        </span>
        <span className="block text-sm text-ink-soft">{t(`premium.per.${offer.plan}` as MessageKey)}</span>
      </span>
      <span className="text-lg font-black tabular-nums">{offer.price || t("premium.test.price")}</span>
    </button>
  );
}

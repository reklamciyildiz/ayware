"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, LobbyNote, RoundRow, TierCount } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { ChevronRightIcon, LockIcon, StarRow } from "@/components/icons";
import { MarketTile } from "@/components/market/MarketTile";
import { Dialog } from "@/components/Sheet";
import { t, type MessageKey } from "@/lib/i18n";
import { MARKET_BOARD as BOARD, TOUR_BOARD } from "@/lib/market/board";
import { begin, beginEndless, beginTour, DECISIONS, DIFFICULTIES, gameGrade, money, phaseIndex, rightDecisions, SHOPS, type MarketRun } from "@/lib/market/engine";
import { MARKET, marketStore, shopName, tierName, tourShops, useStall } from "@/lib/market/store";
import { shopNeedsPremium, usePremium, usePremiumHidden } from "@/lib/premium";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * The market's entrance, as the Kotlin app's market map: the picture, the difficulty, the tour through the shops in
 * turn (3 shops, 10 with Premium), the ten shops with what each teaches and its best stars, Kendi Tezgâhın, start.
 * Without Premium the first three shops are open and the stall is locked, as in Kotlin. The shops are the grade's
 * (lib/market/content.ts): each says what it asks in the child's grade, and the grade can be changed here.
 */
export default function MarketLobbyPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const choice = marketStore.useChoice();
  const records = marketStore.useRecords();
  const unfinished = marketStore.useRun();
  const premium = usePremium();
  // Without Premium the first three shops are open (Kotlin's PremiumFeaturePolicy); the others show a lock.
  const shopLocked = (shop: number) => hydrated && !premium && shopNeedsPremium(shop);
  // Where Premium is hidden (the iPhone) its shops, the stall and the endless trip (it asks for all ten) aren't shown,
  // and a hidden shop chosen before goes back to the first.
  const hidden = usePremiumHidden();
  const chosenHidden = hidden && shopLocked(SHOPS.indexOf(choice.shop));
  useEffect(() => {
    if (chosenHidden) marketStore.saveChoice({ ...choice, shop: SHOPS[0] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenHidden]);
  const stall = useStall();
  const [confirmReplace, setConfirmReplace] = useState(false);
  const grade = useGrade();
  const [gradeOpen, setGradeOpen] = useState(false);
  const g = gameGrade(hydrated ? grade : null);
  const tier = choice.difficulty;
  const inTier = hydrated ? BOARD.tierStars(records, tier) : 0;
  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  // The difficulty's endless trip is picked like a shop, once its ten shops are finished.
  const endless = hydrated && BOARD.endlessOpen(records, tier) && choice.endless === true;
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;
  // The tour (Kotlin's journey) is picked like a shop; its length is what this device may play now.
  const tour = !endless && choice.tour === true;
  const tourLength = tourShops(hydrated && premium);

  const start = () => {
    const profileGrade = readGrade();
    if (profileGrade === null) {
      setGradeOpen(true);
      return;
    }
    const now = Date.now();
    marketStore.saveRun(
      endless
        ? beginEndless(now, tier, profileGrade)
        : tour
          ? beginTour(now, tier, tourLength, profileGrade)
          : begin(now, SHOPS.indexOf(choice.shop), tier, profileGrade),
    );
    router.push("/games/market/play");
  };
  const unfinishedLabel = unfinished && {
    level: shopName(unfinished.shop),
    stage: phaseIndex(unfinished),
    total: DECISIONS,
  };
  const resumeText =
    unfinished && unfinishedLabel
      ? unfinished.endless
        ? `${tierName(unfinished.difficulty)} ${t("endless.name").toLocaleLowerCase("tr")} · ${t("endless.count", { n: rightDecisions(unfinished) })}`
        : unfinished.tour
          ? t("market.tour.unfinished", tourAt(unfinished))
          : t("play.unfinished", unfinishedLabel)
      : null;

  return (
    <main className="market world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar
          title={t("market.name")}
          back="/"
          right={<GradeChip grade={hydrated ? grade : null} onClick={() => setGradeOpen(true)} />}
        />

        <div className="h-36 w-full overflow-hidden rounded-[23px]">
          <MarketTile wide className="block size-full" />
        </div>
        <p className="mt-2 text-center text-sm font-bold text-ink-soft">{t("market.goal")}</p>
        <p className="mt-1 text-center text-sm text-ink-soft">{t(`market.gradeNote.${g}` as MessageKey)}</p>

        <div className="mt-3">
          <Segmented
            label={t("tier.label")}
            icon={rankIcon}
            options={DIFFICULTIES}
            value={choice.difficulty}
            onChange={(difficulty) => marketStore.saveChoice({ ...choice, difficulty })}
            name={tierName}
            aside={<TierCount tier={tierName(tier)} n={inTier} of={BOARD.perTier} hydrated={hydrated} />}
          />
        </div>
        <LobbyNote allDone={allDone} nextTier={nextTier === undefined ? null : { done: tierName(tier), next: tierName(nextTier) }} />

        <TierPager tiers={DIFFICULTIES} tier={tier} onChange={(next) => marketStore.saveChoice({ ...choice, difficulty: next })} className="mt-4">
          {(page) => (
            <ul role="radiogroup" aria-label={t("market.shops")} className="grid grid-cols-2 gap-2">
              {/* First the tour through the shops (Kotlin's main button), open to everyone at its length. */}
              <li className="col-span-2">
                <RoundRow
                  art={<TourArt n={tourLength} />}
                  name={t("market.tour.name", { n: tourLength })}
                  detail={t("market.tour.detail", { n: tourLength * DECISIONS })}
                  stars={hydrated ? TOUR_BOARD.best(records, "tour", page) : 0}
                  chosen={tour && page === tier}
                  onPick={() => marketStore.saveChoice({ ...choice, tour: true, endless: false })}
                />
              </li>
              {SHOPS.map((shop, i) => {
                if (hidden && shopLocked(i)) return null;
                const chosen = !endless && !tour && shop === choice.shop;
                const best = hydrated ? BOARD.best(records, shop, page) : 0;
                return (
                  <li key={shop}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={chosen}
                      onClick={() => marketStore.saveChoice({ ...choice, shop, endless: false, tour: false })}
                      className={`press flex h-full w-full flex-col items-start gap-1 rounded-[17px] border p-3 text-left ${
                        chosen ? "border-gold bg-chosen" : "border-line bg-card"
                      }`}
                    >
                      {shopLocked(i) ? (
                        <span className="flex size-7 items-center justify-center rounded-full bg-[#0d2b4f] text-[#fcd34d]" aria-label={t("premium.locked")}>
                          <LockIcon size={15} />
                        </span>
                      ) : (
                        <span className="flex size-7 items-center justify-center rounded-full bg-[#ffd87d] text-sm font-black text-[#2c3c4c]">{i + 1}</span>
                      )}
                      <span className="font-black leading-tight">{t(`market.shop.${shop}` as MessageKey)}</span>
                      <span className="text-sm text-ink-soft">{t(`market.topic.${g}.${shop}` as MessageKey)}</span>
                      <span className="mt-auto pt-1">
                        <StarRow earned={best} size={16} />
                      </span>
                    </button>
                  </li>
                );
              })}
              {/* After the board: the trip with no last shop. Shown locked before, so the goal says what it opens. */}
              {!hidden && (
                <li className="col-span-2">
                  <EndlessRow
                    open={hydrated && BOARD.endlessOpen(records, page)}
                    finished={hydrated ? BOARD.finished(records, page) : 0}
                    of={BOARD.places.length}
                    record={hydrated ? BOARD.farthest(records, page) : 0}
                    chosen={endless && page === tier}
                    onPick={() => marketStore.saveChoice({ ...choice, endless: true, tour: false })}
                    hydrated={hydrated}
                  />
                </li>
              )}
            </ul>
          )}
        </TierPager>

        {/* Kendi Tezgâhın: the child's own stall, the same at every difficulty, so outside the pages. Premium (Kotlin). */}
        {!hidden && (
          <Link href="/games/market/stall" className="press mt-4 flex w-full items-center gap-3 rounded-[14px] border border-line bg-card p-3 text-left">
            <span className="block size-14 shrink-0 overflow-hidden rounded-[11px]">
              <MarketTile className="block size-full" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-black">{t("market.stall.name")}</span>
              <span className="flex items-center gap-1.5 text-sm text-ink-soft">
                {!hydrated ? null : premium ? (
                  t("market.stall.row", { wallet: money(stall.wallet), level: stall.level })
                ) : (
                  <>
                    <LockIcon size={14} />
                    {t("premium.locked")}
                  </>
                )}
              </span>
            </span>
            <ChevronRightIcon size={22} />
          </Link>
        )}

        <StartDock
          locked={!endless && !tour && shopLocked(SHOPS.indexOf(choice.shop))}
          resume={hydrated ? resumeText : null}
          startLabel={tour ? t("market.tour.start") : t("market.start")}
          onStart={start}
          onContinue={() => router.push("/games/market/play")}
          onNew={() => setConfirmReplace(true)}
        />
      </div>

      <Dialog
        open={confirmReplace}
        onClose={() => setConfirmReplace(false)}
        title={t("play.replace.title")}
        actions={
          <>
            <Button
              onClick={() => {
                setConfirmReplace(false);
                start();
              }}
            >
              {t("play.replace.confirm")}
            </Button>
            <Button kind="quiet" onClick={() => setConfirmReplace(false)}>
              {t("common.cancel")}
            </Button>
          </>
        }
      >
        {unfinished &&
          unfinishedLabel &&
          (unfinished.endless
            ? t("endless.replace", { n: rightDecisions(unfinished) })
            : unfinished.tour
              ? t("market.tour.replace", tourAt(unfinished))
              : t("play.replace.body", unfinishedLabel))}
      </Dialog>
      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} grade={grade} />
    </main>
  );
}

/** Where a tour stands: its length and the shop it is at, counted from one. */
const tourAt = (run: MarketRun) => ({ n: run.tour ?? 0, at: run.shop + 1 });

/** The tour's picture: how many shops it goes through. */
function TourArt({ n }: { n: number }) {
  return (
    <span className="flex size-full items-center justify-center text-2xl font-black" style={{ background: MARKET.dark, color: MARKET.orange }}>
      {n}
    </span>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { BoardNote, endlessResultText, goalText } from "@/components/game/Board";
import { ResultView } from "@/components/game/GameParts";
import { BulbIcon, MissIcon, TargetIcon } from "@/components/icons";
import { MarketTile } from "@/components/market/MarketTile";
import { t, type MessageKey } from "@/lib/i18n";
import { MARKET_BOARD as BOARD, TOUR_BOARD } from "@/lib/market/board";
import { begin, beginEndless, beginTour, rightDecisions, score, SHOPS, stars, type Shop } from "@/lib/market/engine";
import { marketStore, shopName, tierName, tourShops } from "@/lib/market/store";
import { usePremium } from "@/lib/premium";
import { readGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

const placeName = (shop: Shop) => t(`market.shop.${shop}` as MessageKey);

export default function MarketResultPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const result = marketStore.useLastResult();
  const records = marketStore.useRecords();
  const premium = usePremium();
  const shop = result ? SHOPS[result.shop] : null;
  const goal = useMemo(
    () => (result && shop && !result.endless && !result.tour ? BOARD.next(records, shop, result.difficulty) : null),
    [records, result, shop],
  );
  // This run finished the difficulty's tenth shop for the first time: its endless trip just opened.
  const opened = !!result && !!shop && !result.endless && !result.tour && BOARD.justOpened(records, shop, result.difficulty);

  useEffect(() => {
    if (hydrated && !result) router.replace("/games/market");
  }, [hydrated, result, router]);

  // The lobby opens on the next goal, so "back" then start plays it; once every star is in, on the endless trip.
  useEffect(() => {
    if (!goal || !result || !shop) return;
    if (opened || goal.kind === "all") marketStore.saveChoice({ shop, difficulty: result.difficulty, endless: true });
    else marketStore.saveChoice({ shop: goal.place, difficulty: goal.tier });
  }, [goal, opened, result, shop]);

  // After a tour the lobby stays on the tour at its difficulty, so "back" then start goes round again.
  useEffect(() => {
    if (result?.tour) marketStore.saveChoice({ shop: SHOPS[0], difficulty: result.difficulty, tour: true });
  }, [result]);

  if (!result) return <main className="market world min-h-dvh" />;

  const art = (
    <div className="h-24 w-full overflow-hidden rounded-[22px]">
      <MarketTile className="block size-full" />
    </div>
  );

  if (result.endless) {
    const count = rightDecisions(result);
    return (
      <main className="market world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${tierName(result.difficulty)} · ${t("endless.name")}`}
          title={t("endless.done")}
          stars={null}
          score={score(result)}
          scoreText={t("endless.count", { n: count })}
          counts={[
            { icon: <TargetIcon size={22} />, value: result.visits ?? 0, label: t("market.endless.shops") },
            { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
            { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
          ]}
          onAgain={() => {
            marketStore.saveRun(beginEndless(Date.now(), result.difficulty, readGrade() ?? result.grade ?? null));
            router.replace("/games/market/play");
          }}
          back="/games/market"
          more={hydrated ? <BoardNote className="mt-4">{endlessResultText(count, BOARD.farthest(records, result.difficulty))}</BoardNote> : null}
        />
      </main>
    );
  }

  if (result.tour) {
    const best = hydrated ? TOUR_BOARD.best(records, "tour", result.difficulty) : 3;
    return (
      <main className="market world flex min-h-dvh flex-col">
        <ResultView
          art={art}
          level={`${t("market.tour.name", { n: result.tour })} · ${tierName(result.difficulty)}`}
          title={t("market.tour.done")}
          stars={stars(result)}
          score={score(result)}
          counts={[
            { icon: <TargetIcon size={22} />, value: result.perfect, label: t("market.perfect") },
            { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
            { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
          ]}
          onAgain={() => {
            marketStore.saveRun(beginTour(Date.now(), result.difficulty, tourShops(premium), readGrade() ?? result.grade ?? null));
            router.replace("/games/market/play");
          }}
          back="/games/market"
          more={best < 3 ? <BoardNote className="mt-4">{t("board.goal.againRound")}</BoardNote> : null}
        />
      </main>
    );
  }

  return (
    <main className="market world flex min-h-dvh flex-col">
      <ResultView
        art={art}
        level={`${shopName(result.shop)} · ${tierName(result.difficulty)}`}
        title={t("market.done")}
        stars={stars(result)}
        score={score(result)}
        counts={[
          { icon: <TargetIcon size={22} />, value: result.perfect, label: t("market.perfect") },
          { icon: <MissIcon size={22} />, value: result.errors, label: t("result.misses") },
          { icon: <BulbIcon size={22} />, value: result.hints, label: t("play.hint") },
        ]}
        onAgain={() => {
          marketStore.saveRun(begin(Date.now(), result.shop, result.difficulty, readGrade() ?? result.grade ?? null));
          router.replace("/games/market/play");
        }}
        back="/games/market"
        more={
          hydrated && goal ? (
            <BoardNote className="mt-4">
              {opened ? t("endless.opened", { tier: tierName(result.difficulty) }) : goalText(goal, tierName, placeName)}
            </BoardNote>
          ) : null
        }
      />
    </main>
  );
}

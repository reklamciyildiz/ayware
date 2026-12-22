"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { BulbIcon } from "@/components/icons";
import { t, type MessageKey } from "@/lib/i18n";
import {
  basketTotal,
  checkBasket,
  choose,
  decisionsOf,
  hint,
  money,
  mostOf,
  PHASES,
  phaseIndex,
  rightDecisions,
  sceneOfRun,
  setQuantity,
  type Label,
  type MarketRun,
  type Product,
  type Scene,
} from "@/lib/market/engine";
import { itemName, MARKET, marketStore, say, sayLabel, shopName, unitName } from "@/lib/market/store";
import { formatNumber } from "@/lib/operations/curriculum";
import { buzz, sounds } from "@/lib/sound";

type Note = { key: MessageKey; good: boolean; vars?: Record<string, string | number> } | { text: string; good: boolean };

/** How much of a product: "2", or "1,5 kg" when a tap is half a kilo. */
const amountOf = (p: Product, q: number) => formatNumber(q * (p.step ?? 1));

/**
 * A shop, as the Kotlin app's market screen: the four steps on top, the budget and the basket, then the task: fill the
 * basket from the list, find the total, the change, the shop's extra question. One hint per task. Every move is saved.
 * In a tour the shops come one after another, the finished ones marked in a row of stops (Kotlin's journey bar).
 */
export default function MarketPlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<MarketRun | null>(null);
  const [note, setNote] = useState<Note | null>(null);

  useEffect(() => {
    const saved = marketStore.readRun();
    if (!saved) {
      router.replace("/games/market");
      return;
    }
    setRun(saved);
  }, [router]);

  const scene = useMemo(() => (run ? sceneOfRun(run) : null), [run?.seed, run?.shop, run?.difficulty, run?.visits, run?.grade]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!run || !scene) return <main className="market world min-h-dvh" />;

  const update = (next: MarketRun, linger = false) => {
    setRun(next);
    if (next.completed) {
      if (!next.endless) sounds.victory();
      marketStore.finish(next);
      // The worked answer of the shop's question stays a moment longer to be read.
      window.setTimeout(() => router.replace("/games/market/result"), linger ? 2600 : 1100);
    } else marketStore.saveRun(next);
  };
  /** A checked answer: the sound, the note under it. */
  const judged = (next: MarketRun, ok: MessageKey, no: MessageKey) => {
    if (next === run) return;
    const good = next.errors === run.errors;
    if (good) sounds.correct();
    else {
      sounds.wrong();
      buzz(60);
    }
    // Endless or a tour: the shop's last answer opened the next shop.
    const moved = good && run.phase === "bonus" && (next.completed || next.shop !== run.shop || next.visits !== run.visits);
    // The shop's question answered: its working, then (in a tour or the endless trip) the next shop.
    const worked = moved && run.v === 2 ? say(scene.bonus.explanation) : null;
    const nextShop = !next.completed && moved ? t("market.endless.next", { shop: shopName(next.shop) }) : null;
    setNote(
      worked
        ? { text: [worked, nextShop].filter(Boolean).join(" "), good }
        : next.completed
          ? null
          : nextShop
            ? { text: nextShop, good }
            : { key: good ? ok : no, good },
    );
    update(next, worked !== null);
  };
  const pick = (value: number) =>
    judged(
      choose(run, scene, value),
      `market.ok.${run.phase}` as MessageKey,
      `market.no.${run.phase}` as MessageKey,
    );
  const most = mostOf(run.v === 2 ? run.grade : undefined);

  const total = basketTotal(run, scene);
  const step = phaseIndex(run);

  return (
    <main className="market world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5">
        <TopBar
          title={run.tour ? t("market.tour.at", { at: run.shop + 1, n: run.tour, shop: shopName(run.shop) }) : shopName(run.shop)}
          back="/games/market"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: rightDecisions(run) })}</span>
                <Lives left={run.lives ?? 0} size={20} />
              </span>
            ) : undefined
          }
        />

        {run.tour && <TourStops n={run.tour} done={run.completed ? run.tour : run.shop} />}

        <ol className="grid grid-cols-4 gap-1.5">
          {PHASES.map((phase, i) => (
            <li
              key={phase}
              aria-current={i === step ? "step" : undefined}
              className={`rounded-[10px] px-1 py-2 text-center text-xs font-bold ${
                i === step ? "bg-accent text-accent-ink" : i < step ? "bg-[#377f77] text-ink" : "bg-tone text-ink-soft"
              }`}
            >
              {t(`market.step.${phase}` as MessageKey)}
            </li>
          ))}
        </ol>

        <div className="grid grid-cols-2 gap-2">
          <Info label={t("market.budget")} value={money(scene.budget)} />
          <Info label={t("market.basket")} value={run.phase === "total" ? t("market.yourTurn") : money(total)} />
        </div>

        {run.completed ? (
          <p className="anim-pop mt-4 text-center text-3xl font-bold text-gold">{run.endless ? t("endless.over") : t("market.done")}</p>
        ) : run.phase === "shop" ? (
          <ShopStep run={run} scene={scene} total={total} most={most} onChange={(i, d) => update(setQuantity(run, i, d))} />
        ) : run.phase === "total" ? (
          <>
            <ul className="flex flex-col gap-2 rounded-[18px] bg-tone p-4">
              {scene.needed.map((line) => {
                const p = scene.shelf[line.product];
                return (
                  <li key={line.product} className="flex justify-between gap-3">
                    <span className="font-bold">
                      {run.v === 2
                        ? t("market.lineAmount", { item: itemName(p.item), n: amountOf(p, line.quantity), unit: unitName(p.unit) })
                        : t("market.line", { item: itemName(p.item), n: line.quantity })}
                    </span>
                    <span className="text-ink-soft tabular-nums">{t("market.perUnit", { price: money(p.price), unit: unitName(p.unit) })}</span>
                  </li>
                );
              })}
              {scene.deal && <li className="mt-1 rounded-xl bg-[#1b4962] p-2.5 text-sm font-bold text-gold">{say(scene.deal)}</li>}
            </ul>
            <Ask text={t(scene.deal ? "market.totalAskDeal" : "market.totalAsk")} />
            <Choices labels={scene.totalChoices.map(money)} onPick={(i) => pick(scene.totalChoices[i])} />
          </>
        ) : run.phase === "change" ? (
          <>
            <div className="flex flex-col gap-3 rounded-[18px] bg-tone p-4">
              <p className="text-sm">{t("market.changeIntro")}</p>
              <Cash amount={run.paid} note={scene.note} />
              <div className="flex justify-between font-bold">
                <span className="text-ink-soft">{t("market.cartTotal")}</span>
                <span className="tabular-nums">{money(scene.total)}</span>
              </div>
            </div>
            <Ask text={t("market.changeAsk")} />
            <Choices labels={scene.changeChoices.map(money)} onPick={(i) => pick(scene.changeChoices[i])} />
          </>
        ) : (
          <>
            <div className="rounded-[18px] bg-tone p-4">
              <p className="font-black text-[#51e4cb]">{say(scene.bonus.title)}</p>
              <p className="mt-1 text-lg leading-relaxed">{say(scene.bonus.prompt)}</p>
            </div>
            <Choices labels={scene.bonus.choices.map((c: Label) => sayLabel(c))} onPick={pick} />
          </>
        )}

        {note && (
          <p role="status" className="anim-fade rounded-xl p-3 text-sm font-bold" style={{ background: note.good ? MARKET.good : MARKET.bad }}>
            {"text" in note ? note.text : t(note.key, note.vars)}
          </p>
        )}
        {!run.completed &&
          (run.taskHadHint ? (
            <p className="rounded-xl bg-[#266a65] p-3 text-sm font-bold">
              {run.phase === "bonus"
                ? say(scene.bonus.hint)
                : run.phase === "total" && scene.totalHint
                  ? say(scene.totalHint)
                  : run.phase === "change" && scene.changeHint
                    ? say(scene.changeHint)
                    : t(`market.hint.${run.phase}` as MessageKey)}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => update(hint(run))}
              className="press flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#51e4cb] font-bold"
            >
              <BulbIcon size={20} />
              {t("play.hint")}
            </button>
          ))}
        {!run.endless && <p className="text-center text-sm text-ink-soft">{t("market.firstTry", { n: run.perfect, total: decisionsOf(run) })}</p>}

        {run.phase === "shop" && !run.completed ? (
          <div className="dock pb-safe-5 sticky bottom-0 z-10 -mx-3.5 mt-auto px-3.5 pt-6">
            <Button
              className="w-full"
              disabled={run.basket.every((q) => q === 0)}
              onClick={() => judged(checkBasket(run, scene), "market.ok.shop", total > scene.budget ? "market.no.over" : "market.no.shop")}
            >
              {t("market.checkout")}
            </Button>
          </div>
        ) : (
          <div className="pb-safe-5" />
        )}
      </div>
    </main>
  );
}

/** A tour's shops as a row of stops, the finished ones filled. */
function TourStops({ n, done }: { n: number; done: number }) {
  return (
    <div role="img" aria-label={t("market.tour.stops", { done, n })} className="flex gap-1.5">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="h-2 flex-1 rounded-full" style={{ background: i < done ? MARKET.orange : "#5c8ba2" }} />
      ))}
    </div>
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

function Ask({ text }: { text: string }) {
  return <p className="text-center text-lg font-black text-gold">{text}</p>;
}

/** Four answers; a tap gives the answer's place. Long ones (a formula, a shop's name) are set smaller. */
function Choices({ labels, onPick }: { labels: string[]; onPick: (index: number) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {labels.map((label, i) => (
        <button
          key={`${i}.${label}`}
          type="button"
          onClick={() => onPick(i)}
          className={`press min-h-15.5 rounded-[14px] border border-line bg-card px-2 font-extrabold tabular-nums ${label.length > 11 ? "text-base leading-tight" : "text-xl"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** The list, the shelf as price tags with − and +, what is left of the budget. */
function ShopStep({
  run,
  scene,
  total,
  most,
  onChange,
}: {
  run: MarketRun;
  scene: Scene;
  total: number;
  most: number;
  onChange: (product: number, delta: 1 | -1) => void;
}) {
  const left = scene.budget - total;
  return (
    <>
      <section className="rounded-[18px] bg-tone p-3.5">
        <h2 className="font-black text-gold">{t("market.list")}</h2>
        <ul className="mt-2 flex flex-col gap-1.5">
          {scene.needed.map((line) => {
            const p = scene.shelf[line.product];
            const done = run.basket[line.product] === line.quantity;
            return (
              <li key={line.product} className={`flex items-center gap-2 font-bold ${done ? "text-[#51e4cb]" : ""}`}>
                <Tick done={done} />
                {itemName(p.item)} · {amountOf(p, line.quantity)} {unitName(p.unit)}
              </li>
            );
          })}
        </ul>
      </section>

      <h2 className="text-sm font-bold text-ink-soft">{t("market.shelf")}</h2>
      <ul className="grid grid-cols-2 gap-2.5">
        {scene.shelf.map((p, i) => {
          const q = run.basket[i];
          const name = itemName(p.item);
          return (
            <li key={p.item} className={`flex flex-col gap-1.5 rounded-[18px] border bg-card p-3 ${q > 0 ? "border-gold border-2" : "border-line"}`}>
              <p className="truncate font-bold">{name}</p>
              <p className="text-sm font-bold text-gold tabular-nums">{t("market.perUnit", { price: money(p.price), unit: unitName(p.unit) })}</p>
              <div className="mt-1 flex items-center justify-between">
                <Step sign="−" label={t("market.less", { item: name })} enabled={q > 0} onPress={() => onChange(i, -1)} />
                <span className="text-xl font-black tabular-nums">{(p.step ?? 1) === 1 ? q : `${amountOf(p, q)} ${unitName(p.unit)}`}</span>
                <Step sign="+" label={t("market.more", { item: name })} enabled={q < most} onPress={() => onChange(i, 1)} />
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-center font-bold" style={{ color: left >= 0 ? MARKET.turquoise : MARKET.orange }}>
        {left >= 0 ? t("market.left", { v: money(left) }) : t("market.over", { v: money(-left) })}
      </p>
    </>
  );
}

function Step({ sign, label, enabled, onPress }: { sign: string; label: string; enabled: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={!enabled}
      onClick={onPress}
      className="press flex size-11 items-center justify-center rounded-xl border border-[#51e4cb] text-2xl font-bold disabled:opacity-40"
    >
      {sign}
    </button>
  );
}

function Tick({ done }: { done: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="size-5 shrink-0" aria-hidden>
      <circle cx="10" cy="10" r="8" fill={done ? MARKET.turquoise : "none"} stroke={done ? MARKET.turquoise : "currentColor"} strokeWidth="1.6" />
      {done && <path d="M6 10.4l2.6 2.6L14 7.6" fill="none" stroke={MARKET.dark} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** The banknotes handed over: one drawn note of the real denomination and how many of them. */
function Cash({ amount, note }: { amount: number; note: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border-2 border-gold bg-[#397763] p-3">
      <svg viewBox="0 0 64 36" className="h-12 w-20 shrink-0" aria-hidden>
        <rect x="1" y="1" width="62" height="34" rx="4" fill={MARKET.note} stroke="#c9a65a" strokeWidth="1.2" />
        <circle cx="16" cy="18" r="9" fill="none" stroke="#c9a65a" strokeWidth="1.2" />
        <text x="16" y="22.5" textAnchor="middle" fontSize="12" fontWeight="900" fill={MARKET.ink}>
          ₺
        </text>
        <text x="44" y="23" textAnchor="middle" fontSize="13" fontWeight="900" fill={MARKET.ink}>
          {note / 100}
        </text>
      </svg>
      <div>
        <p className="text-sm text-ink-soft">{t("market.handed")}</p>
        <p className="text-xl font-black tabular-nums">{money(amount)}</p>
        <p className="text-sm font-bold">{t("market.notes", { n: amount / note })}</p>
      </div>
    </div>
  );
}

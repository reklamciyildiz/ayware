"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { Num, NumText } from "@/components/forest/Num";
import { Dots, Feedback, HintButton, Road, Tile, type Note } from "@/components/hunt/ClassicParts";
import { say, templeStore } from "@/lib/hunt/classic-store";
import {
  advance,
  answer,
  canClose,
  close,
  deal,
  groupCount,
  placeRow,
  placeTile,
  rightMoves,
  ritualOf,
  RITUALS,
  rotate,
  showHint,
  templeOf,
  tilesOf,
  type Temple,
  type TempleRun,
  type Text,
} from "@/lib/hunt/temple";
import { t, type MessageKey } from "@/lib/i18n";
import { buzz, sounds } from "@/lib/sound";

/** How long the mirror's right answer stays before the temple lights up (Kotlin's AutoAdvanceOnSuccess). */
const NEXT_AFTER = 900;

/**
 * Antik Tapınak, one room at a time (Kotlin's TempleAdventureScreen): a round is one room, its progress a bar on top
 * (an endless run's the road of four rooms), the room's own picture (Kotlin's vector art), its mechanism, and the
 * button that closes it. Every move is saved.
 */
export default function TemplePlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<TempleRun | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [done, setDone] = useState(false);
  const runRef = useRef<TempleRun | null>(null);

  useEffect(() => {
    const saved = templeStore.readRun();
    if (!saved) {
      router.replace("/games/hunt");
      return;
    }
    runRef.current = saved;
    setRun(saved);
  }, [router]);

  const update = (next: TempleRun) => {
    runRef.current = next;
    setRun(next);
    if (next.completed) {
      // An endless round ends on its last life.
      templeStore.finish(next);
      setDone(true);
      window.setTimeout(() => router.replace("/games/hunt/temple/result"), 1100);
    } else templeStore.saveRun(next);
  };

  const finish = (after: TempleRun) => {
    runRef.current = after;
    setRun(after);
    setNote(null);
    window.scrollTo({ top: 0 });
    if (after.completed) {
      if (!after.endless) sounds.victory();
      templeStore.finish(after);
      setDone(true);
      window.setTimeout(() => router.replace("/games/hunt/temple/result"), 1100);
    } else templeStore.saveRun(after);
  };

  const solved = run?.solved ?? false;
  useEffect(() => {
    if (!solved) return;
    const timer = window.setTimeout(() => {
      if (runRef.current) finish(advance(runRef.current));
    }, NEXT_AFTER);
    return () => window.clearTimeout(timer);
    // `finish` only reads refs and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved]);

  const q = useMemo(() => (run ? templeOf(run) : null), [run]);
  if (!run || !q) return <main className="hunt world min-h-dvh" />;
  const ritual = ritualOf(run);
  const part = run.part ?? 0;
  const progress = run.completed ? 1 : roomProgress(run, q);

  /** An answer (its place among the choices): wrong ones counted with their sound. */
  const pick = (index: number, right: string, wrong: string) => {
    const after = answer(run, index);
    if (after === run) return;
    sounds.unlock();
    const missed = after.errors[run.stage] > run.errors[run.stage];
    if (missed) {
      sounds.wrong();
      buzz(60);
    } else sounds.correct();
    setNote(missed ? { tone: "wrong", text: wrong } : { tone: "right", text: right });
    update(after);
  };

  return (
    <main className="hunt world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
        <TopBar
          title={t("classic.temple")}
          back="/games/hunt"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: rightMoves(run) })}</span>
                <Lives left={run.lives ?? 0} size={20} />
              </span>
            ) : undefined
          }
        />
        {/* A round is one room: how far it has come, as a bar. The endless run goes along the road of all four. */}
        {run.endless ? (
          <Road
            total={RITUALS.length}
            done={run.stage}
            label={t("temple.ritual", { n: Math.min(RITUALS.length, run.stage + 1) })}
            labels={RITUALS.map((r) => t(`temple.stage.${r}` as MessageKey))}
          />
        ) : (
          <span className="h-2.5 overflow-hidden rounded-full bg-white/15">
            <span className="block h-full rounded-full bg-gold transition-[width]" style={{ width: `${progress * 100}%` }} />
          </span>
        )}

        {ritual && (
          <section key={run.stage} className="anim-fade mt-1 flex flex-col gap-3 rounded-[22px] border border-line bg-card p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/hunt/temple-${ritual}.svg`} alt="" className="aspect-video w-full rounded-2xl border-2 border-[#cfa45c] object-cover" />
            <div>
              <h2 className="text-xl font-black text-gold">{t(`temple.stage.${ritual}` as MessageKey)}</h2>
              <p className="text-sm text-ink-soft">{t(`temple.${ritual}.lead` as MessageKey)}</p>
            </div>
            {ritual === "mosaic" && <Mosaic run={run} q={q} update={update} pick={pick} />}
            {ritual === "pillars" && <Pillars run={run} q={q} update={update} pick={pick} />}
            {ritual === "gate" && <Gate run={run} q={q} update={update} />}
            {ritual === "mirror" && <Mirror run={run} q={q} pick={pick} />}
            {ritual !== "mirror" && (
              <Button
                disabled={!canClose(run)}
                onClick={() => {
                  sounds.unlock();
                  sounds.correct();
                  finish(close(run));
                }}
              >
                {t(`temple.${ritual}.close` as MessageKey)}
              </Button>
            )}
          </section>
        )}

        <Feedback note={note} />

        {ritual && run.stage >= 2 && !run.solved && !run.hint && (
          <HintButton
            onClick={() => {
              update(showHint(run));
              setNote(null);
            }}
          />
        )}
        {(ritual === "gate" || ritual === "mirror") && run.hint && !run.solved && <Feedback note={{ tone: "hint", text: say(q[ritual].hint) }} />}

        {done && (
          <p className="anim-pop mt-2 text-center text-3xl font-bold text-gold">
            {run.endless ? t("endless.over") : part === RITUALS.length - 1 ? t("temple.done") : t("temple.stageDone")}
          </p>
        )}
      </div>
    </main>
  );
}

/**
 * How far a room has come, 0-1: the mosaic's tiles laid and then its count, the pillars turned and then counted, the
 * gate's stones dealt, the mirror its one answer.
 */
function roomProgress(run: TempleRun, q: Temple): number {
  switch (ritualOf(run)) {
    case "mosaic":
      return (run.placed + (run.picked === q.mosaic.answer ? 1 : 0)) / (tilesOf(q) + 1);
    case "pillars":
      return ((run.rotated ? 1 : 0) + (run.picked === q.pillars.answer ? 1 : 0)) / 2;
    case "gate":
      return run.dealt / q.gate.total;
    default:
      return run.solved ? 1 : 0;
  }
}

interface RoomProps {
  run: TempleRun;
  q: Temple;
  update: (run: TempleRun) => void;
  pick: (index: number, right: string, wrong: string) => void;
}

const Prompt = ({ children }: { children: React.ReactNode }) => <p className="text-lg leading-snug font-bold">{children}</p>;

/** What a wrong answer says: the room's own line, next to its question (`….count` → `….wrong`, `….ask` → `….wrong`). */
const wrongOf = (text: Text) => t(text.key.replace(/\.(count|ask)$/, ".wrong") as MessageKey);

/** A room's equation, as big gold type: fractions stacked, a missing exponent a raised box. */
const Equation = ({ text, size = "text-2xl" }: { text: string; size?: string }) => (
  <p className={`text-center font-black text-gold tabular-nums ${size}`}>
    <NumText text={text} />
  </p>
);

function Choices({ labels, right, run, onPick }: { labels: string[]; right: number; run: TempleRun; onPick: (index: number) => void }) {
  // Lists of factors take a row each; three short ones a row of three, four two by two.
  const long = labels.some((l) => l.length > 9);
  const columns = long ? "grid-cols-1" : labels.length === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div className={`grid gap-2 ${columns}`}>
      {labels.map((label, i) => (
        <Tile
          key={label}
          state={run.picked === i ? (i === right ? "chosen" : "wrong") : "idle"}
          disabled={run.picked === right}
          className={long ? "text-base" : ""}
          onClick={() => onPick(i)}
        >
          <Num v={label} />
        </Tile>
      ))}
    </div>
  );
}

function Mosaic({ run, q, update, pick }: RoomProps) {
  const { rows, columns, ask, count, choices, answer: right, right: said } = q.mosaic;
  const tiles = tilesOf(q);
  // Up to twelve tiles a row: the wide ones smaller, to fit a phone.
  const side = columns > 10 ? "size-6" : columns > 8 ? "size-7" : "size-8";
  return (
    <>
      <Prompt>
        <NumText text={say(ask)} />
      </Prompt>
      <div className="flex flex-col items-center gap-1">
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="flex gap-1">
            {Array.from({ length: columns }, (_, c) => {
              const i = r * columns + c;
              const laid = i < run.placed;
              const next = i === run.placed;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={!next}
                  onClick={() => {
                    sounds.unlock();
                    update(placeTile(run, i));
                  }}
                  aria-label={t(laid ? "temple.mosaic.laid" : "temple.mosaic.empty", { n: i + 1 })}
                  className={`flex ${side} items-center justify-center rounded-md border text-sm font-black ${laid ? "border-white/60 bg-[#ffc75d] text-[#081c30]" : next ? "press border-gold bg-tone" : "border-white/25 bg-[#355b70]"}`}
                >
                  {laid ? <span className="block size-2.5 rotate-45 bg-[#081c30]/70" /> : next ? "+" : ""}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-sm text-ink-soft">{t("temple.mosaic.left", { n: tiles - run.placed })}</p>
      {run.placed < tiles && (
        <Button kind="quiet" size="md" onClick={() => update(placeRow(run))}>
          {t("temple.mosaic.row")}
        </Button>
      )}
      {run.placed === tiles && (
        <>
          <Prompt>
            <NumText text={say(count)} />
          </Prompt>
          <Choices labels={choices} right={right} run={run} onPick={(i) => pick(i, say(said), wrongOf(count))} />
        </>
      )}
    </>
  );
}

/** The pillars' button and what the other side is called: turned round, split in two, laid as another rectangle. */
const PILLAR_WORDS = {
  turn: { ask: "temple.pillars.ask", turned: "temple.pillars.turned", go: "temple.pillars.rotate", back: "temple.pillars.back" },
  split: { ask: "temple.p.split.ask", turned: "temple.p.split.turned", go: "temple.p.split.go", back: "temple.p.split.back" },
  pair: { ask: "temple.p.pair.ask", turned: "temple.p.pair.turned", go: "temple.p.pair.go", back: "temple.p.pair.back" },
} as const satisfies Record<string, Record<string, MessageKey>>;

function Pillars({ run, q, update, pick }: RoomProps) {
  const { rows, columns, mode, alt, eq, eqAlt, count, choices, answer: right, right: said } = q.pillars;
  const words = PILLAR_WORDS[mode];
  // A negative factor's stones are a debt: drawn red.
  const negative = eq.includes("−");
  return (
    <>
      <Prompt>{t(words.ask)}</Prompt>
      <Equation text={`${eq} = ${run.rotated ? eqAlt : "?"}`} />
      <Dots rows={rows} columns={columns} negative={negative} />
      {run.rotated && (
        <div className="anim-pop flex flex-col items-center gap-2">
          <p className="text-sm font-bold text-[#83efcb]">{t(words.turned)}</p>
          <div className="flex flex-wrap items-start justify-center gap-4">
            {alt.map((b, i) => (
              <Dots key={i} rows={b.rows} columns={b.columns} size={alt.length > 1 ? 16 : 20} negative={negative} />
            ))}
          </div>
        </div>
      )}
      <Button kind="quiet" size="md" onClick={() => update(rotate(run))}>
        {t(run.rotated ? words.back : words.go)}
      </Button>
      {run.rotated && (
        <>
          <Prompt>
            <NumText text={say(count)} />
          </Prompt>
          <Choices labels={choices} right={right} run={run} onPick={(i) => pick(i, say(said), wrongOf(count))} />
        </>
      )}
    </>
  );
}

function Gate({ run, q, update }: Omit<RoomProps, "pick">) {
  const { groups, each, total, ask, eq } = q.gate;
  const negative = eq.includes("−");
  return (
    <>
      <Prompt>
        <NumText text={say(ask)} />
      </Prompt>
      <div className={`grid gap-2 ${groups > 6 ? "grid-cols-4" : "grid-cols-3"}`}>
        {Array.from({ length: groups }, (_, g) => (
          <div key={g} className="flex flex-col items-center rounded-2xl border border-[#6ddbd5] bg-[#214b60] px-1 py-2.5">
            <span className="text-xs text-ink-soft">{t("temple.gate.group", { n: g + 1 })}</span>
            <span className="font-black text-gold tabular-nums">{t("temple.gate.stones", { n: groupCount(run.dealt, groups, g) })}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-2.5">
        <Button kind="quiet" size="md" className="flex-1" disabled={run.dealt === 0} onClick={() => update(deal(run, true))}>
          {t("temple.gate.undo")}
        </Button>
        <Button kind="quiet" size="md" className="flex-2" disabled={run.dealt >= total} onClick={() => update(deal(run))}>
          {t("temple.gate.deal", { n: run.dealt, t: total })}
        </Button>
      </div>
      {run.dealt === total && (
        <div className="anim-pop flex flex-col items-center gap-2">
          <Dots rows={groups} columns={each} negative={negative} />
          <Equation text={eq} size="text-xl" />
        </div>
      )}
    </>
  );
}

function Mirror({ run, q, pick }: Omit<RoomProps, "update">) {
  const { ask, eq, dots, choices, answer: right, right: said } = q.mirror;
  return (
    <>
      <Prompt>
        <NumText text={say(ask)} />
      </Prompt>
      <Equation text={eq} size="text-3xl" />
      {dots && <Dots rows={dots.rows} columns={dots.columns} />}
      <Choices labels={choices} right={right} run={run} onPick={(i) => pick(i, say(said), wrongOf(ask))} />
    </>
  );
}

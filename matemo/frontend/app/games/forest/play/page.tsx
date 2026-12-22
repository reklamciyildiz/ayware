"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { TopBar } from "@/components/game/GameParts";
import { Feedback, HintButton, Road, Tile, type Note } from "@/components/hunt/ClassicParts";
import {
  answerRoot,
  clearSpan,
  finish,
  forestOf,
  jump,
  lay,
  LEAF_ROUNDS,
  ROOT_ROUNDS,
  showHint,
  SPANS,
  STAGE_STEPS,
  stageOf,
  STAGES,
  tapLeaf,
  totalErrors,
  TRAIL_STEPS,
  type Forest,
  type ForestRun,
  type Stage,
} from "@/lib/forest/engine";
import { forestStore } from "@/lib/forest/store";
import { Num, NumText } from "@/components/forest/Num";
import { say } from "@/lib/hunt/classic-store";
import { t, type MessageKey } from "@/lib/i18n";
import { livesLeft } from "@/lib/endless";
import { buzz, sounds } from "@/lib/sound";

/** The open step's hint: the bridge's, the row's rule, the trail's, the question's. */
const hintOf = (f: Forest, stage: Stage, round: number) =>
  stage === "bridge" ? f.bridge.hint : stage === "leaves" ? f.leaves[round].rule : stage === "trail" ? f.trail.hint : f.roots[round].hint;

/** How long the last seal stays before the old tree wakes (Kotlin's AutoAdvanceOnSuccess). */
const NEXT_AFTER = 900;

/**
 * Orman Keşfi, one stage at a time (Kotlin's ForestAdventureScreen): the road of four stages, the stage, what the
 * move did. Every move is saved.
 */
export default function ForestPlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<ForestRun | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [done, setDone] = useState(false);
  const runRef = useRef<ForestRun | null>(null);

  useEffect(() => {
    const saved = forestStore.readRun();
    if (!saved) {
      router.replace("/games/forest");
      return;
    }
    runRef.current = saved;
    setRun(saved);
  }, [router]);

  const update = (next: ForestRun) => {
    runRef.current = next;
    setRun(next);
    forestStore.saveRun(next);
  };

  const solved = run?.solved ?? false;
  useEffect(() => {
    if (!solved) return;
    const timer = window.setTimeout(() => {
      const before = runRef.current;
      if (!before) return;
      const after = finish(before);
      if (!after.completed) {
        // An endless run goes on into the next forest.
        runRef.current = after;
        setRun(after);
        forestStore.saveRun(after);
        setNote(null);
        window.scrollTo({ top: 0 });
        return;
      }
      runRef.current = after;
      setRun(after);
      sounds.victory();
      forestStore.finish(after);
      setDone(true);
      window.setTimeout(() => router.replace("/games/forest/result"), 1100);
    }, NEXT_AFTER);
    return () => window.clearTimeout(timer);
  }, [solved, router]);

  const f = useMemo(() => (run ? forestOf(run) : null), [run]);
  if (!run || !f) return <main className="woods world min-h-dvh" />;
  const stage = stageOf(run);

  /** A counted move: its sound, what the page says. */
  const act = (after: ForestRun, right: string, wrong: string) => {
    if (after === run) return;
    sounds.unlock();
    const missed = after.errors[run.stage] > run.errors[run.stage];
    if (missed) {
      sounds.wrong();
      buzz(60);
    } else sounds.correct();
    setNote(missed ? { tone: "wrong", text: wrong } : { tone: "right", text: right });
    if (after.completed) {
      // A round ends with its stage's last step; an endless run on the wrong move that took its last life.
      if (!after.endless) sounds.victory();
      runRef.current = after;
      setRun(after);
      forestStore.finish(after);
      setDone(true);
      window.setTimeout(() => router.replace("/games/forest/result"), 1100);
      return;
    }
    update(after);
    if (after.stage !== run.stage) window.scrollTo({ top: 0 });
  };

  // A round's own stage: its steps, and how many are done (the bridge counts spans, the others rounds).
  const part = run.part ?? 0;
  const steps = STAGE_STEPS[part];
  const stepsDone = run.completed ? steps : part === 0 ? run.span : run.round;

  return (
    <main className="woods world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3.5 pb-8">
        <TopBar
          title={t("forest.name")}
          back="/games/forest"
          right={
            run.endless ? (
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-black text-gold tabular-nums">{t("endless.count", { n: run.right ?? 0 })}</span>
                <Lives left={livesLeft(totalErrors(run))} size={18} />
              </span>
            ) : (
              <span className="shrink-0 text-sm font-black text-gold tabular-nums">{t("classic.task", { n: Math.min(steps, stepsDone + 1), total: steps })}</span>
            )
          }
        />
        {/* A round is one stage: its steps as a bar. The endless run goes along the road of all four. */}
        {run.endless ? (
          <Road
            total={STAGES.length}
            done={run.stage}
            label={t("classic.task", { n: Math.min(STAGES.length, run.stage + 1), total: STAGES.length })}
            labels={STAGES.map((s) => t(`forest.stage.${s}.short` as MessageKey))}
          />
        ) : (
          <span className="h-2.5 overflow-hidden rounded-full bg-white/15">
            <span className="block h-full rounded-full bg-gold transition-[width]" style={{ width: `${(stepsDone / steps) * 100}%` }} />
          </span>
        )}

        {stage && (
          <section key={`${run.stage}-${run.round}-${run.span}`} className="anim-fade mt-1 flex flex-col gap-3 rounded-[22px] border border-line bg-card p-4">
            <div>
              <h2 className="text-xl font-black text-gold">{t(`forest.stage.${stage}` as MessageKey)}</h2>
              <p className="text-sm text-ink-soft">{word(run, `${stage}.lead`)}</p>
            </div>
            {stage === "bridge" && <Bridge run={run} f={f} act={act} update={update} setNote={setNote} />}
            {stage === "leaves" && <Leaves run={run} f={f} act={act} />}
            {stage === "trail" && <Trail run={run} f={f} act={act} />}
            {stage === "roots" && <Roots run={run} f={f} act={act} />}
          </section>
        )}

        <Feedback note={note} />

        {stage && !run.solved && !run.hint && (
          <HintButton
            onClick={() => {
              update(showHint(run));
              setNote(null);
            }}
          />
        )}
        {stage && run.hint && !run.solved && (
          <Feedback note={{ tone: "hint", text: say(hintOf(f, stage, run.round)) }} />
        )}

        {done && <p className="anim-pop mt-2 text-center text-3xl font-bold text-gold">{run.endless ? t("endless.over") : part === STAGES.length - 1 ? t("forest.done") : t("forest.stageDone")}</p>}
      </div>
    </main>
  );
}

type Act = (after: ForestRun, right: string, wrong: string) => void;
const Prompt = ({ children }: { children: React.ReactNode }) => <p className="text-lg leading-snug font-bold">{children}</p>;
const Status = ({ children }: { children: React.ReactNode }) => <p className="text-sm font-bold text-[#80f0aa] tabular-nums">{children}</p>;
/** A v2 run's text, or the Kotlin forest's (runs saved before v2 keep their words about fours). */
const word = (run: ForestRun, key: string, vars?: Record<string, string | number>) => t(`forest.${run.v === 2 ? "g." : ""}${key}` as MessageKey, vars);
/** Values that are long to read get a smaller face, so five leaves or three stones still fit a line. */
const fit = (label: string, sizes: [string, string, string]) => (label.length <= 4 ? sizes[0] : label.length <= 7 ? sizes[1] : sizes[2]);

/** A log drawn to scale against the open span. */
const Log = ({ n, of }: { n: number; of: number }) => (
  <span className="block h-3 rounded-full border border-[#061c1a] bg-[#b77b3f]" style={{ width: `${Math.min(100, (n / of) * 100)}%` }} aria-hidden />
);

/** A span: one plank a unit while they are few enough to count (20), else one board that fills. */
function Span({ filled, target, label }: { filled: number; target: number; label: string }) {
  if (target > 20)
    return (
      <div className="relative h-10 overflow-hidden rounded-lg border border-white/20 bg-tone" aria-label={label}>
        <span className="absolute inset-y-0 left-0 bg-[#b77b3f] transition-[width]" style={{ width: `${(filled / target) * 100}%` }} />
        {/* A notch every tenth of the span, to see how far is left. */}
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className="absolute inset-y-2 w-px bg-white/15" style={{ left: `${(i + 1) * 10}%` }} />
        ))}
      </div>
    );
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${target <= 10 ? target : Math.ceil(target / 2)}, minmax(0, 1fr))` }} aria-label={label}>
      {Array.from({ length: target }, (_, slot) => (
        <span key={slot} className={`${target <= 10 ? "h-10" : "h-7"} rounded-lg border ${slot < filled ? "border-[#061c1a] bg-[#b77b3f]" : "border-white/20 bg-tone"}`} />
      ))}
    </div>
  );
}

function Bridge({ run, f, act, update, setNote }: { run: ForestRun; f: Forest; act: Act; update: (r: ForestRun) => void; setNote: (n: Note) => void }) {
  const b = f.bridge;
  const target = b.targets[Math.min(run.span, SPANS - 1)];
  const v2 = run.v === 2;
  return (
    <>
      {b.targets.map((size, span) => {
        const filled = span < run.span ? size : span === run.span ? run.fill : 0;
        const label = `${b.show(filled)} / ${b.show(size)}`;
        return (
          <div key={span} className={`flex flex-col gap-1 ${span > run.span ? "opacity-60" : ""}`}>
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold">{t("forest.bridge.span", { n: span + 1 })}</span>
              <span className="flex items-center gap-1 text-ink-soft tabular-nums">
                <Num v={b.show(filled)} /> / <Num v={b.show(size)} className="font-bold text-ink" />
              </span>
            </div>
            <Span filled={filled} target={size} label={label} />
          </div>
        );
      })}
      <Prompt>{v2 ? <NumText text={word(run, "bridge.ask", { n: b.show(target) })} /> : t("forest.bridge.ask")}</Prompt>
      <div className="grid grid-cols-3 gap-2">
        {b.logs.map((n, i) => (
          <Tile
            key={i}
            className="flex-col gap-1.5"
            label={word(run, "bridge.log", { n: b.logLabels[i] })}
            onClick={() => {
              const after = lay(run, i);
              const completes = after.span > run.span || after.stage !== run.stage;
              const rest = b.show(target - after.fill);
              act(
                after,
                completes ? word(run, "bridge.complete", { n: b.show(target) }) : word(run, "bridge.gap", { n: rest }),
                word(run, "bridge.tooLong", { n: b.show(target - run.fill), l: b.logLabels[i] }),
              );
            }}
          >
            <Num v={b.logLabels[i]} />
            <Log n={n} of={target} />
          </Tile>
        ))}
      </div>
      {run.fill > 0 && (
        <Button
          kind="quiet"
          size="md"
          onClick={() => {
            update(clearSpan(run));
            setNote(null);
          }}
        >
          {t("forest.bridge.clear")}
        </Button>
      )}
    </>
  );
}

function Leaves({ run, f, act }: { run: ForestRun; f: Forest; act: Act }) {
  const round = f.leaves[run.round];
  const longest = round.values.reduce((a, v) => (v.length > a.length ? v : a), "");
  return (
    <>
      <Status>{t("forest.leaves.status", { n: run.round + 1, total: LEAF_ROUNDS })}</Status>
      <Prompt>{word(run, "leaves.ask")}</Prompt>
      <div className="grid grid-cols-5 gap-1.5">
        {round.values.map((v, i) => (
          <button
            key={i}
            type="button"
            aria-label={v}
            onClick={() => act(tapLeaf(run, i), t("forest.leaves.right", { v, r: round.right }), word(run, "leaves.wrong"))}
            className={`press flex h-19 items-center justify-center rounded-tl-3xl rounded-tr-lg rounded-br-3xl rounded-bl-lg border border-[#061c1a]/60 px-0.5 font-black tabular-nums ${fit(longest, ["text-xl", "text-lg", "text-sm"])} ${i % 2 === 0 ? "bg-[#137a53]" : "bg-[#165e50]"}`}
          >
            <Num v={v} />
          </button>
        ))}
      </div>
    </>
  );
}

function Trail({ run, f, act }: { run: ForestRun; f: Forest; act: Act }) {
  const { op, steps } = f.trail;
  const step = steps[run.round];
  const v2 = run.v === 2;
  return (
    <>
      <Status>{t("forest.trail.status", { n: run.round, total: TRAIL_STEPS })}</Status>
      {/* The path's lights on their line: lit up to where the child stands. */}
      <div className="relative flex items-center justify-between px-1" aria-hidden>
        <span className="absolute inset-x-4 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/15" />
        {Array.from({ length: TRAIL_STEPS + 1 }, (_, i) => (
          <span key={i} className={`relative size-9 rounded-full border-2 ${i <= run.round ? "border-[#fff6e4] bg-gold shadow-[0_0_14px_rgba(249,203,114,0.6)]" : "border-white/25 bg-tone"}`} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-3xl font-black tabular-nums">
          {t("forest.trail.here")} <Num v={step.from} />
        </p>
        {v2 && (
          <span className="shrink-0 rounded-full border-2 border-gold/70 bg-[#0f3d2e] px-3.5 py-1.5 text-xl font-black text-gold tabular-nums" aria-label={t("forest.g.trail.rule", { op })}>
            <NumText text={op} />
          </span>
        )}
      </div>
      <Prompt>{word(run, "trail.ask")}</Prompt>
      <div className="grid grid-cols-3 gap-2">
        {step.choices.map((c, i) => (
          <Tile
            key={i}
            className={fit(step.choices.reduce((a, x) => (x.length > a.length ? x : a), ""), ["text-xl", "text-lg", "text-base"])}
            onClick={() =>
              act(
                jump(run, i),
                v2 ? word(run, "trail.right", { f: step.from, op, t: step.to }) : t("forest.trail.right", { f: step.from, t: step.to }),
                word(run, "trail.wrong", { f: step.from, op }),
              )
            }
          >
            <Num v={c} />
          </Tile>
        ))}
      </div>
    </>
  );
}

function Roots({ run, f, act }: { run: ForestRun; f: Forest; act: Act }) {
  if (run.solved) return <Prompt>{t("forest.roots.solved")}</Prompt>;
  const q = f.roots[run.round];
  const longest = q.options.reduce((a, x) => (x.length > a.length ? x : a), "");
  return (
    <>
      <Status>{t("forest.roots.status", { n: run.round + 1, total: ROOT_ROUNDS })}</Status>
      <Prompt>
        <NumText text={say(q.prompt)} />
      </Prompt>
      <div className="grid grid-cols-2 gap-2.5">
        {q.options.map((o, i) => (
          <Tile key={i} className={fit(longest, ["text-xl", "text-xl", "text-lg"])} onClick={() => act(answerRoot(run, i), say(q.reason), word(run, "roots.wrong"))}>
            <Num v={o} />
          </Tile>
        ))}
      </div>
    </>
  );
}

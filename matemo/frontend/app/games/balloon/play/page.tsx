"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SkyArena } from "@/components/balloon/SkyArena";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { BulbIcon, PauseIcon } from "@/components/icons";
import { Dialog } from "@/components/Sheet";
import {
  choose,
  escape,
  hint,
  next as nextQuestion,
  question as questionFor,
  QUESTIONS,
  realmById,
  solved,
  type BalloonRun,
} from "@/lib/balloon/engine";
import { balloonStore, realmName, tierName } from "@/lib/balloon/store";
import { worked } from "@/lib/balloon/worked";
import { t, type MessageKey } from "@/lib/i18n";
import { useBackLayer } from "@/lib/back-layers";
import { goBack } from "@/lib/nav";
import { buzz, sounds } from "@/lib/sound";
import { formatNumber, formatOperand } from "@/lib/operations/curriculum";
import { SYMBOLS } from "@/lib/space/engine";

type Phase = "ready" | "playing" | "paused" | "done";

/** How long the right answer stays on screen before the next question (Kotlin: AutoAdvanceOnSuccess). */
const NEXT_AFTER = 1200;

/**
 * One flight: ten questions, the question on top, the sky under it. Saved after every tap, so leaving keeps the
 * place and the map offers to continue. A finished flight goes to the result page.
 */
export default function BalloonPlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<BalloonRun | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  // The phone's back pauses a running round, as the pause button does; the pause dialog takes the next one.
  useBackLayer(() => setPhase("paused"), phase === "playing");
  const [escaped, setEscaped] = useState(false);
  const runRef = useRef<BalloonRun | null>(null);

  useEffect(() => {
    const saved = balloonStore.readRun();
    if (!saved) {
      router.replace("/games/balloon");
      return;
    }
    runRef.current = saved;
    setRun(saved);
  }, [router]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") setPhase((p) => (p === "playing" ? "paused" : p));
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  const update = useCallback((next: BalloonRun) => {
    runRef.current = next;
    setRun(next);
    balloonStore.saveRun(next);
  }, []);

  const onChoose = useCallback(
    (value: number) => {
      const before = runRef.current;
      if (!before) return;
      const after = choose(before, value);
      if (after === before) return;
      if (after.resolved) sounds.correct();
      else {
        sounds.wrong();
        buzz(60);
      }
      setEscaped(false);
      update(after);
      // An endless flight ends on its last life.
      if (after.completed) {
        balloonStore.finish(after);
        setPhase("done");
        window.setTimeout(() => router.replace("/games/balloon/result"), 1100);
      }
    },
    [update, router],
  );

  const onEscape = useCallback(() => {
    const before = runRef.current;
    if (!before) return;
    const after = escape(before);
    if (after === before) return;
    setEscaped(true);
    update(after);
  }, [update]);

  // The right balloon popped: a moment to see it, then the next question (or the end).
  const resolved = run?.resolved ?? false;
  useEffect(() => {
    if (!resolved || phase !== "playing") return;
    const timer = window.setTimeout(() => {
      const before = runRef.current;
      if (!before) return;
      const after = nextQuestion(before);
      runRef.current = after;
      setRun(after);
      if (after.completed) {
        sounds.victory();
        balloonStore.finish(after);
        setPhase("done");
        window.setTimeout(() => router.replace("/games/balloon/result"), 1100);
      } else balloonStore.saveRun(after);
    }, NEXT_AFTER);
    return () => window.clearTimeout(timer);
  }, [resolved, phase, router]);

  // A finished run keeps its last question on screen under the closing overlay.
  const question = useMemo(() => (run ? questionFor(run) : null), [run]);
  if (!run || !question) return <main className="balloon world min-h-dvh" />;

  const realm = realmById(run.realm)!;
  const done = solved(run);
  const vars = { a: formatNumber(question.a), b: formatNumber(question.b), answer: formatNumber(question.answer) };
  // A grade's strategy for the question (its hint, and once solved its explanation); an old flight keeps the old texts.
  const how = (kind: "hint" | "explain") => t((question.way ? `balloon.way.${question.way}` : `balloon.${kind}.${question.operation}`) as MessageKey, vars);
  const expression = `${formatOperand(question.a, true, question.operation)} ${SYMBOLS[question.operation]} ${formatOperand(question.b, false, question.operation)}`;
  // Long questions (an 8th grader's (−1,95) ÷ 0,15) step the size down to stay on one line; sized with the answer from
  // the start, so the line keeps its size when "?" turns into the answer.
  const length = expression.length + 2 + formatNumber(question.answer).length;
  const size = length <= 12 ? "text-[2.2rem]" : length <= 16 ? "text-[1.9rem]" : length <= 20 ? "text-[1.6rem]" : "text-[1.4rem]";

  return (
    <main className="balloon world flex h-dvh flex-col overflow-hidden">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col overflow-hidden">
        <header className="pt-safe-2 flex items-center gap-3 px-4 pb-2">
          <button
            type="button"
            onClick={() => setPhase("paused")}
            aria-label={t("play.pause")}
            className="press -ml-1 flex size-11 items-center justify-center rounded-xl bg-card"
          >
            <PauseIcon size={22} />
          </button>
          {run.endless ? (
            <>
              <div className="flex flex-1 flex-col">
                <span className="text-lg leading-tight font-black tabular-nums">{t("endless.count", { n: done })}</span>
                <span className="flex justify-between text-xs font-bold text-ink-soft">
                  <span>{`${tierName(run.tier)} · ${realmName(run.realm)}`}</span>
                  {run.streak >= 3 && <span className="text-gold">{t("play.combo", { n: run.streak })}</span>}
                </span>
              </div>
              <Lives left={run.lives ?? 0} />
            </>
          ) : (
            <div className="flex flex-1 flex-col gap-1">
              <div className="flex gap-0.75" aria-label={`${done}/${QUESTIONS}`}>
                {Array.from({ length: QUESTIONS }, (_, i) => (
                  <span key={i} className={`h-2 flex-1 rounded-full ${i < done ? "bg-gold" : "bg-white/12"}`} />
                ))}
              </div>
              <div className="flex justify-between text-xs font-bold text-ink-soft">
                <span>{`${done}/${QUESTIONS}`}</span>
                {run.pace === "challenge" && run.escapes > 0 ? (
                  <span>{t("balloon.escapes", { n: run.escapes })}</span>
                ) : (
                  run.streak >= 3 && <span className="text-gold">{t("play.combo", { n: run.streak })}</span>
                )}
              </div>
            </div>
          )}
        </header>

        {/* The question; under it the hint, the right answer's explanation or the escaped wave. */}
        <section className="mx-3 mb-2 flex items-center gap-3 rounded-xl bg-tone px-3 py-2">
          <div className="min-w-0 flex-1">
            <p key={run.index} className={`anim-pop whitespace-nowrap ${size} leading-tight font-black tabular-nums`}>
              {expression} <span className={run.resolved ? "text-gold" : "text-ink-soft"}>= {run.resolved ? formatNumber(question.answer) : "?"}</span>
            </p>
            {/* Two lines kept for the hint, the explanation or the escaped wave, so the sky never jumps when one appears. */}
            <div className="min-h-10">
              {run.resolved ? (
                <p className="anim-fade text-sm text-[#9ce9ff]">{worked(question)?.text ?? how("explain")}</p>
              ) : run.hintVisible ? (
                <p className="anim-fade text-sm text-[#9ce9ff]">{how("hint")}</p>
              ) : (
                escaped && <p className="anim-fade text-sm text-gold">{t("balloon.escaped")}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const after = hint(run);
              if (after !== run) update(after);
            }}
            disabled={run.hintVisible || run.resolved || phase !== "playing"}
            aria-label={t("play.hint")}
            className="press flex size-12 shrink-0 items-center justify-center rounded-xl border border-[#9ce9ff] text-ink disabled:opacity-40"
          >
            <BulbIcon size={24} />
          </button>
        </section>

        <div
          className="relative mx-3 flex-1 overflow-hidden rounded-[25px] border-2"
          style={{ borderColor: `${realm.color}a6`, marginBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <SkyArena run={run} question={question} paused={phase !== "playing"} onChoose={onChoose} onEscape={onEscape} />

          {phase === "ready" && (
            <div className="anim-fade absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#081b42]/80 px-8 text-center">
              <p className="text-3xl font-black text-gold">{t("balloon.ready")}</p>
              <p className="text-ink-soft">{t("balloon.how")}</p>
              <Button
                className="mt-3 w-48"
                onClick={() => {
                  sounds.unlock();
                  setPhase("playing");
                }}
              >
                {done > 0 ? t("play.continue") : t("balloon.start")}
              </Button>
            </div>
          )}

          {phase === "done" && (
            <div className="anim-fade absolute inset-0 flex items-center justify-center bg-[#081b42]/60">
              <p className="anim-pop text-3xl font-bold text-gold">{run.endless ? t("endless.over") : t("balloon.done")}</p>
            </div>
          )}
        </div>
      </div>

      <Dialog
        open={phase === "paused"}
        onClose={() => setPhase("playing")}
        title={t("play.paused")}
        actions={
          <>
            <Button onClick={() => setPhase("playing")}>{t("play.continue")}</Button>
            <Button kind="quiet" onClick={() => goBack(router, "/games/balloon")}>
              {t("play.leave")}
            </Button>
          </>
        }
      >
        {t("play.leaveNote")}
      </Dialog>
    </main>
  );
}

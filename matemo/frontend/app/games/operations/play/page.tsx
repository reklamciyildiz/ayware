"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Lives } from "@/components/game/Board";
import { PauseIcon, StarIcon } from "@/components/icons";
import { Dialog } from "@/components/Sheet";
import { t, type MessageKey } from "@/lib/i18n";
import { useBackLayer } from "@/lib/back-layers";
import { goBack } from "@/lib/nav";
import { formatNumber, formatOperand } from "@/lib/operations/curriculum";
import {
  answeredRight,
  effectiveLevel,
  MIXED_PHASES,
  next as nextQuestion,
  phase as phaseOf,
  pick,
  secondsFor,
  timed,
  timedOut,
  type OpsRun,
} from "@/lib/operations/engine";
import { levelName, modeName, OP_ACCENT, opsStore, PHASE_ACCENT } from "@/lib/operations/store";
import { buzz, sounds } from "@/lib/sound";
import { SYMBOLS } from "@/lib/space/engine";

type Phase = "ready" | "playing" | "paused" | "done";

/** How long the answer stays on screen: a wrong one longer, to learn from it (Kotlin: MixedOperationSession). */
const SHOW_RIGHT = 1000;
const SHOW_WRONG = 1700;

/**
 * One game, as the Kotlin app's EnhancedMathGameScreen: the question in a framed card in the operation's colour,
 * four answers in two rows, the right one green and a wrong pick red. From grade 3 each question has a clock, longer
 * for the harder levels (`secondsFor`); grades 1-2 play without one. The mixed adventure shows its three phases.
 * Numbers as a Turkish child writes them: 12,5, −7, (−3) × 4, 10.000 (curriculum.ts `formatNumber`).
 */
export default function OperationsPlayPage() {
  const router = useRouter();
  const [run, setRun] = useState<OpsRun | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  // The phone's back pauses a running round, as the pause button does; the pause dialog takes the next one.
  useBackLayer(() => setPhase("paused"), phase === "playing");
  const [left, setLeft] = useState(0);
  const runRef = useRef<OpsRun | null>(null);

  useEffect(() => {
    const saved = opsStore.readRun();
    if (!saved) {
      router.replace("/games/operations");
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

  const onPick = useCallback((value: number | null) => {
    const before = runRef.current;
    if (!before) return;
    const after = pick(before, value);
    if (after === before) return;
    if (answeredRight(after)) sounds.correct();
    else {
      sounds.wrong();
      buzz(60);
    }
    runRef.current = after;
    setRun(after);
    opsStore.saveRun(after);
  }, []);

  // A new question starts its clock again.
  const index = run?.index ?? 0;
  const limit = run ? secondsFor(run.grade, effectiveLevel(run)) : 0;
  useEffect(() => setLeft(limit), [index, limit]);

  const waiting = !!run && run.picked === null && !run.completed;
  const clock = !!run && timed(run);
  useEffect(() => {
    if (!clock || !waiting || phase !== "playing") return;
    const timer = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [clock, waiting, phase, index]);
  useEffect(() => {
    if (clock && waiting && phase === "playing" && left === 0) onPick(null);
  }, [clock, waiting, phase, left, onPick]);

  // The answer seen: the next question, or the end.
  const picked = run?.picked ?? null;
  const right = run ? answeredRight(run) : false;
  useEffect(() => {
    if (picked === null || phase !== "playing") return;
    const timer = window.setTimeout(
      () => {
        const before = runRef.current;
        if (!before) return;
        const after = nextQuestion(before);
        runRef.current = after;
        setRun(after);
        if (after.completed) {
          if (!after.endless) sounds.victory();
          opsStore.finish(after);
          setPhase("done");
          window.setTimeout(() => router.replace("/games/operations/result"), 1100);
        } else opsStore.saveRun(after);
      },
      right ? SHOW_RIGHT : SHOW_WRONG,
    );
    return () => window.clearTimeout(timer);
  }, [picked, right, phase, router]);

  if (!run) return <main className="ops world min-h-dvh" />;
  const q = run.question;
  const mixed = run.mode === "mixed" && !run.endless;
  const step = phaseOf(run);
  const accent = run.endless ? PHASE_ACCENT[2] : mixed ? PHASE_ACCENT[step] : q ? OP_ACCENT[q.op] : PHASE_ACCENT[0];
  const shown = Math.min(run.total, run.index + 1);
  const answered = run.picked !== null;
  const expression = q ? `${formatOperand(q.a, true, q.op)} ${SYMBOLS[q.op]} ${formatOperand(q.b, false, q.op)} =` : "";
  const quotient = q?.quotient === undefined ? "" : ` ${formatNumber(q.quotient)}, ${t("operations.remainder")}`;
  // Sized for the answer too, so the line doesn't jump when the answer replaces "?" (64,51 × 8,19 = 528,3369).
  const length = q ? expression.length + quotient.length + 1 + formatNumber(q.answer).length : 0;
  const longest = q ? Math.max(...q.choices.map((value) => formatNumber(value).length)) : 0;

  return (
    <main className="ops flex h-dvh flex-col overflow-hidden bg-linear-to-b from-[#0a5999] via-[#101f55] to-[#070f33]">
      <div className="safe-top mx-auto flex w-full max-w-md flex-1 flex-col gap-2.5 overflow-y-auto px-3.5 pb-4">
        <header className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setPhase("paused")}
            aria-label={t("play.pause")}
            className="press flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#142d64]"
          >
            <PauseIcon size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-black text-[#ffe28b]">{run.endless ? t("endless.name") : modeName(run.mode)}</h1>
            <p className="truncate text-xs text-[#c4eeff]">
              {t("grade.label", { grade: run.grade })} · {levelName(run.level)}
            </p>
          </div>
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-[13px] border bg-[#142d64] px-2.5 py-2 font-black text-[#ffe28b] tabular-nums"
            style={{ borderColor: accent }}
            aria-label={t("operations.points", { n: run.points })}
          >
            <StarIcon size={16} />
            {run.points}
          </span>
        </header>

        <div className="flex items-center gap-2 text-[13px] font-bold">
          {run.endless ? (
            <>
              <span className="text-base font-black tabular-nums">{t("endless.count", { n: run.correct })}</span>
              <span className="flex-1">
                <Lives left={run.lives ?? 0} size={20} />
              </span>
            </>
          ) : (
            <>
              <span className="tabular-nums">{t("operations.question", { n: shown, total: run.total })}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#28568d]">
                <span className="block h-full rounded-full transition-[width]" style={{ width: `${(shown / run.total) * 100}%`, background: accent }} />
              </span>
            </>
          )}
          <span className={`tabular-nums ${clock && left <= 5 ? "text-[#ffcc77]" : ""}`}>
            {clock ? t("operations.seconds", { n: left }) : t("operations.untimed")}
          </span>
        </div>

        {mixed && (
          <ol className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: MIXED_PHASES }, (_, i) => (
              <li
                key={i}
                className={`rounded-xl py-2 text-center text-xs font-bold ${i <= step ? "bg-[#27558a]" : "bg-[#162d55]"} ${
                  i === step ? "border-2" : "border border-[#436085]"
                }`}
                style={i === step ? { borderColor: PHASE_ACCENT[i] } : undefined}
              >
                {t(`operations.phase.${i}` as MessageKey)}
              </li>
            ))}
          </ol>
        )}

        {q && (
          <section className="flex flex-col items-center gap-1 rounded-[23px] border-2 bg-[#112956] px-3 py-7" style={{ borderColor: accent }}>
            <p
              key={run.index}
              className={`anim-pop text-center leading-tight font-black tabular-nums ${
                length <= 14
                  ? "text-[2.4rem]"
                  : length <= 19
                    ? "text-[1.9rem]"
                    : length <= 24
                      ? "text-[1.55rem]"
                      : length <= 30
                        ? "text-[1.3rem]"
                        : "text-[1.12rem]"
              }`}
            >
              {expression}
              {quotient} <span className={answered ? "" : "text-ink-soft"}>{answered ? formatNumber(q.answer) : "?"}</span>
            </p>
            <p className="text-xs" style={{ color: accent }}>
              {t("operations.how")}
            </p>
          </section>
        )}

        {q && answered && (
          <p className={`anim-fade rounded-[15px] p-3 text-center text-sm font-bold ${right ? "bg-[#176e59]" : "bg-[#893a5a]"}`}>
            {right
              ? t("operations.right")
              : t(timedOut(run) ? "operations.timeout" : "operations.wrong", { answer: formatNumber(q.answer) })}
          </p>
        )}

        {q && (
          <div className="grid grid-cols-2 gap-2.5">
            {q.choices.map((value) => {
              const isAnswer = answered && value === q.answer;
              const isWrong = answered && value === run.picked && !isAnswer;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={answered || phase !== "playing"}
                  onClick={() => onPick(value)}
                  className={`press min-h-19.25 rounded-[20px] border-2 px-1 font-black tabular-nums ${
                    longest <= 6 ? "text-[27px]" : longest <= 8 ? "text-[23px]" : "text-[19px]"
                  }`}
                  style={{
                    borderColor: isAnswer ? "#85ffb8" : isWrong ? "#ffa9b0" : accent,
                    background: isAnswer ? "#187c62" : isWrong ? "#9c4364" : "#1a3f78",
                  }}
                >
                  {formatNumber(value)}
                </button>
              );
            })}
          </div>
        )}

        {phase === "done" && (
          <p className="anim-pop mt-4 text-center text-3xl font-bold text-gold">{run.endless ? t("endless.over") : t("operations.done")}</p>
        )}
      </div>

      {phase === "ready" && (
        <div className="anim-fade fixed inset-0 flex flex-col items-center justify-center gap-3 bg-[#070f33]/85 px-8 text-center">
          <p className="text-3xl font-black text-gold">{t("operations.ready")}</p>
          <p className="text-ink-soft">{t("operations.how")}</p>
          <Button
            className="mt-3 w-48"
            onClick={() => {
              sounds.unlock();
              setPhase("playing");
            }}
          >
            {run.index > 0 ? t("play.continue") : t("operations.start")}
          </Button>
        </div>
      )}

      <Dialog
        open={phase === "paused"}
        onClose={() => setPhase("playing")}
        title={t("play.paused")}
        actions={
          <>
            <Button onClick={() => setPhase("playing")}>{t("play.continue")}</Button>
            <Button kind="quiet" onClick={() => goBack(router, "/games/operations")}>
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

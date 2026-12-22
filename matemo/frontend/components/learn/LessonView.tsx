"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { TopBar } from "@/components/game/GameParts";
import { BulbIcon, StopIcon, VolumeIcon, VolumeOffIcon } from "@/components/icons";
import { t, type MessageKey } from "@/lib/i18n";
import { adaptiveQuestion, coaching, focusOf, nextBand, supportQuestion, type Focus } from "@/lib/learn/adaptive";
import { LESSONS, questionCount, type Lesson } from "@/lib/learn/catalog";
import { canOpenLesson } from "@/lib/learn/access";
import { premiumPath } from "@/lib/premium";
import { advanced, completeLesson, openLesson, updateSession, useLearn, type Session } from "@/lib/learn/progress";
import type { Question } from "@/lib/learn/questions";
import { speak, stopSpeaking, useNarrator } from "@/lib/narrator";
import { useGrade } from "@/lib/profile";
import { buzz, narrationAllowed, sounds, useAudio } from "@/lib/sound";
import { useHydrated } from "@/lib/storage";
import { ArtFrame, LessonArt } from "./LessonArt";
import { lessonTitle } from "./parts";
import { QuestionArt } from "./QuestionArt";

/** How long a right answer stays before the next question; a passed concept check before practice (Kotlin's delays). */
const SHOW_RIGHT = 1250;
const CHECK_PASSED = 1850;
const CHECK_PASSED_EARLY = 2600;

const text = (key: string, vars?: Record<string, string | number>) => t(key as MessageKey, vars);
const plusFocus = (session: Session, focus: Focus) => ({ ...session.focus, [focus]: (session.focus[focus] ?? 0) + 1 });

/**
 * One lesson, as the Kotlin app's LearningPracticeSection: explore the idea with its picture, read the worked example
 * step by step (the picture grows with each step) and answer one concept question, then practise 4 or 8 questions
 * drawn at the band the last answer earned. A wrong answer is read for what it most likely missed; two wrong answers
 * open a similar, easier question first. Every step is saved, so a closed app reopens where it was.
 * Narration as Kotlin's (`lib/narrator.ts`): "Dinle" reads what is on screen, grades 1-2 hear each new step by itself,
 * the answers' feedback and the hint are read when they come (Selim, 7 December 2026).
 * Left out: the recorded studio clips (Kotlin shipped none), the stage numbers in capitals, the "not a certificate" notes.
 */
export function LessonView({ id }: { id: string }) {
  const lesson = LESSONS[id];
  const router = useRouter();
  const hydrated = useHydrated();
  const grade = useGrade() ?? 1;
  const state = useLearn();
  const session = state.lessons[id]?.session;

  // A lesson opened by its address (or after its result) gets its run here; one already open is kept.
  // A locked lesson (no Premium) opens Premium instead; read from the device, not from the first render.
  useEffect(() => {
    if (!canOpenLesson(id)) router.replace(premiumPath("/learn"));
    else openLesson(id);
  }, [id, router]);

  // What "Dinle" reads: the stage on screen sets it.
  const [speech, setSpeech] = useState("");
  const narrator = useNarrator();
  const stage = session?.stage;
  // A new stage silences the last one (Kotlin's moveTo); leaving the lesson silences it.
  useEffect(() => stopSpeaking(), [stage]);
  useEffect(() => () => stopSpeaking(), []);
  // Grades 1-2 hear each new step, question and its choices read by themselves (Kotlin's early reader).
  useEffect(() => {
    if (grade <= 2 && narrator.available && speech) speak(speech);
  }, [grade, narrator.available, speech]);

  if (!lesson) return null;
  const early = grade <= 2 && lesson.early;
  const active = hydrated && !!session && session.stage !== 3;

  return (
    <main className="world flex h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col overflow-y-auto px-4">
        <TopBar title={lessonTitle(id)} back="/learn" right={active && narrator.available ? <ListenButton text={speech} /> : null} />
        {active && session && (
          <>
            <PhaseStrip session={session} total={questionCount(lesson)} />
            {session.stage === 0 && <Explore lesson={lesson} grade={grade} early={early} onSpeech={setSpeech} />}
            {session.stage === 1 && <Worked lesson={lesson} session={session} grade={grade} early={early} onSpeech={setSpeech} />}
            {session.stage === 2 && (
              <Practice
                key={session.index}
                lesson={lesson}
                session={session}
                grade={grade}
                onSpeech={setSpeech}
                onDone={() => {
                  completeLesson(id);
                  sounds.victory();
                  router.replace(`/learn/lesson/${id}/result`);
                }}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}

/** Keşfet · Örnek · Çöz · Değerlendir, the one in progress lit, and how far the lesson is. */
function PhaseStrip({ session, total }: { session: Session; total: number }) {
  const current = session.stage === 0 ? 0 : session.stage === 1 ? 1 : session.index >= total - 2 ? 3 : 2;
  const progress = session.stage === 0 ? 0.12 : session.stage === 1 ? 0.24 : 0.5 + (0.45 * session.index) / total;
  const names = ["learn.phase.explore", "learn.phase.example", "learn.phase.solve", "learn.phase.assess"] as const;
  return (
    <div className="mb-4 flex flex-col gap-2">
      <ol className="grid grid-cols-4 gap-1.5">
        {names.map((name, i) => (
          <li
            key={name}
            aria-current={i === current ? "step" : undefined}
            className={`rounded-xl py-1.5 text-center text-xs font-bold ${
              i === current ? "border border-gold bg-tone text-gold" : i < current ? "bg-tone text-ink" : "bg-[#082240] text-ink-soft"
            }`}
          >
            {t(name)}
          </li>
        ))}
      </ol>
      <span className="block h-1.5 overflow-hidden rounded-full bg-[#082240]">
        <span className="block h-full rounded-full bg-[#67e8f9] transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
      </span>
    </div>
  );
}

/** "Dinle" / "Durdur" beside the title (Kotlin's lesson header button); muted while the sound effects are off. */
function ListenButton({ text: speech }: { text: string }) {
  const { speaking } = useNarrator();
  const allowed = narrationAllowed(useAudio());
  const label = !allowed ? t("learn.listen.off") : speaking ? t("learn.listen.stop") : t("learn.listen");
  return (
    <button
      type="button"
      disabled={!allowed || !speech}
      onClick={() => (speaking ? stopSpeaking() : speak(speech))}
      aria-label={label}
      title={label}
      className="press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-tone px-3 text-sm font-bold text-[#67e8f9] disabled:text-ink-soft disabled:opacity-60"
    >
      {!allowed ? <VolumeOffIcon size={20} /> : speaking ? <StopIcon size={20} /> : <VolumeIcon size={20} />}
      {allowed && (speaking ? t("learn.listen.stop") : t("learn.listen"))}
    </button>
  );
}

/** Hands the stage's text to "Dinle" whenever it changes. */
function useSpeech(onSpeech: (text: string) => void, speech: string) {
  useEffect(() => onSpeech(speech), [onSpeech, speech]);
}

const headlineText = (lesson: Lesson) =>
  lesson.bank === "starter" || lesson.bank === "journey" ? lessonTitle(lesson.id) : text(`${lesson.script}.headline`, lesson.scriptVars);

function Headline({ lesson }: { lesson: Lesson }) {
  return <h2 className="text-center text-xl leading-tight font-black">{headlineText(lesson)}</h2>;
}

function Caption({ lesson }: { lesson: Lesson }) {
  return <p className="w-full rounded-[13px] bg-tone p-3 text-center text-[17px] font-black text-gold">{t(lesson.caption, lesson.scriptVars)}</p>;
}

/** Stage 0: the idea, its picture whole. */
function Explore({ lesson, grade, early, onSpeech }: { lesson: Lesson; grade: number; early: boolean; onSpeech: (text: string) => void }) {
  const authored = lesson.bank === "starter" || lesson.bank === "journey";
  const body = authored ? `lesson.${lesson.id}.teach` : early ? `${lesson.script}.early` : `${lesson.script}.explain`;
  useSpeech(onSpeech, `${headlineText(lesson)}. ${text(body, lesson.scriptVars)}`);
  return (
    <>
      <div className="anim-fade flex flex-col gap-3">
        <Headline lesson={lesson} />
        <p className={`text-center ${early ? "text-lg leading-7" : "leading-6"} text-ink-soft`}>{text(body, lesson.scriptVars)}</p>
        <ArtFrame>
          <LessonArt lesson={lesson} grade={grade} step={lesson.steps - 1} complete />
          <Caption lesson={lesson} />
        </ArtFrame>
      </div>
      <div className="dock pb-safe-5 sticky bottom-0 -mx-4 mt-auto px-4 pt-6">
        <Button className="w-full" onClick={() => updateSession(lesson.id, () => ({ stage: 1, worked: 1 }))}>
          {t("learn.toSteps")}
        </Button>
      </div>
    </>
  );
}

/** Stage 1: the worked example a step at a time, then one question on the idea. */
function Worked({
  lesson,
  session,
  grade,
  early,
  onSpeech,
}: {
  lesson: Lesson;
  session: Session;
  grade: number;
  early: boolean;
  onSpeech: (text: string) => void;
}) {
  const shown = Math.min(lesson.steps, Math.max(1, session.worked));
  const allShown = shown >= lesson.steps;
  const [checkWrong, setCheckWrong] = useState(false);
  const { speaking } = useNarrator();
  const vars = lesson.scriptVars;
  const options = session.seed % 2 === 0 ? (["right", "wrong"] as const) : (["wrong", "right"] as const);
  // The step just shown; with the last one, the question and its choices too (Kotlin's speechText).
  const step = text(`${lesson.script}.s${shown - 1}`, vars);
  useSpeech(
    onSpeech,
    allShown
      ? `${step}. ${text(`${lesson.script}.check`, vars)}. ${t("learn.speak.choices", { list: options.map((o) => text(`${lesson.script}.${o}`, vars)).join(". ") })}`
      : step,
  );
  const lastStep = useRef<HTMLLIElement>(null);
  const reveal = () => {
    if (allShown) return;
    sounds.tap();
    updateSession(lesson.id, (s) => ({ worked: Math.min(lesson.steps, s.worked + 1) }));
  };

  useEffect(() => {
    lastStep.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [shown]);

  // A passed check moves on by itself, after its reason has been read (and heard to the end, as in Kotlin).
  useEffect(() => {
    if (!session.conceptPassed || !allShown || speaking) return;
    const timer = window.setTimeout(() => updateSession(lesson.id, () => ({ stage: 2 })), early ? CHECK_PASSED_EARLY : CHECK_PASSED);
    return () => window.clearTimeout(timer);
  }, [session.conceptPassed, allShown, early, lesson.id, speaking]);

  const answer = (option: "right" | "wrong") => {
    if (session.conceptPassed) return;
    if (option === "right") {
      sounds.correct();
      setCheckWrong(false);
      speak(text(`${lesson.script}.why`, vars));
      updateSession(lesson.id, () => ({ conceptPassed: true }));
    } else {
      sounds.wrong();
      buzz(60);
      setCheckWrong(true);
      speak(t(lesson.checkHint));
      updateSession(lesson.id, (s) => ({ conceptErrors: s.conceptErrors + 1, focus: plusFocus(s, focusOf(lesson.id)) }));
    }
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        <Headline lesson={lesson} />
        <ArtFrame onClick={allShown ? undefined : reveal} label={t("learn.nextStep")}>
          <LessonArt lesson={lesson} grade={grade} step={shown - 1} complete={false} />
          {allShown && <Caption lesson={lesson} />}
        </ArtFrame>
        <ol className="flex flex-col gap-2">
          {Array.from({ length: shown }, (_, i) => (
            <li
              key={i}
              ref={i === shown - 1 ? lastStep : undefined}
              className={`anim-fade flex gap-3 rounded-2xl border p-3 ${i === shown - 1 ? "border-white/15 bg-tone" : "border-transparent bg-card"}`}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#082240] text-sm font-black text-gold">{i + 1}</span>
              <span className={early ? "text-lg leading-7" : "leading-6"}>{text(`${lesson.script}.s${i}`, vars)}</span>
            </li>
          ))}
        </ol>

        {allShown && (
          <section className="anim-pop mt-2 flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4">
            <h3 className="font-black text-gold">{t("learn.check.title")}</h3>
            <p className={`font-bold ${early ? "text-lg" : ""}`}>{text(`${lesson.script}.check`, vars)}</p>
            <div className="flex flex-col gap-2">
              {options.map((option) => {
                const lit = session.conceptPassed && option === "right";
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={session.conceptPassed}
                    onClick={() => answer(option)}
                    className="press min-h-14 rounded-2xl border-2 px-4 py-2 text-left font-bold"
                    style={{ borderColor: lit ? "#85ffb8" : "#3b6ea5", background: lit ? "#187c62" : "#11365f" }}
                  >
                    {text(`${lesson.script}.${option}`, vars)}
                  </button>
                );
              })}
            </div>
            {session.conceptPassed ? (
              <p className="anim-fade rounded-[15px] bg-[#176e59] p-3 text-sm font-bold">{text(`${lesson.script}.why`, vars)}</p>
            ) : (
              checkWrong && <p className="anim-fade rounded-[15px] bg-[#893a5a] p-3 text-sm font-bold">{t(lesson.checkHint)}</p>
            )}
          </section>
        )}
      </div>
      {!allShown && (
        <div className="dock pb-safe-5 sticky bottom-0 -mx-4 mt-auto px-4 pt-6">
          <p className="mb-2 text-center text-sm font-bold text-ink-soft">{t("learn.step", { n: shown, all: lesson.steps })}</p>
          <Button className="w-full" onClick={reveal}>
            {t("learn.nextStep")}
          </Button>
        </div>
      )}
      {allShown && <div className="pb-safe-6" />}
    </>
  );
}

function Choices({
  question,
  picked,
  right,
  onPick,
  tone,
}: {
  question: Question;
  picked: number[];
  right: boolean;
  onPick: (value: number) => void;
  tone: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {question.choices.map((value) => {
        const isAnswer = right && value === question.answer;
        const isWrong = picked.includes(value);
        return (
          <button
            key={value}
            type="button"
            disabled={right || isWrong}
            onClick={() => onPick(value)}
            className="press min-h-15.5 rounded-[18px] border-2 text-2xl font-black tabular-nums disabled:opacity-100"
            style={{
              borderColor: isAnswer ? "#85ffb8" : isWrong ? "#ffa9b0" : "#3b6ea5",
              background: isAnswer ? "#187c62" : isWrong ? "#7a3450" : tone,
              opacity: isWrong ? 0.75 : 1,
            }}
          >
            {value}
          </button>
        );
      })}
    </div>
  );
}

/** Stage 2: one practice question (the page keys it by its index, so a new question starts clean). */
function Practice({
  lesson,
  session,
  grade,
  onDone,
  onSpeech,
}: {
  lesson: Lesson;
  session: Session;
  grade: number;
  onDone: () => void;
  onSpeech: (text: string) => void;
}) {
  const total = questionCount(lesson);
  const band = session.bands[session.index] ?? "core";
  const q = useMemo(() => adaptiveQuestion(lesson, session.seed, session.index, band), [lesson, session.seed, session.index, band]);
  const support = useMemo(() => supportQuestion(lesson, session.seed, session.index, q), [lesson, session.seed, session.index, q]);
  const canSupport = t(support.prompt.key, support.prompt.vars) !== t(q.prompt.key, q.prompt.vars) || support.answer !== q.answer;
  // The question on screen and its choices (the similar one while it is open).
  const shownQ = session.support ? support : q;
  useSpeech(onSpeech, `${t(shownQ.prompt.key, shownQ.prompt.vars)}. ${t("learn.speak.choices", { list: shownQ.choices.join(", ") })}`);
  const [right, setRight] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [supportPicked, setSupportPicked] = useState<number[]>([]);
  const [supportNote, setSupportNote] = useState<MessageKey | null>(null);
  const [back, setBack] = useState(false);

  // The right answer seen: the next question at the band it earned, or the end.
  useEffect(() => {
    if (!right) return;
    const timer = window.setTimeout(() => {
      if (session.index >= total - 1) onDone();
      else updateSession(lesson.id, (s) => advanced(s, nextBand(band, s.tries, s.hint, s.supportUsed)));
    }, SHOW_RIGHT);
    return () => window.clearTimeout(timer);
    // The session changes as it is saved; the timer belongs to this answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [right]);

  const openSupport = () =>
    updateSession(lesson.id, (s) => ({ support: true, supportUsed: true, ...(s.hint ? {} : { hint: true, hints: s.hints + 1 }) }));

  const pick = (value: number) => {
    if (right) return;
    if (value === q.answer) {
      sounds.correct();
      stopSpeaking();
      setRight(true);
      return;
    }
    sounds.wrong();
    buzz(60);
    setPicked((p) => [...p, value]);
    const { focus, firstStep } = coaching(lesson.id, q, value);
    speak(`${t("learn.wrong")} ${t(firstStep)}`);
    updateSession(lesson.id, (s) => {
      const tries = s.tries + 1;
      // The second wrong answer opens the similar question (it counts as a hint, as in Kotlin).
      const opens = tries >= 2 && !s.supportUsed && canSupport;
      return {
        wrong: s.wrong + 1,
        tries,
        lastChoice: value,
        focus: plusFocus(s, focus),
        ...(opens ? { support: true, supportUsed: true, ...(s.hint ? {} : { hint: true, hints: s.hints + 1 }) } : {}),
      };
    });
  };

  const pickSupport = (value: number) => {
    if (value === support.answer) {
      sounds.correct();
      stopSpeaking();
      setBack(true);
      setSupportNote(null);
      updateSession(lesson.id, () => ({ support: false }));
      return;
    }
    sounds.wrong();
    buzz(60);
    setSupportPicked((p) => [...p, value]);
    const coach = coaching(lesson.id, support, value);
    setSupportNote(coach.firstStep);
    speak(t(coach.firstStep));
    updateSession(lesson.id, (s) => ({ wrong: s.wrong + 1, tries: s.tries + 1, supportErrors: s.supportErrors + 1, focus: plusFocus(s, coach.focus) }));
  };

  const coach = session.lastChoice !== undefined && !right ? coaching(lesson.id, q, session.lastChoice) : null;
  const assess = session.index >= total - 2;

  return (
    <div className="flex flex-col gap-3 pb-safe-6">
      <p className="flex items-center justify-between text-sm font-bold text-ink-soft tabular-nums">
        <span>{t("learn.question", { n: session.index + 1, all: total })}</span>
        {assess && <span className="text-gold">{t("learn.assess")}</span>}
      </p>

      {session.support ? (
        <section className="anim-pop flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4">
          <h3 className="text-sm font-black text-gold">{t("learn.support.title")}</h3>
          <p className="text-lg leading-7 font-bold">{t(support.prompt.key, support.prompt.vars)}</p>
          {support.visual && <QuestionArt visual={support.visual} grade={grade} />}
          <Choices question={support} picked={supportPicked} right={false} onPick={pickSupport} tone="#1a3f78" />
          {supportNote && <p className="anim-fade text-sm leading-5 text-[#ffdbb5]">{t(supportNote)}</p>}
          {session.supportErrors >= 2 && (
            <p className="anim-fade text-sm leading-5 text-[#b6f2df]">{t("learn.support.solution", { text: t(support.explain.key, support.explain.vars) })}</p>
          )}
          <Button kind="quiet" size="md" onClick={() => updateSession(lesson.id, () => ({ support: false }))}>
            {t("learn.support.back")}
          </Button>
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-[20px] border border-[#2c5a8c] bg-linear-to-b from-[#11365f] to-[#0a2540] p-4">
            <p key={session.index} className={`anim-pop font-black ${grade <= 2 ? "text-[23px] leading-8" : "text-xl leading-7"}`}>
              {t(q.prompt.key, q.prompt.vars)}
            </p>
            {q.visual && <QuestionArt visual={q.visual} grade={grade} />}
          </section>
          <Choices question={q} picked={picked} right={right} onPick={pick} tone="#1a3f78" />

          {back && !right && <p className="anim-fade text-sm font-bold text-[#9deed6]">{t("learn.support.solved")}</p>}

          {right ? (
            <p className="anim-fade rounded-[15px] bg-[#176e59] p-3 text-sm font-bold">
              {t("learn.right")} {t(q.explain.key, q.explain.vars)}
            </p>
          ) : (
            coach && (
              <section className="anim-fade flex flex-col gap-2 rounded-[17px] border border-line bg-card p-3.5">
                <p className="text-sm font-bold text-[#ffd1ae]">{t("learn.wrong")}</p>
                <h3 className="font-bold">{t(coach.heading.key, coach.heading.vars)}</h3>
                <p className="text-sm leading-5">{t(coach.firstStep)}</p>
                <p className="text-xs leading-4.5 text-[#c4e5ec]">{t(coach.nextStep)}</p>
                {!session.supportUsed && canSupport && (
                  <Button kind="quiet" size="md" className="mt-1" onClick={openSupport}>
                    {t("learn.support.open")}
                  </Button>
                )}
              </section>
            )
          )}

          {!right &&
            (session.hint ? (
              <p className="anim-fade flex gap-2 rounded-[15px] border border-[#3b6ea5]/60 p-3 text-sm leading-5">
                <BulbIcon size={18} className="mt-0.5 shrink-0 text-gold" />
                {t(`lesson.${lesson.id}.hint` as MessageKey)}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => {
                  speak(t(`lesson.${lesson.id}.hint` as MessageKey));
                  updateSession(lesson.id, (s) => ({ hint: true, hints: s.hints + 1 }));
                }}
                className="press inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#3b6ea5] font-bold text-[#67e8f9]"
              >
                <BulbIcon size={20} />
                {t("learn.hint")}
              </button>
            ))}
        </>
      )}
    </div>
  );
}

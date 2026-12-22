"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { CheckIcon, ChevronRightIcon, LockIcon, SearchIcon } from "@/components/icons";
import { AREA_ACCENT, lessonTitle, TopicCard, TopicCover } from "@/components/learn/parts";
import { TabBar } from "@/components/TabBar";
import { t, type MessageKey } from "@/lib/i18n";
import { focusName } from "@/lib/learn/adaptive";
import { AREAS, journeysFor, lessonsFor, topicOfLesson, topicsFor, type Area, type Journey } from "@/lib/learn/catalog";
import { canOpenLesson, useLessonOpen } from "@/lib/learn/access";
import { premiumPath, usePremiumHidden } from "@/lib/premium";
import { filterTopics, type TopicFilter } from "@/lib/learn/search";
import { dueLessons, nextLesson, openLesson, useLearn, type LearnState } from "@/lib/learn/progress";
import { useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * The Öğren tab, as the Kotlin app's LearnTabScreen: the next lesson on top, the lessons due for review, the grade's
 * journeys, then its curriculum topics by area with the atlas covers. Above the topics, as in Kotlin: from grade 3 the
 * topic search (its own page, `/learn/search`, rules.speys.site/ui → search) and the area chips with "Bitirmediklerim"
 * (Selim, 7 December 2026); the filter is kept in the address, so coming back from a topic finds it as it was.
 * Left out: the hero paragraph, the "not the whole curriculum" notes, the learning report.
 */
export default function LearnPage() {
  const hydrated = useHydrated();
  const chosen = useGrade();
  const grade = chosen ?? 1;
  const state = useLearn();
  const router = useRouter();
  const [gradeOpen, setGradeOpen] = useState(false);
  // The time is read once a page: due lessons don't move while it is open.
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (hydrated && chosen === null) setGradeOpen(true);
  }, [hydrated, chosen]);

  const lessons = useMemo(() => lessonsFor(grade), [grade]);
  const done = lessons.filter((l) => state.lessons[l.id]?.done).length;
  const canOpen = useLessonOpen();
  // Where Premium is hidden (the iPhone) its lessons aren't offered: not counted, no journey that runs through them.
  const hidden = usePremiumHidden();
  const offered = hidden ? lessons.filter((l) => canOpen(l.id)) : lessons;
  const journeys = journeysFor(grade).filter((journey) => !hidden || journey.lessons.every(canOpen));
  const next = nextLesson(state, grade, canOpen);
  const due = hydrated ? dueLessons(state, grade, now) : [];
  const topics = topicsFor(grade);
  const areas = AREAS.filter((area) => topics.some((topic) => topic.area === area));

  const [filter, setFilter] = useState<TopicFilter>({ area: null, left: false });
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const area = params.get("area") as Area | null;
    setFilter({ area: area && AREAS.includes(area) ? area : null, left: params.get("left") === "1" });
  }, []);
  const changeFilter = (next: TopicFilter) => {
    setFilter(next);
    const params = new URLSearchParams();
    if (next.area) params.set("area", next.area);
    if (next.left) params.set("left", "1");
    const query = params.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };
  // An area the grade doesn't have (the grade was changed) filters nothing.
  const shownFilter = { area: filter.area && areas.includes(filter.area) ? filter.area : null, left: filter.left };
  const shown = filterTopics(topics, shownFilter, (id) => !!state.lessons[id]?.done);

  const open = (id: string, journey?: string) => {
    // Without Premium a locked lesson opens Premium instead.
    if (!canOpenLesson(id)) {
      router.push(premiumPath("/learn"));
      return;
    }
    openLesson(id, journey);
    router.push(`/learn/lesson/${id}`);
  };

  return (
    <main className="world flex h-dvh flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-md px-4 pb-8">
          {/* The title and the grade stay on top while the lessons scroll under them. */}
          <header className="world-top pt-safe-5 sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 px-4 pb-4">
            <div>
              <h1 className="text-2xl font-black text-gold">{t("learn.title")}</h1>
              <p className="text-sm text-ink-soft tabular-nums">{hydrated ? t("learn.lessons", { done, all: offered.length }) : " "}</p>
            </div>
            <GradeChip grade={hydrated ? chosen : null} onClick={() => setGradeOpen(true)} />
          </header>

          {hydrated && next && <NextCard id={next} grade={grade} state={state} onOpen={() => open(next)} />}

          {due.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-2 text-lg font-black">{t("learn.review.title")}</h2>
              <ul className="flex flex-col gap-2">
                {due.slice(0, 3).map((id) => {
                  const focus = state.lessons[id]?.last?.focus;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => open(id)}
                        className="press flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-card px-4 py-2.5 text-left"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">{lessonTitle(id)}</span>
                          {focus && <span className="block truncate text-xs text-ink-soft">{t("learn.review.focus", { focus: t(focusName(focus)) })}</span>}
                        </span>
                        <span className="shrink-0 text-sm font-bold text-[#67e8f9]">{t("learn.review.again")}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {journeys.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-2 text-lg font-black">{t("learn.journeys")}</h2>
              <ul className="strip flex snap-x snap-mandatory gap-3">
                {journeys.map((journey) => (
                  <li key={journey.id} className="w-[78%] max-w-75 shrink-0 snap-start">
                    <JourneyCard journey={journey} state={hydrated ? state : { lessons: {} }} onOpen={open} canOpen={canOpen} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-6">
            <div className="mb-1 flex items-baseline justify-between">
              <h2 className="text-lg font-black">{t("learn.topics")}</h2>
              <span className="text-sm text-ink-soft">{t("learn.topic.count", { n: shown.length })}</span>
            </div>
            {hydrated && grade >= 3 && (
              <Link
                href="/learn/search"
                className="press mt-2 flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-4 text-ink-soft"
              >
                <SearchIcon size={20} className="shrink-0" />
                <span className="truncate">{t("learn.search")}</span>
              </Link>
            )}
            <ul className="strip mt-3 flex gap-2" role="group" aria-label={t("learn.filter.label")}>
              {[null, ...areas].map((area) => (
                <li key={area ?? "all"} className="shrink-0">
                  <FilterChip on={shownFilter.area === area} onClick={() => changeFilter({ ...filter, area })}>
                    {t(area ? (`learn.filter.${area}` as MessageKey) : "learn.filter.all")}
                  </FilterChip>
                </li>
              ))}
              <li className="shrink-0">
                <FilterChip on={filter.left} onClick={() => changeFilter({ ...filter, left: !filter.left })}>
                  {t("learn.filter.left")}
                </FilterChip>
              </li>
            </ul>
            {shown.length === 0 && (
              <div className="mt-4 flex flex-col items-center gap-3 rounded-[18px] border border-line bg-card p-4">
                <p className="font-bold">{t("learn.filter.none")}</p>
                <Button kind="quiet" size="md" onClick={() => changeFilter({ area: null, left: false })}>
                  {t("learn.filter.reset")}
                </Button>
              </div>
            )}
            {AREAS.map((area) => {
              const inArea = shown.filter((topic) => topic.area === area);
              if (inArea.length === 0) return null;
              return (
                <div key={area} className="mt-4">
                  <h3 className="mb-2 text-sm font-black" style={{ color: AREA_ACCENT[area] }}>
                    {t(`learn.area.${area}` as MessageKey)}
                  </h3>
                  <ul className="grid grid-cols-2 gap-2.5">
                    {inArea.map((topic) => (
                      <li key={topic.id}>
                        <TopicCard topic={topic} finished={hydrated ? topic.lessons.filter((id) => state.lessons[id]?.done).length : null} />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        </div>
      </div>
      <TabBar current="/learn" />
      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} grade={chosen} />
    </main>
  );
}

/** A filter chip (rules.speys.site/ui → a chosen filter doesn't shout): one tone lighter, a faint grey edge, bright text. */
function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`press min-h-10 rounded-xl border px-3.5 text-sm font-bold whitespace-nowrap ${
        on ? "border-white/15 bg-tone text-ink" : "border-transparent bg-card text-ink-soft"
      }`}
    >
      {children}
    </button>
  );
}

/** The one lesson to go on with: where it is, and its button. */
function NextCard({ id, grade, state, onOpen }: { id: string; grade: number; state: LearnState; onOpen: () => void }) {
  const rec = state.lessons[id];
  const stage = rec?.session?.stage ?? (rec?.done ? 3 : 0);
  const topic = topicOfLesson(grade, id);
  const label = stage === 3 ? t("learn.redo") : stage > 0 ? t("learn.resume") : t("learn.start");
  return (
    <section className="overflow-hidden rounded-[22px] border border-line bg-card">
      {topic && <TopicCover area={topic.area} className="w-full" />}
      <div className="flex flex-col gap-1 p-4">
        <p className="text-sm font-bold text-[#67e8f9]">{t("learn.next")}</p>
        <h2 className="text-xl leading-tight font-black">{lessonTitle(id)}</h2>
        <p className="text-sm text-ink-soft">{t(`learn.stage.${stage}` as MessageKey)}</p>
        <Button className="mt-3 w-full" onClick={onOpen}>
          {label}
        </Button>
      </div>
    </section>
  );
}

/** A journey: its stops in a row, done ones filled, the next one ringed (Kotlin's LearningJourneyRouteCard). */
function JourneyCard({
  journey,
  state,
  onOpen,
  canOpen,
}: {
  journey: Journey;
  state: LearnState;
  onOpen: (id: string, journey?: string) => void;
  canOpen: (id: string) => boolean;
}) {
  const doneCount = journey.lessons.filter((id) => state.lessons[id]?.done).length;
  const next = journey.lessons.find((id) => !state.lessons[id]?.done);
  const target = next ?? journey.lessons[journey.lessons.length - 1];
  return (
    <div className="flex h-full flex-col gap-3 rounded-[20px] border border-line bg-card p-4">
      <h3 className="leading-tight font-black text-gold">{t(journey.title)}</h3>
      <ol className="flex items-center">
        {journey.lessons.map((id, i) => {
          const isDone = !!state.lessons[id]?.done;
          const isNext = id === next;
          return (
            <li key={id} className="flex flex-1 items-center last:flex-none">
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-black ${
                  isDone ? "border-[#94f0d8] bg-[#94f0d8] text-[#082240]" : isNext ? "border-gold text-gold" : "border-[#3b6ea5] text-ink-soft"
                }`}
                aria-label={lessonTitle(id)}
              >
                {isDone ? <CheckIcon size={16} /> : canOpen(id) ? i + 1 : <LockIcon size={14} />}
              </span>
              {i < journey.lessons.length - 1 && <span className={`mx-1 h-0.5 flex-1 rounded ${isDone ? "bg-[#94f0d8]" : "bg-[#3b6ea5]"}`} />}
            </li>
          );
        })}
      </ol>
      <p className="min-h-10 text-sm text-ink-soft">{lessonTitle(target)}</p>
      <button
        type="button"
        onClick={() => onOpen(target, journey.id)}
        className="press mt-auto inline-flex min-h-11 items-center justify-between rounded-xl bg-tone px-4 font-bold"
      >
        {next ? t("learn.journey.continue") : t("learn.journey.again")}
        <span className="inline-flex items-center gap-1 text-xs text-ink-soft tabular-nums">
          {doneCount}/{journey.lessons.length}
          <ChevronRightIcon size={18} />
        </span>
      </button>
    </div>
  );
}

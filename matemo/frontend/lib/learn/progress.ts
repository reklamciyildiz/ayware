import { LESSON, recordDailyRun } from "../daily";
import { readStored, useStored, writeStored } from "../storage";
import { lessonsFor, questionCount, LESSONS } from "./catalog";
import { initialBand, reviewAfter, type Band, type Focus } from "./adaptive";

/**
 * What Öğren keeps, under `mm.learn` (Kotlin's LearningJourneyProgress, one object instead of a key per field): per
 * lesson whether it was finished, its best accuracy, how many runs, when it comes back for review, and the run in
 * progress, saved after every step so a closed app reopens on the same step, the same question, the same numbers.
 * A finished run stays (stage 3) for the result page until the lesson is opened again.
 */
export type Stage = 0 | 1 | 2 | 3;

export interface Session {
  seed: number;
  /** 0 explore, 1 worked example + concept check, 2 practice, 3 finished. */
  stage: Stage;
  /** The practice question being answered. */
  index: number;
  /** Worked steps shown so far (at least one). */
  worked: number;
  conceptPassed: boolean;
  conceptErrors: number;
  wrong: number;
  hints: number;
  /** Each practice question's band, set when the one before it was answered. */
  bands: Band[];
  /** The question on screen: wrong tries, the last wrong choice, whether its hint or a support question was used. */
  tries: number;
  lastChoice?: number;
  hint: boolean;
  support: boolean;
  supportUsed: boolean;
  supportErrors: number;
  /** What the wrong answers pointed at, counted. */
  focus: Partial<Record<Focus, number>>;
  /** The journey this lesson was opened from. */
  journey?: string;
}

export interface LessonRecord {
  done: boolean;
  best: number;
  runs: number;
  reviewAt?: number;
  cleanStreak: number;
  last?: { wrong: number; hints: number; conceptErrors: number; focus?: Focus; days: number };
  session?: Session;
}

export interface LearnState {
  last?: string;
  lessons: Record<string, LessonRecord>;
}

const KEY = "mm.learn";
const EMPTY: LearnState = { lessons: {} };
const DAY = 86_400_000;

const record = (state: LearnState, id: string): LessonRecord => state.lessons[id] ?? { done: false, best: 0, runs: 0, cleanStreak: 0 };

function fresh(rec: LessonRecord, seed: number, journey?: string): Session {
  const last = rec.last;
  return {
    seed,
    stage: 0,
    index: 0,
    worked: 1,
    conceptPassed: false,
    conceptErrors: 0,
    wrong: 0,
    hints: 0,
    bands: [initialBand(rec.runs, last?.wrong ?? 0, last?.hints ?? 0, last?.conceptErrors ?? 0)],
    tries: 0,
    hint: false,
    support: false,
    supportUsed: false,
    supportErrors: 0,
    focus: {},
    journey,
  };
}

/** Opening a lesson: the run in progress, or a new one (a finished run starts over with new numbers). */
export function opened(state: LearnState, id: string, seed: number, journey?: string): LearnState {
  const rec = record(state, id);
  const keep = rec.session && rec.session.stage !== 3;
  const session = keep ? { ...rec.session!, journey: journey ?? rec.session!.journey } : fresh(rec, seed, journey);
  return { last: id, lessons: { ...state.lessons, [id]: { ...rec, session } } };
}

export function withSession(state: LearnState, id: string, change: (session: Session) => Partial<Session>): LearnState {
  const rec = record(state, id);
  if (!rec.session) return state;
  return { ...state, lessons: { ...state.lessons, [id]: { ...rec, session: { ...rec.session, ...change(rec.session) } } } };
}

/** The question after this one: its band, and a clean slate for the hint, the tries and the support question. */
export function advanced(session: Session, band: Band): Partial<Session> {
  const bands = [...session.bands];
  bands[session.index + 1] = band;
  return { index: session.index + 1, bands, tries: 0, lastChoice: undefined, hint: false, support: false, supportUsed: false, supportErrors: 0 };
}

/** The focus the run's wrong answers pointed at most, and how often. */
export function sessionFocus(session: Session): { focus: Focus; attempts: number } | null {
  let best: { focus: Focus; attempts: number } | null = null;
  for (const [focus, attempts] of Object.entries(session.focus) as [Focus, number][])
    if (attempts > 0 && (!best || attempts > best.attempts)) best = { focus, attempts };
  return best;
}

/** A finished run: accuracy, the review day, the record. */
export function completed(state: LearnState, id: string, now: number): LearnState {
  const rec = record(state, id);
  const session = rec.session;
  if (!session || session.stage === 3) return state;
  const total = questionCount(LESSONS[id]);
  const accuracy = Math.floor((100 * total) / (total + session.wrong));
  const focus = sessionFocus(session);
  const review = reviewAfter(
    { wrong: session.wrong, hints: session.hints, conceptErrors: session.conceptErrors, focusAttempts: focus?.attempts ?? 0 },
    rec.cleanStreak,
  );
  return {
    ...state,
    lessons: {
      ...state.lessons,
      [id]: {
        done: true,
        best: Math.max(rec.best, accuracy),
        runs: rec.runs + 1,
        reviewAt: now + review.days * DAY,
        cleanStreak: review.cleanStreak,
        last: { wrong: session.wrong, hints: session.hints, conceptErrors: session.conceptErrors, focus: focus?.focus, days: review.days },
        session: { ...session, stage: 3 },
      },
    },
  };
}

export const isReviewDue = (rec: LessonRecord | undefined, now: number) => !!rec?.done && !!rec.reviewAt && now >= rec.reviewAt;

/**
 * The library's next lesson: the last one opened while unfinished, else the first unfinished, else the last opened.
 * `open` leaves out the lessons this device can't open (without Premium).
 */
export function nextLesson(state: LearnState, grade: number, open: (id: string) => boolean = () => true): string | undefined {
  const lessons = lessonsFor(grade)
    .map((l) => l.id)
    .filter(open);
  const last = state.last && lessons.includes(state.last) ? state.last : undefined;
  if (last && !state.lessons[last]?.done) return last;
  return lessons.find((id) => !state.lessons[id]?.done) ?? last ?? lessons[0];
}

/** Lessons due for review in this grade, the longest waiting first. */
export function dueLessons(state: LearnState, grade: number, now: number): string[] {
  return lessonsFor(grade)
    .map((l) => l.id)
    .filter((id) => isReviewDue(state.lessons[id], now))
    .sort((a, b) => (state.lessons[a].reviewAt ?? 0) - (state.lessons[b].reviewAt ?? 0));
}

// The device side.

export const readLearn = () => readStored<LearnState>(KEY, EMPTY);
export const useLearn = () => useStored<LearnState>(KEY, EMPTY);
const save = (state: LearnState) => writeStored(KEY, state);

export function openLesson(id: string, journey?: string) {
  save(opened(readLearn(), id, Date.now(), journey));
}

export function updateSession(id: string, change: (session: Session) => Partial<Session>) {
  save(withSession(readLearn(), id, change));
}

/** Finishes the run once (a page reloaded on the last answer does not count it twice). A lesson gives no stars of its own (as in Kotlin); the day's path
 * has a lesson stop, and that stop gives its star. */
export function completeLesson(id: string) {
  const before = readLearn();
  const after = completed(before, id, Date.now());
  if (after === before) return;
  save(after);
  // The day's path has a lesson stop.
  recordDailyRun(LESSON);
}

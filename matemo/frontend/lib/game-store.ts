"use client";

import { useMemo } from "react";
import { recordDailyRun } from "./daily";
import { awardStars } from "./profile";
import { readStored, useStored, writeStored } from "./storage";

/**
 * What every game keeps, under `mm.<game>.*`: the run in progress (saved after every move, so a closed app resumes
 * on the same question), the last finished run for the result page, the best result per level, the last choices on
 * the map.
 */
export interface LevelRecord {
  runs: number;
  bestStars: number;
  bestScore: number;
  lastSeed: number;
  /** Seconds played to the end of a run, added up; older records have none (read as 0). */
  seconds?: number;
}

/** A run's length: from its start (the seed is the start time) to now, at most half an hour, for a run left open. */
export function runSeconds(seed: number, now = Date.now()): number {
  return Math.round(Math.min(Math.max(0, now - seed), 30 * 60 * 1000) / 1000);
}

interface BaseRun {
  seed: number;
  completed: boolean;
}

export function createGameStore<Run extends BaseRun, Level extends string, Choice>(options: {
  game: string;
  isValid: (value: unknown) => value is Run;
  level: (run: Run) => Level;
  stars: (run: Run) => number;
  score: (run: Run) => number;
  /** The star book's key for a level (the Kotlin app's, so saved stars can be matched later). */
  starKey: (level: Level) => string;
  firstChoice: Choice;
  /** The game the day's path counts a finished run for, when it is not `game` (a mode inside another game). */
  daily?: string;
  /** Moves records kept under an older level key to today's (returns the same object when there is nothing to move). */
  upgrade?: (records: Partial<Record<string, LevelRecord>>) => Partial<Record<string, LevelRecord>>;
}) {
  const RUN = `mm.${options.game}.run`;
  const LAST = `mm.${options.game}.last`;
  const RECORDS = `mm.${options.game}.records`;
  const CHOICE = `mm.${options.game}.choice`;
  const NONE = {} as Partial<Record<Level, LevelRecord>>;

  const upgrade = (records: Partial<Record<Level, LevelRecord>>) =>
    (options.upgrade ? options.upgrade(records) : records) as Partial<Record<Level, LevelRecord>>;
  const open = (value: unknown): Run | null => (options.isValid(value) && !value.completed ? value : null);

  return {
    readRun: () => open(readStored<unknown>(RUN, null)),
    useRun: () => open(useStored<unknown>(RUN, null)),
    saveRun: (run: Run | null) => writeStored(RUN, run),
    useLastResult: (): Run | null => {
      const run = useStored<unknown>(LAST, null);
      return options.isValid(run) && run.completed ? run : null;
    },
    useRecords: () => {
      const records = useStored<Partial<Record<Level, LevelRecord>>>(RECORDS, NONE);
      // eslint-disable-next-line react-hooks/exhaustive-deps
      return useMemo(() => upgrade(records), [records]);
    },
    useChoice: () => useStored<Choice>(CHOICE, options.firstChoice),
    saveChoice: (choice: Choice) => writeStored(CHOICE, choice),

    /** A finished run: its stars, the level's record (once per run), the result page's copy. */
    finish(run: Run) {
      if (!run.completed) return;
      const level = options.level(run);
      awardStars(options.starKey(level), options.stars(run));
      const records = upgrade(readStored<Partial<Record<Level, LevelRecord>>>(RECORDS, {}));
      const before = records[level];
      if (before?.lastSeed !== run.seed) {
        writeStored(RECORDS, {
          ...records,
          [level]: {
            runs: (before?.runs ?? 0) + 1,
            bestStars: Math.max(before?.bestStars ?? 0, options.stars(run)),
            bestScore: Math.max(before?.bestScore ?? 0, options.score(run)),
            lastSeed: run.seed,
            seconds: (before?.seconds ?? 0) + runSeconds(run.seed),
          },
        });
        recordDailyRun(options.daily ?? options.game);
      }
      writeStored(LAST, run);
      writeStored(RUN, null);
    },
  };
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { EndlessRow, LobbyNote, RoundRow } from "@/components/game/Board";
import { rankIcon, Segmented, StartDock, TierPager, TopBar } from "@/components/game/GameParts";
import { endlessResume, tierName } from "@/components/game/RoundBoard";
import { ForestTile } from "@/components/forest/ForestTile";
import { GradeChip, GradeSheet } from "@/components/GradeSheet";
import { ChevronRightIcon, StarIcon } from "@/components/icons";
import { classicPicture, ClassicSheet, classicTopic, useClassicResume, type ClassicRegion } from "@/components/hunt/ClassicSheet";
import { HuntTile } from "@/components/hunt/HuntTile";
import { Dialog } from "@/components/Sheet";
import { FOREST_BOARD, forestStore } from "@/lib/forest/store";
import { BEACH_BOARD, TEMPLE_BOARD } from "@/lib/hunt/classic-board";
import { beachStore, templeStore } from "@/lib/hunt/classic-store";
import { t, type MessageKey } from "@/lib/i18n";
import { useTierLock } from "@/lib/premium";
import { begin, beginEndless, CHAPTER_LIST, DIFFICULTIES, missionGroup, TASKS_PER_CHAPTER, worldOf, type Chapter, type Difficulty } from "@/lib/hunt/engine";
import { chapterPlace, HUNT, HUNT_BOARD as BOARD, huntStore, placeChapter, WORLD_ACCENT } from "@/lib/hunt/store";
import { readGrade, useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

const chapterName = (c: Chapter) => t(`hunt.chapter.${c}` as MessageKey);

/**
 * The hunt's entrance, as the Kotlin app's world atlas: the child's world (one for each pair of grades, from their
 * grade), the difficulty, and under it everything there is to play at that difficulty, on one page (Selim, 7 December
 * 2026: "temelin içinde olsun, ayrı bir yere gitmem gerekmesin"): the world's four chapters, a round each, with what
 * each asks and its stars; the endless round once the four are finished; then the classic regions, Kumsal Koyu and
 * Antik Tapınak in a sheet, Gizemli Orman in its own game. The grade comes from the profile, as in the other games.
 */
export default function HuntLobbyPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const locked = useTierLock("hunt");
  const grade = useGrade();
  const choice = huntStore.useChoice();
  const records = huntStore.useRecords();
  const unfinished = huntStore.useRun();
  const beachRecords = beachStore.useRecords();
  const templeRecords = templeStore.useRecords();
  const forestRecords = forestStore.useRecords();
  const beachWhere = useClassicResume("beach");
  const templeWhere = useClassicResume("temple");
  const [gradeOpen, setGradeOpen] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [classic, setClassic] = useState<ClassicRegion | null>(null);
  const world = worldOf(grade ?? 1);
  const tier = choice.difficulty;
  // A chapter not reached yet (`BOARD.reached`) can't be the one started: the last one open instead.
  const chapter: Chapter =
    hydrated && !BOARD.reached(records, chapterPlace(choice.chapter ?? 0)) ? placeChapter(BOARD.lastReached(records)) : (choice.chapter ?? 0);
  const endless = hydrated && choice.endless === true && BOARD.endlessOpen(records, tier);
  const pickTier = (difficulty: Difficulty) => huntStore.saveChoice({ ...choice, difficulty });

  const start = () => {
    const g = readGrade();
    if (g === null) {
      setGradeOpen(true);
      return;
    }
    huntStore.saveRun(endless ? beginEndless(Date.now(), g, tier) : begin(Date.now(), g, tier, chapter));
    router.push("/games/hunt/play");
  };

  const allDone = hydrated && BOARD.stars(records) === BOARD.total;
  const nextTier = hydrated ? BOARD.nextTier(records, tier) : undefined;
  const unfinishedRound = (run: NonNullable<typeof unfinished>) => ({
    chapter: chapterName(run.chapter ?? 0),
    level: tierName(run.difficulty),
    stage: run.index,
    total: TASKS_PER_CHAPTER,
  });

  return (
    <main className="hunt world flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <TopBar
          title={t("hunt.name")}
          back="/"
          right={<GradeChip grade={hydrated ? grade : null} onClick={() => setGradeOpen(true)} />}
        />

        <div className="h-36 w-full overflow-hidden rounded-[23px]">
          <HuntTile wide className="block size-full" />
        </div>

        {/* The child's world: the screen says what the hunt is; the chapters below say what each asks. */}
        <section className="mt-3 rounded-[22px] border border-line bg-card p-4">
          {hydrated && grade !== null ? (
            <>
              <p className="text-sm font-black" style={{ color: WORLD_ACCENT[world] }}>
                {t("hunt.gradeWorld", { grade })}
              </p>
              <h2 className="text-xl leading-tight font-black">{t(`hunt.world.${world}` as MessageKey)}</h2>
              <p className="text-sm text-ink-soft">{t(`hunt.world.${world}.focus` as MessageKey)}</p>
            </>
          ) : (
            <p className="text-ink-soft">{t("hunt.tagline")}</p>
          )}
        </section>

        <div className="mt-4">
          <Segmented
            label={t("tier.label")}
            icon={rankIcon}
            options={DIFFICULTIES}
            locked={locked}
            value={tier}
            onChange={pickTier}
            name={(d) => t(`tier.${d}` as MessageKey)}
          />
        </div>
        <LobbyNote allDone={allDone} nextTier={nextTier === undefined ? null : { done: tierName(tier), next: tierName(nextTier) }} />

        {/* One page per difficulty: its four chapters and its endless round. */}
        <TierPager tiers={DIFFICULTIES} tier={tier} onChange={pickTier} locked={locked} className="mt-4">
          {(page) => (
            <ul role="radiogroup" aria-label={tierName(page)} className="flex flex-col gap-2">
              {CHAPTER_LIST.map((c) => (
                <li key={c}>
                  <RoundRow
                    art={<ChapterNumber n={c + 1} colour={WORLD_ACCENT[world]} />}
                    name={chapterName(c)}
                    detail={
                      hydrated && grade !== null
                        ? t(`hunt.mission.${missionGroup(grade)}.${c}` as MessageKey)
                        : t("board.tasks", { n: TASKS_PER_CHAPTER })
                    }
                    stars={hydrated ? BOARD.best(records, chapterPlace(c), page) : 0}
                    lockedText={hydrated && !BOARD.reached(records, chapterPlace(c)) ? t("board.lockedPlace", { place: chapterName((c - 1) as Chapter) }) : undefined}
                    chosen={!endless && page === tier && chapter === c}
                    onPick={() => huntStore.saveChoice({ difficulty: page, chapter: c })}
                  />
                </li>
              ))}
              <li>
                <EndlessRow
                  open={hydrated && BOARD.endlessOpen(records, page)}
                  finished={hydrated ? BOARD.finished(records, page) : 0}
                  of={BOARD.places.length}
                  record={hydrated ? BOARD.farthest(records, page) : 0}
                  chosen={endless && page === tier}
                  onPick={() => huntStore.saveChoice({ difficulty: page, chapter, endless: true })}
                  hydrated={hydrated}
                />
              </li>
            </ul>
          )}
        </TierPager>

        {/* The classic regions at the chosen difficulty, outside the pager: Premium doesn't lock them (Kotlin didn't). */}
        <h3 className="mt-5 mb-2 text-sm font-bold text-ink-soft">{t("classic.name")}</h3>
        <ul className="flex flex-col gap-2">
          <li>
            <ClassicRow
              picture={classicPicture("beach")}
              name={t("classic.beach")}
              detail={classicTopic("beach", hydrated ? grade : null)}
              // Kumsal Koyu's five stages at this difficulty: their stars together.
              note={beachWhere ?? <RegionStars n={hydrated ? BEACH_BOARD.tierStars(beachRecords, tier) : null} of={BEACH_BOARD.perTier} />}
              onClick={() => setClassic("beach")}
            />
          </li>
          <li>
            <ClassicRow
              picture={<ForestTile className="block size-full" />}
              name={t("classic.forest")}
              detail={classicTopic("forest", hydrated ? grade : null)}
              // Orman Keşfi's four stages at this difficulty: their stars together.
              note={
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <StarIcon size={14} filled={hydrated && FOREST_BOARD.tierStars(forestRecords, tier) > 0} />
                  {hydrated ? `${FOREST_BOARD.tierStars(forestRecords, tier)}/${FOREST_BOARD.perTier}` : ""}
                </span>
              }
              onClick={() => {
                // Orman Keşfi is its own game: it opens on this difficulty.
                forestStore.saveChoice({ difficulty: tier });
                router.push("/games/forest");
              }}
            />
          </li>
          <li>
            <ClassicRow
              picture={classicPicture("temple")}
              name={t("classic.temple")}
              detail={classicTopic("temple", hydrated ? grade : null)}
              // Antik Tapınak's four rooms at this difficulty: their stars together.
              note={templeWhere ?? <RegionStars n={hydrated ? TEMPLE_BOARD.tierStars(templeRecords, tier) : null} of={TEMPLE_BOARD.perTier} />}
              onClick={() => setClassic("temple")}
            />
          </li>
        </ul>

        <StartDock
          locked={locked(tier)}
          resume={
            hydrated && unfinished
              ? unfinished.endless
                ? endlessResume(unfinished.difficulty, unfinished.index)
                : t("hunt.unfinished", unfinishedRound(unfinished))
              : null
          }
          startLabel={t("hunt.start")}
          onStart={start}
          onContinue={() => router.push("/games/hunt/play")}
          onNew={() => setConfirmReplace(true)}
        />
      </div>

      <ClassicSheet
        region={classic}
        tier={tier}
        onClose={() => setClassic(null)}
        onNeedGrade={() => {
          setClassic(null);
          setGradeOpen(true);
        }}
      />
      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} grade={grade} />
      <Dialog
        open={confirmReplace}
        onClose={() => setConfirmReplace(false)}
        title={t("play.replace.title")}
        actions={
          <>
            <Button
              onClick={() => {
                setConfirmReplace(false);
                start();
              }}
            >
              {t("play.replace.confirm")}
            </Button>
            <Button kind="quiet" onClick={() => setConfirmReplace(false)}>
              {t("common.cancel")}
            </Button>
          </>
        }
      >
        {unfinished &&
          (unfinished.endless
            ? t("endless.replace", { n: unfinished.index })
            : t("hunt.replace", unfinishedRound(unfinished)))}
      </Dialog>
    </main>
  );
}

/** A chapter's picture: its number, in the world's colour. */
function ChapterNumber({ n, colour }: { n: number; colour: string }) {
  return (
    <span className="flex size-full items-center justify-center text-2xl font-black" style={{ background: HUNT.ocean, color: colour }}>
      {n}
    </span>
  );
}

/** A classic region's stars at a difficulty, all its stages' together, as Gizemli Orman's row shows them. */
function RegionStars({ n, of }: { n: number | null; of: number }) {
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <StarIcon size={14} filled={n !== null && n > 0} />
      {n === null ? "" : `${n}/${of}`}
    </span>
  );
}

/** A classic region: opens its sheet (or, for Gizemli Orman, its game). */
function ClassicRow({ picture, name, detail, note, onClick }: { picture: React.ReactNode; name: string; detail: string; note: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press flex w-full items-center gap-3 rounded-[14px] border border-line bg-card p-3 text-left">
      <span className="block size-14 shrink-0 overflow-hidden rounded-[11px]">{picture}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-black">{name}</span>
        <span className="block text-sm text-ink-soft">{detail}</span>
        <span className="block text-sm font-bold text-ink-soft">{note}</span>
      </span>
      <ChevronRightIcon size={22} />
    </button>
  );
}

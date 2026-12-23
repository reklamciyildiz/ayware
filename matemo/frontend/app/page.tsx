"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GAMES, gameName, GameTile, levelsHere, useGameStars } from "@/components/games";
import { GradeSheet } from "@/components/GradeSheet";
import { useLegacyPending } from "@/components/LegacyImport";
import { Avatar } from "@/components/Avatar";
import { ChevronRightIcon, CheckIcon, SchoolIcon, StarIcon } from "@/components/icons";
import { TabBar } from "@/components/TabBar";
import { t } from "@/lib/i18n";
import { styleOf, type AvatarStyle } from "@/lib/avatar-style";
import { balance } from "@/lib/avatars";
import { totalStars, useAvatar, useGrade, useName, useStarBook, useStyleBook, useWallet } from "@/lib/profile";
import { quickOrder } from "@/lib/quick";
import { useHydrated } from "@/lib/storage";
import { DailyCard } from "@/components/daily/DailyPath";
import { NextLessonCard } from "@/components/learn/NextLessonCard";
import { AssignmentsCard } from "@/components/learn/Assignments";
import { useDailyPath } from "@/lib/daily";

/**
 * Home, laid out as the Kotlin app's (HomeScreenNew): the profile bar on top (avatar ring, name, grade, star capsule),
 * the day's path as the big card (`/daily`; the explorer of the store images in front of it), the next lesson (Öğren),
 * then the quick-access games as a sideways strip in the order that suits the grade (lib/quick.ts), so that home does
 * not look like the games tab's grid (Selim, 8 December 2026). Left out until they exist here: recommendations and
 * progress boxes.
 */
export default function HomePage() {
  const hydrated = useHydrated();
  const grade = useGrade();
  // After the update from the Kotlin app its grade comes over first (components/LegacyImport.tsx).
  const legacyPending = useLegacyPending();
  const name = useName();
  // The capsule shows the stars there are to spend, as the Kotlin app's (avatars are bought with them).
  const stars = balance(useWallet(), totalStars(useStarBook()));
  const avatar = useAvatar();
  const style = styleOf(useStyleBook(), avatar);
  const earned = useGameStars();
  const daily = useDailyPath();
  const [gradeOpen, setGradeOpen] = useState(false);

  // First visit: the grade first, every game's questions depend on it.
  useEffect(() => {
    if (hydrated && grade === null && !legacyPending) setGradeOpen(true);
  }, [hydrated, grade, legacyPending]);

  return (
    <main className="world flex h-dvh flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="bg-linear-to-b from-[#021b3a]/55 to-transparent">
          <ProfileBar avatar={hydrated ? avatar : null} style={style} name={hydrated ? name : ""} grade={hydrated ? grade : null} stars={hydrated ? stars : null} />
        </div>
        <div className="mx-auto max-w-md">
          {hydrated && (
            <section className="flex flex-col gap-3 px-4 pt-3">
              <DailyCard path={daily} />
              <AssignmentsCard />
              {grade !== null && <NextLessonCard grade={grade} />}
            </section>
          )}

          <section className="px-4 pt-5 pb-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-black">{t("home.quick")}</h2>
              <Link href="/games" className="press -mr-1 inline-flex min-h-11 items-center gap-0.5 px-1 text-sm font-bold text-[#67e8f9]">
                {t("home.all")}
                <ChevronRightIcon size={18} />
              </Link>
            </div>
            <ul className="strip flex gap-3 pb-3">
              {quickOrder(GAMES, hydrated ? grade : null).map((game) => {
                const all = levelsHere(game) * 3;
                const got = hydrated ? earned[game.id] : 0;
                return (
                  <li key={game.id} className="w-41 shrink-0">
                    <Link href={game.href} className="press block">
                      <GameTile id={game.id} className="aspect-4/3 w-full rounded-2xl shadow-[0_6px_16px_rgb(2_16_40/0.35)]" />
                      <span className="mt-2 block truncate px-0.5 leading-tight font-black">{gameName(game.id)}</span>
                      <span className="mt-1 inline-flex items-center gap-1 px-0.5 text-sm font-bold text-white/75">
                        {hydrated && got === all ? <CheckIcon size={14} className="text-gold" /> : <StarIcon size={14} filled={got > 0} />}
                        {hydrated ? `${got}/${all}` : ""}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
      <TabBar current="/" />
      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} grade={grade} />
    </main>
  );
}

/** The Kotlin app's ProfileHeader: a gold-ringed avatar with the grade badge, the name and grade, the star capsule. */
function ProfileBar({
  avatar,
  style,
  name,
  grade,
  stars,
}: {
  avatar: number | null;
  style: AvatarStyle;
  name: string;
  grade: number | null;
  stars: number | null;
}) {
  return (
    <header className="pt-safe-4 mx-auto max-w-md px-3.5 pb-3">
      <div className="flex items-center justify-between gap-2">
        <Link href="/profile" className="press flex min-w-0 items-center gap-2 rounded-[30px] p-0.5">
          <Avatar id={avatar} style={style} size={54} ring={2.5} grade={grade} />
          <span className="min-w-0">
            <span className="block truncate text-[17px] font-extrabold">{name || t("profile.defaultName")}</span>
            <span className="mt-0.5 inline-flex items-center gap-1 rounded-full border border-[#38bdf8]/50 bg-[#0a2540]/80 px-2 py-0.5 text-[11px] font-bold text-[#e0f2fe]">
              <SchoolIcon size={13} className="text-[#7dd3fc]" />
              {grade !== null ? t("grade.label", { grade }) : t("grade.pick")}
            </span>
          </span>
        </Link>
        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-[#38bdf8]/60 bg-[#0e2a4a]/85 py-1 pr-3 pl-2 text-sm font-extrabold"
          aria-label={stars !== null ? t("home.stars", { n: stars }) : undefined}
        >
          <StarIcon size={18} />
          {stars ?? ""}
        </span>
      </div>
    </header>
  );
}

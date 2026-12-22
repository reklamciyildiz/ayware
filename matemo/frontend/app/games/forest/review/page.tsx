"use client";

import { ReviewView } from "@/components/hunt/ClassicParts";
import { forestStore } from "@/lib/forest/store";
import { t } from "@/lib/i18n";
import { useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/** Orman Keşfi's short review: counting on in fours, at the level of the last run. */
export default function ForestReviewPage() {
  const hydrated = useHydrated();
  const result = forestStore.useLastResult();
  // The review is the grade's: the profile's now, else the last run's.
  const grade = useGrade();
  const choice = forestStore.useChoice();
  return (
    <main className="woods world flex min-h-dvh flex-col">
      {hydrated && <ReviewView grade={grade ?? result?.grade ?? null} kind="forest" difficulty={result?.difficulty ?? choice.difficulty} back="/games/forest" region={t("forest.name")} />}
    </main>
  );
}

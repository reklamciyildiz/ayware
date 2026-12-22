"use client";

import { ReviewView } from "@/components/hunt/ClassicParts";
import { beachStore, templeStore } from "@/lib/hunt/classic-store";
import { t } from "@/lib/i18n";
import { useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/** Antik Tapınak's short review: multiplying and dividing, at the level of the last run. */
export default function TempleReviewPage() {
  const hydrated = useHydrated();
  const result = templeStore.useLastResult();
  // The review is the grade's: the profile's now, else the last run's.
  const grade = useGrade();
  const choice = beachStore.useChoice();
  return (
    <main className="hunt world flex min-h-dvh flex-col">
      {hydrated && <ReviewView grade={grade ?? result?.grade ?? null} kind="temple" difficulty={result?.difficulty ?? choice.difficulty} back="/games/hunt" region={t("classic.temple")} />}
    </main>
  );
}

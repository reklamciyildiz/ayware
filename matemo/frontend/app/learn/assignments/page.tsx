"use client";

import { TopBar } from "@/components/game/GameParts";
import { AssignmentList } from "@/components/learn/Assignments";
import { t } from "@/lib/i18n";
import { useHydrated } from "@/lib/storage";

/** A school pupil's assignments (home's "Ödevlerim" card leads here; components/learn/Assignments.tsx). */
export default function AssignmentsPage() {
  const hydrated = useHydrated();
  return (
    <main className="world min-h-dvh">
      <div className="mx-auto max-w-md px-4 pb-10">
        <TopBar title={t("assignments.title")} back="/" />
        {hydrated && <AssignmentList />}
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { TopBar } from "@/components/game/GameParts";
import { AssignmentsPart } from "@/components/parent/ChildAssignments";
import { ChildSkeleton, ProgressPart, TimePart } from "@/components/parent/ChildProgress";
import { SchoolPart } from "@/components/parent/ChildSchool";
import { Initial, LoadProblem, momentText } from "@/components/parent/ParentParts";
import { startAccount, useAccount } from "@/lib/account";
import { accountOffered } from "@/lib/ayware";
import { t } from "@/lib/i18n";
import { useChild } from "@/lib/parent-store";
import { useHydrated } from "@/lib/storage";

/**
 * A child's own page for the parent (`/profile/account/child?id=`, from Çocuklarım on the account page): how it is
 * going (stars, finished lessons and their accuracy, what it got stuck on, the days it played) and its time in the
 * app (today, the last 7 days, all of it; lib/app-time.ts). All of it is what the child's devices last saved to the
 * account (Ayware's summary, lib/parent.ts). Below: the assignments the parent gave (and the school's) and the school
 * the child is linked to. A query, not a path segment: the phone's build is static.
 */
export default function ChildPage() {
  return (
    <Suspense fallback={<main className="world min-h-dvh" />}>
      <ChildScreen />
    </Suspense>
  );
}

function ChildScreen() {
  const hydrated = useHydrated();
  const id = useSearchParams().get("id");
  const account = useAccount();
  const parent = account.user && !account.user.pupil ? account.user : null;
  const { status, child, progress, retry } = useChild(parent?.uid ?? null, id);
  const [schoolRound, setSchoolRound] = useState(0);

  useEffect(() => {
    startAccount();
  }, []);

  const offered = hydrated && accountOffered();
  const signedOut = offered && account.ready && !parent;
  const failed = status === "offline" || status === "error";
  const missing = !id || status === "missing";
  const shown = child && progress ? { child, progress } : null;

  return (
    <main className="world min-h-dvh">
      <div className="mx-auto max-w-md px-4 pb-10">
        <TopBar title={shown?.child.name ?? (signedOut || (parent && missing) ? t("parent.children") : "")} back="/profile/account" />

        {hydrated && !offered && <p className="text-center font-bold text-ink-soft">{t("account.unavailable")}</p>}

        {signedOut && (
          <Notice text={t("parent.signedOut")}>
            <Link href="/profile/account" className="press mt-3 inline-flex min-h-11 items-center rounded-2xl bg-tone px-5 font-bold">
              {t("parent.toAccount")}
            </Link>
          </Notice>
        )}

        {parent && missing && <Notice text={t("parent.missing")} />}

        {offered && !signedOut && !missing && !shown && !failed && <ChildSkeleton />}
        {parent && !missing && !shown && failed && <LoadProblem status={status} onRetry={retry} />}

        {parent && !missing && shown && (
          <>
            <header className="flex items-center gap-3">
              <Initial name={shown.child.name} size={52} />
              <div className="min-w-0">
                <p className="truncate text-lg font-black">
                  {shown.child.grade ? t("grade.label", { grade: shown.child.grade }) : t("parent.noGrade")}
                </p>
                {shown.progress.savedAt !== null && (
                  <p className="truncate text-sm text-ink-soft">{t("parent.savedAt", { when: momentText(shown.progress.savedAt) })}</p>
                )}
              </div>
            </header>
            {failed && <LoadProblem status={status} onRetry={retry} quiet />}

            {shown.progress.summary ? (
              <>
                <ProgressPart summary={shown.progress.summary} />
                <TimePart summary={shown.progress.summary} />
              </>
            ) : (
              <div className="mt-6 flex flex-col items-center rounded-2xl border border-line bg-card px-4 py-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/home/explorer-classic.webp" alt="" className="h-20 w-auto opacity-60" />
                <p className="mt-2 font-bold text-ink-soft">{t("parent.noProgress")}</p>
              </div>
            )}

            {/* Unlinking takes the school's assignments away: the list is drawn again from what is left. */}
            <AssignmentsPart key={schoolRound} uid={parent.uid} childId={shown.child.id} grade={shown.child.grade} />
            <SchoolPart uid={parent.uid} childId={shown.child.id} onUnlinked={() => setSchoolRound((n) => n + 1)} />
          </>
        )}
      </div>
    </main>
  );
}

function Notice({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-card px-4 py-5 text-center">
      <p className="font-extrabold">{text}</p>
      {children}
    </div>
  );
}

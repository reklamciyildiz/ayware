"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { TopBar } from "@/components/game/GameParts";
import { LoadProblem } from "@/components/parent/ParentParts";
import { startAccount, useAccount } from "@/lib/account";
import { accountOffered, type AywareChild } from "@/lib/ayware";
import { t } from "@/lib/i18n";
import type { ChildProgress } from "@/lib/parent";
import { useChild } from "@/lib/parent-store";
import { useHydrated } from "@/lib/storage";

/**
 * The frame of a page the parent opens from a child's page (giving an assignment, linking the school): `?id=` is the
 * child, the title and the way back are the page's; signed out, a child not found, loading and a failed load are
 * handled here once, so the page draws only its own part.
 */
/** What the page is drawn with: the child, and its last save's progress (null when it couldn't be read or there is none). */
type Ready = { uid: string; child: AywareChild; progress: ChildProgress | null };

export function ChildFrame({ title, children }: { title: string; children: (ready: Ready) => React.ReactNode }) {
  return (
    <Suspense fallback={<main className="world min-h-dvh" />}>
      <Frame title={title}>{children}</Frame>
    </Suspense>
  );
}

export const childPage = (id: string) => `/profile/account/child?id=${encodeURIComponent(id)}`;

function Frame({ title, children }: { title: string; children: (ready: Ready) => React.ReactNode }) {
  const hydrated = useHydrated();
  const id = useSearchParams().get("id");
  const account = useAccount();
  const parent = account.user && !account.user.pupil ? account.user : null;
  const { status, child, progress, retry } = useChild(parent?.uid ?? null, id);

  useEffect(() => {
    startAccount();
  }, []);

  const offered = hydrated && accountOffered();
  const signedOut = offered && account.ready && !parent;
  const missing = !id || status === "missing";
  const failed = status === "offline" || status === "error";

  return (
    <main className="world min-h-dvh">
      <div className="mx-auto max-w-md px-4 pb-10">
        <TopBar title={title} back={id ? childPage(id) : "/profile/account"} />

        {hydrated && !offered && <p className="text-center font-bold text-ink-soft">{t("account.unavailable")}</p>}

        {signedOut && (
          <div className="rounded-2xl border border-line bg-card px-4 py-5 text-center">
            <p className="font-extrabold">{t("parent.signedOut")}</p>
            <Link href="/profile/account" className="press mt-3 inline-flex min-h-11 items-center rounded-2xl bg-tone px-5 font-bold">
              {t("parent.toAccount")}
            </Link>
          </div>
        )}

        {parent && missing && (
          <div className="rounded-2xl border border-line bg-card px-4 py-5 text-center">
            <p className="font-extrabold">{t("parent.missing")}</p>
          </div>
        )}

        {offered && !signedOut && !missing && !child && !failed && (
          <div aria-hidden>
            <span className="block h-5 w-40 rounded-md bg-tone" />
            <span className="mt-4 block h-48 rounded-2xl border border-line bg-card" />
          </div>
        )}
        {parent && !missing && !child && failed && <LoadProblem status={status} onRetry={retry} />}

        {parent && !missing && child && children({ uid: parent.uid, child, progress })}
      </div>
    </main>
  );
}

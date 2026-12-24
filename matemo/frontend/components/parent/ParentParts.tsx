"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button } from "@/components/Button";
import { ChevronRightIcon } from "@/components/icons";
import { localDay } from "@/lib/assignments";
import { t } from "@/lib/i18n";
import { playedThisWeek, splitDuration } from "@/lib/parent";
import { useChildren, type LoadStatus } from "@/lib/parent-store";

/**
 * The parent's parts: "Çocuklarım" on the account page (each child a row, its own page a tap away) and what the
 * parent's pages share (a failed load, a duration, a day).
 */

/** "2 sa 5 dk", "12 dk": as Profil writes its game time. */
export function durationText(seconds: number): string {
  const { h, m } = splitDuration(seconds);
  return h > 0 ? t("profile.hours", { h, m }) : t("profile.minutes", { m });
}

/** "24 Aralık", with the year only when it isn't this one. */
export function dayText(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "long", ...(sameYear ? {} : { year: "numeric" }) });
}

/** "24 Aralık 14:20". */
export function momentText(ms: number): string {
  const date = new Date(ms);
  return `${dayText(localDay(date))} ${date.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`;
}

/** Couldn't load: no connection or the server's answer; with something shown already it is one quiet line. */
export function LoadProblem({ status, onRetry, quiet = false }: { status: LoadStatus; onRetry: () => void; quiet?: boolean }) {
  const text = status === "offline" ? t("parent.offline") : t("parent.error");
  if (quiet) {
    return (
      <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm font-bold text-ink-soft">
        <span>
          {text} {t("parent.stale")}
        </span>
        <button type="button" onClick={onRetry} className="press underline underline-offset-2">
          {t("parent.retry")}
        </button>
      </p>
    );
  }
  return (
    <div className="rounded-2xl border border-line bg-card px-4 py-5 text-center">
      <p className="font-extrabold">{text}</p>
      <Button kind="quiet" size="md" className="mt-3" onClick={onRetry}>
        {t("parent.retry")}
      </Button>
    </div>
  );
}

/** The first letter of a name in a round tile: the account doesn't carry the child's avatar. */
export function Initial({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-tone font-black text-ink"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden
    >
      {name.trim().charAt(0).toLocaleUpperCase("tr") || "?"}
    </span>
  );
}

/**
 * Çocuklarım: the account's children, each with its grade and whether it played this week. Read again when the
 * device's own tie to the account settles (`refreshKey`): its first sign-in may have just opened a child.
 */
export function ChildrenList({ uid, refreshKey }: { uid: string; refreshKey: string }) {
  const { status, rows, retry } = useChildren(uid);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    retry();
  }, [refreshKey, retry]);

  const today = localDay();
  const failed = status === "offline" || status === "error" || status === "missing";

  return (
    <section className="mt-6">
      <h2 className="mb-2 text-lg font-black">{t("parent.children")}</h2>

      {rows === null && status === "loading" && (
        <div className="overflow-hidden rounded-2xl border border-line bg-card" aria-hidden>
          {[0, 1].map((i) => (
            <div key={i} className={`flex items-center gap-3 px-3.5 py-3 ${i ? "border-t border-line" : ""}`}>
              <span className="size-10 shrink-0 rounded-full bg-tone" />
              <span className="flex-1">
                <span className="block h-4 w-28 rounded-md bg-tone" />
                <span className="mt-2 block h-3 w-40 rounded-md bg-tone opacity-70" />
              </span>
            </div>
          ))}
        </div>
      )}

      {rows === null && failed && <LoadProblem status={status} onRetry={retry} />}

      {rows !== null && rows.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-line bg-card px-4 py-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home/explorer-classic.webp" alt="" className="h-20 w-auto opacity-60" />
          <p className="mt-2 font-bold text-ink-soft">{t("parent.empty")}</p>
        </div>
      )}

      {rows !== null && rows.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-line bg-card">
          {rows.map(({ child, progress }, i) => {
            const played = progress ? playedThisWeek(progress, today) : null;
            return (
              <Link
                key={child.id}
                href={`/profile/account/child?id=${encodeURIComponent(child.id)}`}
                className={`press flex min-h-16 items-center gap-3 px-3.5 py-3 ${i ? "border-t border-line" : ""}`}
              >
                <Initial name={child.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{child.name}</span>
                  <span className="flex items-center gap-1.5 text-sm text-ink-soft">
                    <span className="truncate">{child.grade ? t("grade.label", { grade: child.grade }) : t("parent.noGrade")}</span>
                    {progress && <span aria-hidden>·</span>}
                    {played === true && (
                      <span className="flex shrink-0 items-center gap-1.5 font-bold text-ink">
                        <span className="size-2 rounded-full bg-[#34d399]" aria-hidden />
                        {t("parent.playedWeek")}
                      </span>
                    )}
                    {played === false && <span className="shrink-0">{t("parent.notPlayedWeek")}</span>}
                    {played === null && progress && <span className="shrink-0">{t("parent.noSave")}</span>}
                  </span>
                </span>
                <ChevronRightIcon size={22} className="shrink-0 text-ink-soft" />
              </Link>
            );
          })}
        </div>
      )}

      {rows !== null && failed && <LoadProblem status={status} onRetry={retry} quiet />}
    </section>
  );
}

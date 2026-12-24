"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/Button";
import { SchoolIcon, StarIcon } from "@/components/icons";
import { Tile } from "@/components/parent/ChildProgress";
import { dayText, LoadProblem, momentText } from "@/components/parent/ParentParts";
import { Dialog } from "@/components/Sheet";
import { localDay } from "@/lib/assignments";
import { t } from "@/lib/i18n";
import { unlinkSchool, useChildSchool } from "@/lib/parent-store";

/**
 * The child's school on its page (`school-link.ts` in Ayware): one line and "Bağla" when it isn't linked (the card's
 * form is its own page, `/profile/account/child/school`); linked, the school's and the class's names and the school
 * account's own progress, never added to the child's. The school's assignments are in the assignments part.
 */
export function SchoolPart({ uid, childId, onUnlinked }: { uid: string; childId: string; onUnlinked: () => void }) {
  const { status, school: part, retry, put } = useChildSchool(uid, childId);
  const [unlinking, setUnlinking] = useState(false);
  const failed = status === "offline" || status === "error" || status === "missing";
  const school = part?.school ?? null;
  const summary = school?.progress.summary ?? null;

  return (
    <section>
      <h2 className="mt-7 mb-2 text-lg font-black">{t("parent.school")}</h2>

      {part === null && status === "loading" && <span className="block h-16 rounded-2xl border border-line bg-card" aria-hidden />}
      {part === null && failed && <LoadProblem status={status} onRetry={retry} />}

      {part && !school && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card py-2 pr-2 pl-3.5">
          <p className="min-w-0 font-bold text-ink-soft">{t("parent.schoolNone")}</p>
          <Link
            href={`/profile/account/child/school?id=${encodeURIComponent(childId)}`}
            className="press inline-flex min-h-11 shrink-0 items-center rounded-2xl bg-tone px-4 font-bold"
          >
            {t("parent.schoolLink")}
          </Link>
        </div>
      )}

      {school && (
        <>
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-card px-3.5 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tone text-[#7dd3fc]" aria-hidden>
              <SchoolIcon size={22} />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-extrabold">{school.name}</span>
              <span className="block truncate text-sm text-ink-soft">
                {[school.className ?? t("parent.schoolNoClass"), school.pupilName].filter(Boolean).join(" · ")}
              </span>
            </span>
          </div>

          {summary ? (
            <>
              <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                <Tile value={String(summary.stars)} label={t("parent.stars")} icon={<StarIcon size={20} />} />
                <Tile value={String(summary.lessonsDone)} label={t("parent.lessonsDone")} />
                <Tile value={summary.accuracy === null ? t("parent.none") : t("parent.percent", { n: summary.accuracy })} label={t("parent.accuracy")} />
              </div>
              {school.progress.savedAt !== null && (
                <p className="mt-2 text-sm text-ink-soft">{t("parent.schoolSavedAt", { when: momentText(school.progress.savedAt) })}</p>
              )}
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">{t("parent.schoolNoProgress")}</p>
          )}

          <p className="mt-2 text-sm text-ink-soft">
            {school.linkedAt !== null && <>{t("parent.schoolLinkedAt", { date: dayText(localDay(new Date(school.linkedAt))) })} · </>}
            <button type="button" onClick={() => setUnlinking(true)} className="press min-h-11 font-bold underline underline-offset-2">
              {t("parent.schoolUnlink")}
            </button>
          </p>
        </>
      )}

      {part && failed && <LoadProblem status={status} onRetry={retry} quiet />}

      {unlinking && school && (
        <UnlinkDialog
          childId={childId}
          name={school.name}
          onClose={() => setUnlinking(false)}
          onDone={() => {
            setUnlinking(false);
            put({ school: null });
            onUnlinked();
          }}
        />
      )}
    </section>
  );
}

function UnlinkDialog({ childId, name, onClose, onDone }: { childId: string; name: string; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await unlinkSchool(childId);
      onDone();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("parent.schoolUnlinkTitle")}
      actions={
        <>
          <Button disabled={busy} onClick={() => void confirm()}>
            {t("parent.schoolUnlinkConfirm")}
          </Button>
          <Button kind="quiet" onClick={onClose}>
            {t("gate.cancel")}
          </Button>
        </>
      }
    >
      <p>{t("parent.schoolUnlinkBody", { name })}</p>
      {failed && <p className="mt-2 text-sm font-bold text-[#fca5a5]">{t("parent.removeFailed")}</p>}
    </Dialog>
  );
}

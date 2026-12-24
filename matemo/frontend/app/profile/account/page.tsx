"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { ChevronRightIcon, SchoolIcon } from "@/components/icons";
import { SpeysSignInButton } from "@/components/SpeysSignInButton";
import { TopBar } from "@/components/game/GameParts";
import { ChildrenList } from "@/components/parent/ParentParts";
import { Dialog } from "@/components/Sheet";
import {
  deleteAccount,
  isAndroidApp,
  loadMe,
  signIn,
  signOutAccount,
  startAccount,
  useAccount,
  type Provider,
} from "@/lib/account";
import { accountOffered, type AywareMe } from "@/lib/ayware";
import { NAME_MAX } from "@/lib/profile";
import { chooseChild, forgetLink, giveChildName, saveBeforeSignOut, useSync, type SyncView } from "@/lib/sync";
import { t, type MessageKey } from "@/lib/i18n";
import { useHydrated } from "@/lib/storage";

/**
 * The account (`lib/account.ts`), the plan in `docs/selim/ayware-hesap-plani.md`. No birth-year door in
 * front of it (Selim, 9 December 2026: "şunu kaldır"); Premium keeps its own. Optional: playing without an account goes
 * on as before. Two ways in: "Veliyim" (the grown-up's sign-in below, unchanged) and "Öğrenciyim", a card to the
 * pupil's own page (`/profile/account/school`: the school's code, username and password from its card).
 *
 * Signed out: "Speys ile giriş" on top (`SpeysSignInButton`, 10 December 2026: Speys vouches for who it is, the account is
 * Ayware's), then Google and Apple (no Apple on Android: there is no native Apple sign-in there). Signed in: who it is,
 * the parent's children ("Çocuklarım", each opening its own page `/profile/account/child?id=`), sign out; deleting it is the small grey
 * line at the bottom, confirmed by typing a word (rules.speys.site/ui → Hesabı silmek göze batmaz).
 */
export default function AccountPage() {
  const hydrated = useHydrated();
  const account = useAccount();
  const sync = useSync();
  const [busy, setBusy] = useState<Provider | null>(null);
  const [note, setNote] = useState<MessageKey | null>(null);
  const [me, setMe] = useState<AywareMe | null>(null);
  const [meFailed, setMeFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    startAccount();
  }, []);

  // The account at Ayware: its first call opens it.
  const uid = account.user?.uid ?? null;
  useEffect(() => {
    if (!uid) {
      setMe(null);
      setMeFailed(false);
      return;
    }
    let alive = true;
    loadMe()
      .then((loaded) => alive && (setMe(loaded), setMeFailed(false)))
      .catch(() => alive && setMeFailed(true));
    return () => {
      alive = false;
    };
  }, [uid]);

  const start = async (provider: Provider) => {
    setBusy(provider);
    setNote(null);
    const result = await signIn(provider);
    setBusy(null);
    if (result === "browser") setNote("account.inBrowser");
    else if (result === "failed") setNote("account.failed");
  };

  const offered = hydrated && accountOffered();
  const shownNote: MessageKey | null = account.failed ? "account.failed" : note;

  return (
    <main className="world min-h-dvh">
      <div className="mx-auto max-w-md px-4 pb-10">
        <TopBar title={t("account.title")} back="/profile" />

        {!offered && <p className="text-center font-bold text-ink-soft">{t("account.unavailable")}</p>}
        {offered && account.ready && !account.user && (
          <section className="flex flex-col gap-3">
            <div className="rounded-[20px] border border-line bg-card p-4">
              <h2 className="text-lg font-black">{t("account.parent")}</h2>
              <p className="mt-1 text-sm font-bold text-ink-soft">{t("account.lead")}</p>
              <div className="mt-4 flex flex-col gap-2.5">
              <SpeysSignInButton label={t("account.speys")} disabled={busy !== null} onClick={() => void start("speys")} />
              <Button kind="quiet" disabled={busy !== null} onClick={() => void start("google")} className="gap-3">
                <GoogleMark />
                {t("account.google")}
              </Button>
              {!isAndroidApp() && (
                <Button kind="quiet" disabled={busy !== null} onClick={() => void start("apple")} className="gap-3">
                  <AppleMark />
                  {t("account.apple")}
                </Button>
              )}
              </div>
              {shownNote && <p className={`mt-3 text-sm font-bold ${shownNote === "account.failed" ? "text-[#fca5a5]" : "text-ink-soft"}`}>{t(shownNote)}</p>}
            </div>

            <Link
              href="/profile/account/school"
              className="press flex items-center gap-3 rounded-[20px] border border-line bg-card p-2 pr-3.5"
            >
              <span className="flex h-24 w-24 shrink-0 items-end justify-center overflow-hidden rounded-2xl bg-[#0b3a6b]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/home/explorer-classic.webp" alt="" className="h-22 w-auto" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-black">{t("account.pupil")}</span>
                <span className="block text-sm font-bold text-ink-soft">{t("account.pupilHint")}</span>
              </span>
              <ChevronRightIcon size={22} className="shrink-0 text-ink-soft" />
            </Link>

            <p className="mt-3 text-sm text-ink-soft">{t("account.withoutIt")}</p>
          </section>
        )}

        {offered && account.user?.pupil && <PupilPart sync={sync} name={me?.displayName ?? null} />}

        {offered && account.user && !account.user.pupil && (
          <section>
            <div className="rounded-2xl border border-line bg-card px-3.5 py-3">
              <p className="truncate font-extrabold">{account.user.name || me?.displayName || t("account.signedIn")}</p>
              {/* After Speys, Firebase's user has no e-mail of its own: Ayware's account has it. */}
              {(account.user.email || me?.email) && (
                <p className="truncate text-sm text-ink-soft">{account.user.email || me?.email}</p>
              )}
            </div>
            {meFailed && <p className="mt-2 text-sm font-bold text-ink-soft">{t("account.serverDown")}</p>}
            <SyncPart sync={sync} />
            {/* While the device asks whose progress it holds (or the child's name), the children wait: one question at a time. */}
            {sync.phase !== "choose" && sync.phase !== "name" &&<ChildrenList uid={account.user.uid} refreshKey={`${sync.phase}:${sync.childName ?? ""}`} />}
            <Button kind="quiet" className="mt-6 w-full" onClick={() => void signOutAccount()}>
              {t("account.signOut")}
            </Button>
            <button
              type="button"
              onClick={() => setDeleting(true)}
              className="mt-10 block w-full text-center text-sm text-ink-soft underline underline-offset-2"
            >
              {t("account.delete")}
            </button>
          </section>
        )}
      </div>

      {deleting && <DeleteDialog onClose={() => setDeleting(false)} />}
    </main>
  );
}

/**
 * A school pupil: its name and signing out. No deleting (the school opened the account and manages it) and no question
 * about whose progress this is (it has one child, its own; lib/sync.ts). Signing out clears its records from the
 * device, so what was written here goes to the account first; without a connection it asks before going on.
 */
function PupilPart({ sync, name }: { sync: SyncView; name: string | null }) {
  const [busy, setBusy] = useState(false);
  const [unsaved, setUnsaved] = useState(false);

  const leave = async () => {
    setBusy(true);
    const saved = await saveBeforeSignOut();
    if (saved) await signOutAccount().catch(() => {});
    else setUnsaved(true);
    setBusy(false);
  };

  const line = sync.phase === "synced" ? t("sync.pupilSynced") : sync.phase === "offline" ? t("sync.offline") : sync.phase === "working" ? t("sync.working") : null;

  return (
    <section>
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-card px-3.5 py-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tone text-[#7dd3fc]">
          <SchoolIcon size={22} />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-extrabold">{name || sync.childName || t("account.pupilName")}</span>
          <span className="block truncate text-sm text-ink-soft">{t("account.pupilName")}</span>
        </span>
      </div>
      {line && <p className="mt-3 text-sm font-bold text-ink-soft">{line}</p>}
      <Button kind="quiet" className="mt-4 w-full" disabled={busy} onClick={() => void leave()}>
        {t("account.signOut")}
      </Button>
      <p className="mt-6 text-center text-sm text-ink-soft">{t("account.pupilManaged")}</p>

      {unsaved && (
        <Dialog
          open
          onClose={() => setUnsaved(false)}
          title={t("account.pupilLeaveTitle")}
          actions={
            <>
              <Button onClick={() => setUnsaved(false)}>{t("account.pupilLeaveWait")}</Button>
              <Button
                kind="quiet"
                onClick={() => {
                  setUnsaved(false);
                  void signOutAccount().catch(() => {});
                }}
              >
                {t("account.pupilLeaveAnyway")}
              </Button>
            </>
          }
        >
          <p>{t("account.pupilLeaveBody")}</p>
        </Dialog>
      )}
    </section>
  );
}

/** Deleting asks for the word typed out: not a tap a child makes by chance. */
function DeleteDialog({ onClose }: { onClose: () => void }) {
  const word = t("account.deleteWord");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = typed.trim().toLocaleUpperCase("tr") === word.toLocaleUpperCase("tr");

  const confirm = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await deleteAccount();
      forgetLink();
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("account.deleteTitle")}
      actions={
        <>
          <Button disabled={!ready || busy} onClick={() => void confirm()}>
            {t("account.deleteConfirm")}
          </Button>
          <Button kind="quiet" onClick={onClose}>
            {t("gate.cancel")}
          </Button>
        </>
      }
    >
      <p>{t("account.deleteBody", { word })}</p>
      <input
        autoComplete="off"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        aria-label={t("account.deleteTitle")}
        className="mt-3 h-12 w-full rounded-2xl border border-line bg-tone px-4 text-lg font-extrabold text-ink outline-none focus:border-accent"
      />
      {failed && <p className="mt-2 text-sm font-bold text-[#fca5a5]">{t("account.deleteFailed")}</p>}
    </Dialog>
  );
}

/** Where the progress stands, and the one question: whose progress this device holds (lib/sync.ts). */
function SyncPart({ sync }: { sync: SyncView }) {
  if (sync.phase === "name") return <NameAsk />;
  if (sync.phase === "choose") {
    return (
      <div className="mt-4 rounded-2xl border border-line bg-card px-3.5 py-3">
        <p className="font-extrabold">{t("sync.chooseTitle")}</p>
        <p className="mt-1 text-sm text-ink-soft">{t("sync.chooseBody")}</p>
        <div className="mt-3 flex flex-col gap-2">
          {sync.children.map((child) => (
            <Button key={child.id} kind="quiet" size="md" onClick={() => void chooseChild(child)} className="justify-between">
              <span className="truncate">{child.name}</span>
              {child.grade && <span className="shrink-0 text-sm text-ink-soft">{t("sync.childGrade", { grade: child.grade })}</span>}
            </Button>
          ))}
          <Button kind="quiet" size="md" onClick={() => void chooseChild("new")}>
            {t("sync.newChild")}
          </Button>
        </div>
      </div>
    );
  }
  const line =
    sync.phase === "synced"
      ? t("sync.synced", { name: sync.childName ?? t("sync.unnamed") })
      : sync.phase === "offline"
        ? t("sync.offline")
        : sync.phase === "working"
          ? t("sync.working")
          : null;
  return line ? <p className="mt-3 text-sm font-bold text-ink-soft">{line}</p> : null;
}

/**
 * The child's name, asked once after the parent's sign-in when this device has none (lib/profile.ts `mm.name`) and a
 * new child is to be opened on the account: it opens with this name, and the home bar shows it too.
 */
function NameAsk() {
  const [name, setNameText] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = name.trim() !== "";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    await giveChildName(name);
    setBusy(false);
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-4 rounded-2xl border border-line bg-card px-3.5 py-3">
      <label htmlFor="child-name" className="block font-extrabold">
        {t("sync.nameTitle")}
      </label>
      <p className="mt-1 text-sm text-ink-soft">{t("sync.nameBody")}</p>
      <input
        id="child-name"
        autoComplete="off"
        autoCapitalize="words"
        maxLength={NAME_MAX}
        value={name}
        onChange={(e) => setNameText(e.target.value)}
        className="mt-3 h-13 w-full rounded-2xl border border-line bg-tone px-4 text-lg font-extrabold text-ink outline-none focus:border-accent"
      />
      <Button type="submit" size="md" className="mt-3 w-full" disabled={!ready || busy}>
        {t("sync.nameSubmit")}
      </Button>
    </form>
  );
}

/** Google's mark, untouched (its brand rules). */
function GoogleMark() {
  return (
    <svg className="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg className="size-5 shrink-0" viewBox="0 0 384 512" fill="currentColor" aria-hidden>
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4.1 190.1 4.1 270.7c0 45.4 17.1 113 54 165.5 19.3 27.2 41.2 55 70.8 55s40.2-22.1 76-22.1c35.2 0 45.1 22.1 75.1 22.1s52-25.1 70.3-52.1c25.4-36.5 35.8-71.8 36-73.4-.6-.4-69.6-26.4-69.8-106.1zm-82.5-171.7c17.1-20.7 28.5-49.4 25.3-78-24.8 1.1-54.7 16.5-72.5 37.5-16.1 18.9-30.2 48.8-26.4 76.5 27.7 2.1 56.5-15.3 73.6-36z" />
    </svg>
  );
}

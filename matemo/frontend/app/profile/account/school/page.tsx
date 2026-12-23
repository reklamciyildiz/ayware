"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { TopBar } from "@/components/game/GameParts";
import { signInPupil, startAccount, useAccount } from "@/lib/account";
import { accountOffered } from "@/lib/ayware";
import { t, type MessageKey } from "@/lib/i18n";
import { goBack } from "@/lib/nav";
import type { PupilSignInProblem } from "@/lib/school";
import { useHydrated } from "@/lib/storage";

/**
 * A school pupil's sign-in ("Öğrenciyim" on the account page): the school opened the account in Ayware's panel and
 * gave the child a card with the school's code, a username and a password. Ayware answers a Firebase custom token
 * (`signInPupil`); what went wrong is told in the child's words, each case its own (lib/school.ts). Signed in, back
 * to the account page, where the progress ties itself to the pupil's own child (lib/sync.ts).
 */
export default function SchoolSignInPage() {
  const hydrated = useHydrated();
  const router = useRouter();
  const account = useAccount();
  const [code, setCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<PupilSignInProblem | null>(null);

  useEffect(() => {
    startAccount();
  }, []);

  // Signed in (here or already): the account page shows it.
  const signedIn = !!account.user;
  useEffect(() => {
    if (signedIn) goBack(router, "/profile/account");
  }, [signedIn, router]);

  const ready = code.trim() !== "" && username.trim() !== "" && password !== "";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setProblem(null);
    const result = await signInPupil(code, username, password);
    setBusy(false);
    if (result) setProblem(result);
  };

  const offered = hydrated && accountOffered();
  const field =
    "mt-1.5 h-13 w-full rounded-2xl border border-line bg-tone px-4 text-lg font-extrabold text-ink outline-none placeholder:text-ink-soft/60 focus:border-accent";

  return (
    <main className="world min-h-dvh">
      <div className="mx-auto max-w-md px-4 pb-10">
        <TopBar title={t("school.title")} back="/profile/account" />

        {hydrated && !offered && <p className="text-center font-bold text-ink-soft">{t("account.unavailable")}</p>}

        {offered && (
          <form onSubmit={(event) => void submit(event)} className="rounded-[20px] border border-line bg-card p-4">
            <p className="font-bold text-ink-soft">{t("school.lead")}</p>

            <label htmlFor="school-code" className="mt-4 block text-sm font-extrabold">
              {t("school.code")}
            </label>
            <input
              id="school-code"
              name="organization"
              autoComplete="organization"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={12}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className={`${field} tracking-[0.2em] uppercase`}
            />

            <label htmlFor="school-username" className="mt-3 block text-sm font-extrabold">
              {t("school.username")}
            </label>
            <input
              id="school-username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={40}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={field}
            />

            <label htmlFor="school-password" className="mt-3 block text-sm font-extrabold">
              {t("school.password")}
            </label>
            <input
              id="school-password"
              name="password"
              type="password"
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              maxLength={100}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />

            {problem && (
              <p role="alert" className="mt-3 font-bold text-[#fca5a5]">
                {t(`school.problem.${problem}` as MessageKey)}
              </p>
            )}

            <Button type="submit" className="mt-5 w-full" disabled={!ready || busy}>
              {busy ? t("school.busy") : t("school.submit")}
            </Button>
            <p className="mt-3 text-center text-sm text-ink-soft">{t("school.cardNote")}</p>
          </form>
        )}
      </div>
    </main>
  );
}

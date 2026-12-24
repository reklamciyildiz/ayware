"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { ChildFrame, childPage } from "@/components/parent/ChildFrame";
import type { AywareChild } from "@/lib/ayware";
import { t, type MessageKey } from "@/lib/i18n";
import { goBack } from "@/lib/nav";
import type { LinkProblem } from "@/lib/parent";
import { linkSchool } from "@/lib/parent-store";

/**
 * Linking a child to its school account (`/profile/account/child/school?id=`, from the child's page): the school's
 * code, the username and the password on the pupil's card, the same fields as the pupil's own sign-in
 * (`/profile/account/school`). The password is only checked by Ayware, never kept here.
 */
export default function LinkSchoolPage() {
  return <ChildFrame title={t("parent.linkTitle")}>{({ child }) => <LinkForm child={child} />}</ChildFrame>;
}

function LinkForm({ child }: { child: AywareChild }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<LinkProblem | null>(null);
  const ready = code.trim() !== "" && username.trim() !== "" && password !== "";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setProblem(null);
    const result = await linkSchool(child.id, { code, username, password });
    if (result.ok) return goBack(router, childPage(child.id));
    setProblem(result.problem);
    setBusy(false);
  };

  const field =
    "mt-1.5 h-13 w-full rounded-2xl border border-line bg-tone px-4 text-lg font-extrabold text-ink outline-none placeholder:text-ink-soft/60 focus:border-accent";

  return (
    <form onSubmit={(event) => void submit(event)} className="rounded-[20px] border border-line bg-card p-4">
      <p className="font-bold text-ink-soft">{t("parent.linkLead", { name: child.name })}</p>

      <label htmlFor="link-code" className="mt-4 block text-sm font-extrabold">
        {t("parent.linkCode")}
      </label>
      <input
        id="link-code"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        maxLength={12}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        className={`${field} tracking-[0.2em] uppercase`}
      />

      <label htmlFor="link-username" className="mt-3 block text-sm font-extrabold">
        {t("school.username")}
      </label>
      <input
        id="link-username"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={40}
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        className={field}
      />

      <label htmlFor="link-password" className="mt-3 block text-sm font-extrabold">
        {t("school.password")}
      </label>
      <input
        id="link-password"
        type="password"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        maxLength={100}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className={field}
      />

      {problem && (
        <p role="alert" className="mt-3 font-bold text-[#fca5a5]">
          {t(`parent.linkProblem.${problem}` as MessageKey)}
        </p>
      )}

      <Button type="submit" className="mt-5 w-full" disabled={!ready || busy}>
        {busy ? t("parent.linkBusy") : t("parent.linkSubmit")}
      </Button>
      <p className="mt-3 text-center text-sm text-ink-soft">{t("parent.linkNote")}</p>
    </form>
  );
}

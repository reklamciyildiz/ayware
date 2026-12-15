"use client";

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { loadMe, signOutAccount, startAccount, useAccount } from "@/lib/account";
import { useTranslations } from "@/lib/i18n";
import { useSchools } from "@/app/school/shared";
import { Shell } from "./Shell";
import { SignIn } from "./SignIn";
import { UndoBar } from "./UndoBar";

/**
 * Everything in the panel sits behind this: Firebase says who is signed in, Ayware's backend says whether that account
 * runs Ayware (`GET /me` → `admin`; set with `bun run admin <e-mail>`) or a school's team (`GET /schools`, which also
 * turns an invitation to the account's e-mail into a membership). Signed out: the sign-in; not an admin: who it
 * is and the way out. `/auth/speys` (Speys' return page) is let through: it is where signing in finishes.
 */
export function Gate({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }));
  return (
    <QueryClientProvider client={queryClient}>
      <Guard>{children}</Guard>
      <UndoBar />
    </QueryClientProvider>
  );
}

function Guard({ children }: { children: ReactNode }) {
  const t = useTranslations("panel");
  const path = usePathname();
  const account = useAccount();
  useEffect(() => startAccount(), []);
  const me = useQuery({
    queryKey: ["me", account.user?.uid],
    queryFn: loadMe,
    enabled: !!account.user,
    staleTime: 60_000,
  });
  // Not Ayware's admin: the panel still opens for a school's team (its manager, its teachers).
  const schools = useSchools(!!me.data && !me.data.admin);

  if (path?.startsWith("/auth/")) return <>{children}</>;
  if (!account.ready || (account.user && (me.isPending || (me.data && !me.data.admin && schools.isPending)))) return <Waiting text={t("loading")} />;
  if (!account.user) return <SignIn />;
  if (me.isError) {
    return (
      <Centered>
        <p className="text-sm font-bold text-app-muted">{t("unreachable")}</p>
        <button type="button" onClick={() => void me.refetch()} className="mt-3 cursor-pointer text-sm font-bold text-app-text underline underline-offset-2">
          {t("retry")}
        </button>
      </Centered>
    );
  }
  if (!me.data?.admin && !(schools.data && schools.data.length > 0)) {
    const email = me.data?.email ?? account.user.email;
    return (
      <Centered>
        <p className="text-lg font-black">{t("notAdmin.title")}</p>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-app-muted">{email ? t("notAdmin.body", { email }) : t("notAdmin.noEmail")}</p>
        <button type="button" onClick={() => void signOutAccount()} className="mt-5 cursor-pointer text-sm font-bold text-app-text underline underline-offset-2">
          {t("signOut")}
        </button>
      </Centered>
    );
  }
  return (
    <Shell admin={!!me.data?.admin} schoolCount={schools.data?.length ?? 0} email={me.data?.email ?? account.user.email} name={me.data?.displayName ?? account.user.name}>
      {children}
    </Shell>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">{children}</main>;
}

function Waiting({ text }: { text: string }) {
  return (
    <Centered>
      <div aria-label={text} className="h-7 w-7 animate-spin rounded-full border-[3px] border-app-border border-t-app-text" />
    </Centered>
  );
}

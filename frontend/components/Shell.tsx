"use client";

import { Suspense, useEffect, type ElementType, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import * as Popover from "@radix-ui/react-popover";
import {
  ArrowLeft,
  Buildings,
  Certificate,
  Chalkboard,
  ClipboardText,
  ChartBar,
  Eye,
  Moon,
  Package,
  Receipt,
  ShieldCheck,
  SignOut,
  SquaresFour,
  Sun,
  Student,
  Users,
  UsersThree,
} from "@phosphor-icons/react";
import { signOutAccount } from "@/lib/account";
import { setSchoolView, useSchoolView } from "@/lib/view";
import { setTheme, useTheme } from "@/lib/theme";
import { useTranslations } from "@/lib/i18n";
import { useApps } from "@/app/purchases/shared";
import { useSchool } from "@/app/school/shared";
import { Avatar } from "./ui";

/*
 * The panel's frame, behind the sign-in: a sidebar on wide screens, a bar of tabs at the bottom on a phone (no drawer),
 * the account at the top right. What the navigation shows follows where you are:
 *
 *   root      Ayware's admins: Genel bakış, Kurumlar, Satın almalar. A school's team: its schools.
 *   school    `/school/*?id=`: that school's pages (overview, pupils, classes, team, licence)
 *   app       `/purchases/<page>?app=`: that app's purchases (overview, products, customers)
 */

interface NavItem {
  href: string;
  label: string;
  Icon: ElementType;
  active: boolean;
}

interface Where {
  kind: "root" | "school" | "app";
  /** The page above, when there is one: a crumb on wide screens, the way back on a phone. */
  up: { href: string; label: string } | null;
  /** What this place is called (the school's, the app's name) while it loads: empty. */
  name: string;
  /** Under the name, in the sidebar. */
  detail: string | null;
  items: NavItem[];
  /** The page's own name for the crumb at the root. */
  current: string;
}

function useWhere(admin: boolean, schoolCount: number): Where {
  const t = useTranslations("panel");
  const schoolsT = useTranslations("schools");
  const purchasesT = useTranslations("appPurchases");
  const path = usePathname() ?? "/";
  const params = useSearchParams();
  const schoolId = params.get("id") ?? "";
  const appId = params.get("app") ?? "";
  const inSchool = path.startsWith("/school/");
  const inApp = path.startsWith("/purchases/");
  const school = useSchool(inSchool ? schoolId : "");
  const apps = useApps(admin && inApp);
  const asTeam = useSchoolView();

  if (inSchool) {
    const q = `?id=${encodeURIComponent(schoolId)}`;
    const here = path.split("/")[2] ?? "overview";
    const pages: { key: string; Icon: ElementType }[] = [
      { key: "overview", Icon: SquaresFour },
      { key: "pupils", Icon: Student },
      { key: "assignments", Icon: ClipboardText },
      { key: "classes", Icon: Chalkboard },
      { key: "team", Icon: UsersThree },
      { key: "licence", Icon: Certificate },
    ];
    const d = school.data;
    return {
      kind: "school",
      up: !asTeam && (admin || schoolCount > 1) ? { href: "/schools", label: admin ? t("nav.schools") : t("nav.mySchools") } : null,
      name: d?.school.name ?? "",
      detail: d ? [d.school.city, d.role !== "admin" && schoolsT(`roles.${d.role}`)].filter(Boolean).join(" · ") || null : null,
      items: pages.map((p) => ({ href: `/school/${p.key}${q}`, label: schoolsT(`tabs.${p.key}`), Icon: p.Icon, active: here === p.key })),
      current: "",
    };
  }

  if (inApp) {
    const q = `?app=${encodeURIComponent(appId)}`;
    const here = path.split("/")[2] ?? "overview";
    const pages: { key: string; Icon: ElementType }[] = [
      { key: "overview", Icon: ChartBar },
      { key: "catalog", Icon: Package },
      { key: "customers", Icon: Users },
    ];
    const app = apps.data?.find((a) => a.id === appId);
    return {
      kind: "app",
      up: { href: "/purchases", label: t("nav.purchases") },
      name: app?.name ?? "",
      detail: app?.packageName ?? null,
      items: pages.map((p) => ({ href: `/purchases/${p.key}${q}`, label: purchasesT(`tabs.${p.key}`), Icon: p.Icon, active: here === p.key })),
      current: "",
    };
  }

  const items: NavItem[] = admin
    ? [
        { href: "/", label: t("nav.overview"), Icon: SquaresFour, active: path === "/" },
        { href: "/schools", label: t("nav.schools"), Icon: Buildings, active: path === "/schools" },
        { href: "/purchases", label: t("nav.purchases"), Icon: Receipt, active: path === "/purchases" },
      ]
    : [{ href: "/schools", label: t("nav.mySchools"), Icon: Buildings, active: true }];
  return { kind: "root", up: null, name: "", detail: null, items, current: items.find((i) => i.active)?.label ?? "" };
}

export function Shell({ admin, schoolCount, email, name, children }: { admin: boolean; schoolCount: number; email: string | null; name: string | null; children: ReactNode }) {
  const path = usePathname() ?? "/";
  const inSchool = path.startsWith("/school/");
  const asTeam = useSchoolView();
  // The team's view lasts as long as the admin stays in that school's pages.
  useEffect(() => {
    if (!inSchool) setSchoolView(false);
  }, [inSchool]);

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-[4100] hidden w-60 flex-col border-r border-app-border bg-app-bg md:flex">
        <Brand />
        <Suspense fallback={null}>
          <Sidebar admin={admin} schoolCount={schoolCount} />
        </Suspense>
      </aside>
      <div className="md:pl-60">
        <header className="sticky top-0 z-[4000] flex h-14 items-center gap-3 border-b border-app-border bg-app-bg px-4 md:px-8">
          <Suspense fallback={<div className="flex-1" />}>
            <TopTitle admin={admin} schoolCount={schoolCount} />
          </Suspense>
          {admin && <ViewLabel asTeam={asTeam && inSchool} />}
          <Account email={email} name={name} admin={admin} inSchool={inSchool} asTeam={asTeam && inSchool} />
        </header>
        {admin && asTeam && inSchool && <TeamViewBar />}
        <main className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 transition-[padding] duration-200 md:px-8 md:pb-16 md:pt-8 min-[1400px]:has-[[data-side-panel]]:pr-[484px]">{children}</main>
      </div>
      <Suspense fallback={null}>
        <BottomBar admin={admin} schoolCount={schoolCount} />
      </Suspense>
    </div>
  );
}

/** Which view this is, at the top right: the admin's own, or the school team's (an admin looking at it their way). */
function ViewLabel({ asTeam }: { asTeam: boolean }) {
  const t = useTranslations("panel");
  const Icon = asTeam ? Eye : ShieldCheck;
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs font-bold text-app-muted">
      <Icon size={14} weight={asTeam ? "bold" : "fill"} />
      <span className="hidden sm:inline">{asTeam ? t("view.team") : t("view.admin")}</span>
    </span>
  );
}

/** Under the top bar while the admin sees a school as its team does; one way back. */
function TeamViewBar() {
  const t = useTranslations("panel");
  return (
    <div className="flex items-center justify-between gap-3 border-b border-app-border bg-app-surface px-4 py-2 text-xs md:px-8">
      <span className="flex min-w-0 items-center gap-2 font-bold text-app-muted">
        <Eye size={14} weight="bold" className="shrink-0" />
        <span className="truncate">{t("view.teamBar")}</span>
      </span>
      <button type="button" onClick={() => setSchoolView(false)} className="shrink-0 cursor-pointer font-bold text-app-text underline underline-offset-2">
        {t("view.back")}
      </button>
    </div>
  );
}

function Brand() {
  const t = useTranslations("panel");
  return (
    <Link href="/" className="flex h-14 shrink-0 items-center gap-2.5 px-5 text-app-text no-underline">
      <BrandMark />
      <span className="text-[15px] font-black tracking-tight">{t("brand")}</span>
    </Link>
  );
}

/** Ayware's mark: a yellow tile with its initial. */
export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.58) }}
      className="inline-flex shrink-0 items-center justify-center rounded-lg bg-brand font-black leading-none text-brand-ink"
    >
      A
    </span>
  );
}

function Sidebar({ admin, schoolCount }: { admin: boolean; schoolCount: number }) {
  const t = useTranslations("panel");
  const where = useWhere(admin, schoolCount);
  const asTeam = useSchoolView();
  return (
    <nav aria-label="Panel" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 pb-6 pt-2">
      {where.kind !== "root" && (
        <div className="px-2">
          <p className="truncate text-[15px] font-black tracking-tight text-app-text">{where.name || "\u00A0"}</p>
          <p className="mt-0.5 truncate text-xs text-app-muted">{where.detail ?? "\u00A0"}</p>
          {admin && where.kind === "school" && !asTeam && (
            <button
              type="button"
              onClick={() => setSchoolView(true)}
              className="mt-2.5 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg bg-app-surface-muted/50 px-2 text-xs font-bold text-app-text"
            >
              <Eye size={13} weight="bold" />
              {t("view.see")}
            </button>
          )}
        </div>
      )}
      <ul className="flex flex-col gap-0.5">
        {where.items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] no-underline ${
                item.active ? "bg-app-surface-muted/70 font-black text-app-text" : "font-bold text-app-muted hover:bg-app-surface-muted/30"
              }`}
            >
              <item.Icon size={17} weight={item.active ? "fill" : "regular"} />
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Wide screens: where you are as a crumb ("Kurumlar / Okulun adı"); a phone: the way up and the name. */
function TopTitle({ admin, schoolCount }: { admin: boolean; schoolCount: number }) {
  const t = useTranslations("panel");
  const where = useWhere(admin, schoolCount);
  return (
    <>
      <div className="flex min-w-0 flex-1 items-center gap-2 md:hidden">
        {where.up ? (
          <Link href={where.up.href} aria-label={where.up.label} className="-ml-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-app-muted">
            <ArrowLeft size={17} weight="bold" />
          </Link>
        ) : (
          <BrandMark />
        )}
        <span className="truncate text-[15px] font-black tracking-tight text-app-text">{where.kind === "root" ? t("brand") : where.name}</span>
      </div>
      <div className="hidden min-w-0 flex-1 items-center gap-2 text-[13px] md:flex">
        {where.kind === "root" ? (
          <span className="truncate font-bold text-app-text">{where.current}</span>
        ) : (
          <>
            {where.up && (
              <>
                <Link href={where.up.href} className="shrink-0 font-bold text-app-muted no-underline">
                  {where.up.label}
                </Link>
                <span className="text-app-border">/</span>
              </>
            )}
            <span className="truncate font-bold text-app-text">{where.name}</span>
          </>
        )}
      </div>
    </>
  );
}

function BottomBar({ admin, schoolCount }: { admin: boolean; schoolCount: number }) {
  const where = useWhere(admin, schoolCount);
  if (where.items.length < 2) return null;
  return (
    <nav aria-label="Panel" className="fixed inset-x-0 bottom-0 z-[4000] border-t border-app-border bg-app-bg pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="flex h-14 items-stretch">
        {where.items.map((item) => (
          <li key={item.href} className="min-w-0 flex-1">
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`flex h-full flex-col items-center justify-center gap-0.5 no-underline ${item.active ? "text-app-text" : "text-app-muted"}`}
            >
              <item.Icon size={20} weight={item.active ? "fill" : "regular"} />
              <span className={`max-w-full truncate px-1 text-[10.5px] ${item.active ? "font-black" : "font-bold"}`}>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The person: their initial at the top right; it opens who they are (and that they run Ayware), the view, the way out. */
function Account({ email, name, admin, inSchool, asTeam }: { email: string | null; name: string | null; admin: boolean; inSchool: boolean; asTeam: boolean }) {
  const t = useTranslations("panel");
  const label = name || email || "";
  const theme = useTheme();
  const item = "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-bold text-app-text hover:bg-app-surface-muted/40";
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" aria-label={t("account")} className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full">
          <Avatar name={label} size={30} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={8} className="z-[7000] w-64 rounded-xl border border-app-border bg-app-bg p-1.5 shadow-2xl">
          <div className="flex items-center gap-3 px-2.5 py-2.5">
            <Avatar name={label} size={34} />
            <div className="min-w-0">
              {name && <p className="truncate text-sm font-black text-app-text">{name}</p>}
              <p className="truncate text-xs text-app-muted">{email ?? ""}</p>
              {admin && (
                <p className="mt-1 flex items-center gap-1 text-xs font-bold text-app-text">
                  <ShieldCheck size={12} weight="fill" />
                  {t("view.adminFull")}
                </p>
              )}
            </div>
          </div>
          <div className="my-1 border-t border-app-border" />
          {admin && inSchool && (
            <Popover.Close asChild>
              <button type="button" onClick={() => setSchoolView(!asTeam)} className={item}>
                {asTeam ? <ShieldCheck size={16} weight="bold" /> : <Eye size={16} weight="bold" />}
                {asTeam ? t("view.back") : t("view.see")}
              </button>
            </Popover.Close>
          )}
          <button type="button" onClick={() => setTheme(theme === "light" ? "dark" : "light")} className={item}>
            {theme === "light" ? <Moon size={16} weight="bold" /> : <Sun size={16} weight="bold" />}
            {theme === "light" ? t("theme.dark") : t("theme.light")}
          </button>
          <div className="my-1 border-t border-app-border" />
          <Popover.Close asChild>
            <button type="button" onClick={() => void signOutAccount()} className={item}>
              <SignOut size={16} weight="bold" />
              {t("signOut")}
            </button>
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

"use client";

import Link from "next/link";
import { BookIcon, GamesIcon, HomeIcon, PersonIcon } from "@/components/icons";
import { t, type MessageKey } from "@/lib/i18n";

/**
 * The Kotlin app's bottom bar (HomeBottomNavigation): a dark navy base with rounded top corners, the chosen tab's icon
 * in a bright blue circle with a cyan ring. Each tab is its own address, in the Kotlin order.
 */
const TABS = [
  { href: "/", key: "tab.home", Icon: HomeIcon },
  { href: "/games", key: "tab.games", Icon: GamesIcon },
  { href: "/learn", key: "tab.learn", Icon: BookIcon },
  { href: "/profile", key: "tab.profile", Icon: PersonIcon },
] as const;

export function TabBar({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav className="safe-bottom shrink-0 rounded-t-3xl border-t border-[#1e3a60] bg-[#08172e] shadow-[0_-8px_24px_rgb(2_27_58/0.5)]">
      <ul className="mx-auto flex max-w-md items-center justify-around px-2 pt-2 pb-3">
        {TABS.map(({ href, key, Icon }) => {
          const chosen = href === current;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                replace
                aria-current={chosen ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 text-xs ${chosen ? "font-extrabold text-white" : "font-medium text-[#8da4c4]"}`}
              >
                <span
                  className={`flex size-9.5 items-center justify-center rounded-full ${
                    chosen ? "border-2 border-[#00e5ff] bg-[#2563eb]" : ""
                  }`}
                >
                  <Icon size={22} />
                </span>
                {t(key as MessageKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

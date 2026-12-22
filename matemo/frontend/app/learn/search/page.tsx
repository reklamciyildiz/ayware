"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackButton, HeaderBar } from "@/components/game/GameParts";
import { CloseIcon, SearchIcon } from "@/components/icons";
import { TopicCard } from "@/components/learn/parts";
import { t } from "@/lib/i18n";
import { searchTopics } from "@/lib/learn/search";
import { useLearn } from "@/lib/learn/progress";
import { goBack } from "@/lib/nav";
import { useGrade } from "@/lib/profile";
import { useHydrated } from "@/lib/storage";

/**
 * Öğren's topic search (Kotlin's "Konu, kavram veya kazanım ara" box on LearnTabScreen), on its own page as the rules
 * want (rules.speys.site/ui → search): the box is focused on arrival, the words stay in the address (`?q=`), the
 * grade's matching topics come as the same cards as on Öğren. (Selim, 7 December 2026.)
 */
export default function LearnSearchPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const grade = useGrade() ?? 1;
  const state = useLearn();
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    input.current?.focus();
  }, []);

  const change = (value: string) => {
    const next = value.slice(0, 80);
    setQuery(next);
    window.history.replaceState(null, "", next ? `?q=${encodeURIComponent(next)}` : window.location.pathname);
  };

  const found = useMemo(() => (hydrated ? searchTopics(grade, query) : []), [hydrated, grade, query]);

  return (
    <main className="world flex h-dvh flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-md px-4 pb-8">
          <HeaderBar>
            <BackButton onClick={() => goBack(router, "/learn")} />
            <label className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-2xl border border-line bg-card px-3 focus-within:border-white/25">
              <SearchIcon size={20} className="shrink-0 text-ink-soft" />
              <input
                ref={input}
                type="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => change(e.target.value)}
                placeholder={t("learn.search")}
                aria-label={t("learn.search")}
                className="min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-ink-soft [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    change("");
                    input.current?.focus();
                  }}
                  aria-label={t("learn.search.clear")}
                  className="press -mr-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-soft"
                >
                  <CloseIcon size={20} />
                </button>
              )}
            </label>
          </HeaderBar>

          {query.trim() !== "" && hydrated && found.length === 0 && <p className="mt-8 text-center text-ink-soft">{t("learn.search.none")}</p>}
          <ul className="mt-2 grid grid-cols-2 gap-2.5">
            {found.map((topic) => (
              <li key={topic.id}>
                <TopicCard topic={topic} finished={topic.lessons.filter((id) => state.lessons[id]?.done).length} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}

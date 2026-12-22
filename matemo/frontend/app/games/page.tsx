"use client";

import Link from "next/link";
import { GAMES, gameFocus, gameName, GameTile, levelsHere, useGameStars } from "@/components/games";
import { CheckIcon, StarIcon } from "@/components/icons";
import { TabBar } from "@/components/TabBar";
import { t } from "@/lib/i18n";
import { useHydrated } from "@/lib/storage";

/**
 * The games tab, as the Kotlin app's GamesTabScreen: a deeper blue, the games as navy cards with their colour as the
 * border, the picture on top, play in gold. Topic filters come back when there are enough games to filter.
 */
export default function GamesPage() {
  const hydrated = useHydrated();
  const earned = useGameStars();

  return (
    <main className="flex h-dvh flex-col bg-linear-to-b from-[#086ba9] via-[#07568b] to-[#071d3b]">
      <div className="flex-1 overflow-y-auto">
        <div className="safe-top mx-auto max-w-md px-3">
          <header className="flex items-baseline justify-between px-1 pt-5 pb-4">
            <h1 className="text-2xl font-black text-[#ffda77]">{t("tab.games")}</h1>
            <span className="text-sm text-[#7decf8]">{t("games.count", { n: GAMES.length })}</span>
          </header>
          <ul className="grid grid-cols-2 gap-2.5 pb-6">
            {GAMES.map((game) => (
              <li key={game.id}>
                <Link
                  href={game.href}
                  className="press flex h-full flex-col gap-1 rounded-[21px] border-[1.5px] bg-[#11345c] p-1.5"
                  style={{ borderColor: `${game.border}ed` }}
                >
                  <GameTile id={game.id} className="h-28.75 w-full rounded-2xl" />
                  <span className="px-1.5 pt-1 leading-tight font-black">{gameName(game.id)}</span>
                  <span className="px-1.5 text-xs text-[#bcdaed]">{gameFocus(game.id)}</span>
                  <span className="mt-auto flex items-center justify-between px-1.5 pt-2 pb-1 text-xs font-black">
                    <span className="text-[#ffda77]">{t("games.play")}</span>
                    <span className="inline-flex items-center gap-1 text-[#f7fcff]">
                      {hydrated && earned[game.id] === levelsHere(game) * 3 ? (
                        <CheckIcon size={14} className="text-gold" />
                      ) : (
                        <StarIcon size={14} filled={earned[game.id] > 0} />
                      )}
                      {hydrated ? `${earned[game.id]}/${levelsHere(game) * 3}` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <TabBar current="/games" />
    </main>
  );
}

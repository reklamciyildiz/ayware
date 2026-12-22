"use client";

import { BalloonTile } from "@/components/balloon/BalloonTile";
import { FractionsTile } from "@/components/fractions/FractionsTile";
import { GeometryTile } from "@/components/geometry/GeometryTile";
import { ForestTile } from "@/components/forest/ForestTile";
import { HuntTile } from "@/components/hunt/HuntTile";
import { MarketTile } from "@/components/market/MarketTile";
import { MazeTile } from "@/components/maze/MazeTile";
import { OperationsTile } from "@/components/operations/OperationsTile";
import { PatternTile } from "@/components/pattern/PatternTile";
import { SpaceTile } from "@/components/space/SpaceTile";
import { TimeTile } from "@/components/time/TimeTile";
import { REALMS, TIERS as BALLOON_TIERS } from "@/lib/balloon/engine";
import { balloonStore } from "@/lib/balloon/store";
import { DIFFICULTIES as FRACTION_LEVELS } from "@/lib/fractions/engine";
import { FRACTIONS_BOARD, fractionsStore } from "@/lib/fractions/store";
import { DIFFICULTIES as GEOMETRY_LEVELS } from "@/lib/geometry/engine";
import { GEOMETRY_BOARD, geometryStore } from "@/lib/geometry/store";
import { DIFFICULTIES as FOREST_LEVELS } from "@/lib/forest/engine";
import { FOREST_BOARD, forestStore } from "@/lib/forest/store";
import { beachStore, CLASSIC_LEVELS, templeStore } from "@/lib/hunt/classic-store";
import { DIFFICULTIES as HUNT_LEVELS } from "@/lib/hunt/engine";
import { HUNT_BOARD, huntStore } from "@/lib/hunt/store";
import { MARKET_FREE_LEVEL_COUNT, MARKET_LEVEL_COUNT } from "@/lib/market/board";
import { marketStore } from "@/lib/market/store";
import { DIFFICULTIES as MAZE_LEVELS, REGIONS as MAZE_REGIONS } from "@/lib/maze/engine";
import { mazeStore } from "@/lib/maze/store";
import { t, type MessageKey } from "@/lib/i18n";
import { premiumHiddenHere } from "@/lib/premium";
import { LEVELS, MODES } from "@/lib/operations/engine";
import { opsStore } from "@/lib/operations/store";
import { DIFFICULTIES } from "@/lib/pattern/engine";
import { PATTERN_BOARD, patternStore } from "@/lib/pattern/store";
import { PLANETS, TIERS as SPACE_TIERS } from "@/lib/space/engine";
import { spaceStore } from "@/lib/space/store";
import { DIFFICULTIES as TIME_LEVELS } from "@/lib/time/engine";
import { TIME_BOARD, timeStore } from "@/lib/time/store";

/**
 * The games already moved here, in the Kotlin app's order, with its card colours (QuickAccessGamesSection: gradient,
 * border) and our drawn picture. A new game is added here once its pages exist.
 */
export const GAMES = [
  {
    id: "operations",
    href: "/games/operations",
    from: "#ff7a00",
    to: "#ff3d00",
    border: "#ffb74d",
    levels: MODES.length * LEVELS.length,
    free: MODES.length,
    Tile: OperationsTile,
  },
  { id: "balloon", href: "/games/balloon", from: "#00b4d8", to: "#0077b6", border: "#67e8f9", levels: REALMS.length * BALLOON_TIERS.length, free: REALMS.length, Tile: BalloonTile },
  // Sayı Avı's levels: the grade world's four chapters at each difficulty and its classic regions' (Kumsal Koyu, Antik
  // Tapınak: a round per stage or room at each difficulty, lib/hunt/classic-board.ts).
  { id: "hunt", href: "/games/hunt", from: "#10b981", to: "#059669", border: "#6ee7b7", levels: HUNT_BOARD.places.length * HUNT_LEVELS.length + CLASSIC_LEVELS, free: HUNT_BOARD.places.length + CLASSIC_LEVELS / HUNT_LEVELS.length, Tile: HuntTile },
  { id: "forest", href: "/games/forest", from: "#137a53", to: "#103b32", border: "#80f0aa", levels: FOREST_BOARD.places.length * FOREST_LEVELS.length, free: FOREST_BOARD.places.length * FOREST_LEVELS.length, Tile: ForestTile },
  { id: "space", href: "/games/space", from: "#8b5cf6", to: "#6d28d9", border: "#c4b5fd", levels: PLANETS.length * SPACE_TIERS.length, free: PLANETS.length, Tile: SpaceTile },
  { id: "maze", href: "/games/maze", from: "#7c3aed", to: "#5b21b6", border: "#a78bfa", levels: MAZE_REGIONS.length * MAZE_LEVELS.length, free: MAZE_REGIONS.length * MAZE_LEVELS.length, Tile: MazeTile },
  // Pazar's levels: every shop and the tour through them at each difficulty (lib/market/board.ts).
  { id: "market", href: "/games/market", from: "#059669", to: "#065f46", border: "#34d399", levels: MARKET_LEVEL_COUNT, free: MARKET_FREE_LEVEL_COUNT, Tile: MarketTile },
  { id: "fractions", href: "/games/fractions", from: "#6d53cc", to: "#1d6ea9", border: "#bba5ff", levels: FRACTIONS_BOARD.places.length * FRACTION_LEVELS.length, free: FRACTIONS_BOARD.places.length, Tile: FractionsTile },
  { id: "pattern", href: "/games/pattern", from: "#158d80", to: "#0b675d", border: "#7fe8b9", levels: PATTERN_BOARD.places.length * DIFFICULTIES.length, free: PATTERN_BOARD.places.length, Tile: PatternTile },
  // Zaman Kulesi's levels: the tower's five worlds at each difficulty.
  { id: "time", href: "/games/time", from: "#e58c35", to: "#ad5e3d", border: "#ffd98a", levels: TIME_BOARD.places.length * TIME_LEVELS.length, free: TIME_BOARD.places.length, Tile: TimeTile },
  { id: "geometry", href: "/games/geometry", from: "#0284c7", to: "#0369a1", border: "#38bdf8", levels: GEOMETRY_BOARD.places.length * GEOMETRY_LEVELS.length, free: GEOMETRY_BOARD.places.length, Tile: GeometryTile },
] as const;

export type GameId = (typeof GAMES)[number]["id"];

/**
 * A game's levels on this device: all of them (`levels`), or where Premium is hidden (the iPhone, lib/premium.ts) only
 * those open without it (`free`: Temel in the Premium games, the Pazar's first three shops), so the count and the gold
 * tick are true there. Read once the device is (the counts show only after hydration).
 */
export const levelsHere = (game: (typeof GAMES)[number]) => (premiumHiddenHere() ? game.free : game.levels);

export const gameName = (id: GameId) => t(`${id}.name` as MessageKey);
export const gameFocus = (id: GameId) => t(`${id}.focus` as MessageKey);

type Book = Partial<Record<string, { bestStars: number; runs: number; seconds?: number }>>;

/** A store's records under a prefix, so the hunt's three stores (each with its own `endless.<tier>`) don't overwrite each other. */
const prefixed = (prefix: string, book: Book): Book => Object.fromEntries(Object.entries(book).map(([key, record]) => [`${prefix}:${key}`, record]));

/** Each game's records, level by level. */
function useBooks(): Record<GameId, Book> {
  return { operations: opsStore.useRecords(), space: spaceStore.useRecords(), balloon: balloonStore.useRecords(), hunt: { ...prefixed("main", huntStore.useRecords()), ...prefixed("beach", beachStore.useRecords()), ...prefixed("temple", templeStore.useRecords()) }, forest: forestStore.useRecords(), maze: mazeStore.useRecords(), market: marketStore.useRecords(), fractions: fractionsStore.useRecords(), pattern: patternStore.useRecords(), time: timeStore.useRecords(), geometry: geometryStore.useRecords() };
}

export interface GameStats {
  /** The best of every level, added up. */
  stars: number;
  /** Runs played to the end. */
  runs: number;
  /** Time in those runs. */
  seconds: number;
}

/** What each game's records add up to: stars, finished runs, time. */
export function useGameStats(): Record<GameId, GameStats> {
  const books = useBooks();
  const out = {} as Record<GameId, GameStats>;
  for (const { id } of GAMES) {
    const levels = Object.values(books[id]);
    out[id] = {
      stars: levels.reduce((n, r) => n + (r?.bestStars ?? 0), 0),
      runs: levels.reduce((n, r) => n + (r?.runs ?? 0), 0),
      seconds: levels.reduce((n, r) => n + (r?.seconds ?? 0), 0),
    };
  }
  return out;
}

/** Stars earned in each game: the best of every level, added up. */
export function useGameStars(): Record<GameId, number> {
  const stats = useGameStats();
  return Object.fromEntries(GAMES.map(({ id }) => [id, stats[id].stars])) as Record<GameId, number>;
}

/** A game's picture, cut to its box. */
export function GameTile({ id, className }: { id: GameId; className?: string }) {
  const { Tile } = GAMES.find((g) => g.id === id)!;
  return (
    <span className={`block overflow-hidden ${className ?? ""}`}>
      <Tile className="block size-full" />
    </span>
  );
}

/**
 * Home's quick access in the order that suits the child's grade (Selim, 7 December 2026: "sınıf değişince hızlı
 * erişimdeki oyunların sırası değişsin"). The order is the Kotlin app's for its suggestions (GameSuggestionPolicy /
 * GameCatalog.suggestionFor), with its four operation games as our one Dört İşlem; then the other games in their
 * usual order. Kotlin put last the games whose questions were not made for the grade (GameCatalog's grade modes: space
 * up to grade 4, the market from grade 2, the forest on grade 2); every game now asks the grade's own questions
 * (grades 1-8, the 2024 programme), so none is pushed back.
 */
const FIRST: Record<number, string[]> = {
  1: ["operations", "time", "pattern", "geometry"],
  2: ["hunt", "forest", "geometry", "pattern", "time", "operations"],
  3: ["operations", "geometry", "fractions", "space", "pattern"],
  4: ["fractions", "operations", "geometry", "pattern", "time"],
};
const LATER = ["pattern", "fractions", "time", "geometry", "operations"];

export function quickOrder<T extends { id: string }>(games: readonly T[], grade: number | null): T[] {
  if (grade === null) return [...games];
  const first = FIRST[grade] ?? LATER;
  const rank = (game: T) => {
    const i = first.indexOf(game.id);
    if (i >= 0) return i;
    return 100 + games.indexOf(game);
  };
  return [...games].sort((a, b) => rank(a) - rank(b));
}

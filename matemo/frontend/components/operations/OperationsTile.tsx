/**
 * Dört İşlem's picture on the home card, drawn like the other games' (`SpaceTile`, `BalloonTile`): four tiles in the
 * operations' own colours (Kotlin: OperationsHubActivity.tint) with their signs, a few stars, a dark outline.
 */
const OUTLINE = "#0b1230";
const TILES = [
  { x: 22, y: 9, color: "#29a6ff", sign: "M18 9v18M9 18h18", turn: -8 },
  { x: 64, y: 12, color: "#ff6388", sign: "M9 18h18", turn: 7 },
  { x: 18, y: 50, color: "#22ca8e", sign: "M11.5 11.5l13 13M24.5 11.5l-13 13", turn: 6 },
  { x: 62, y: 52, color: "#ffb74b", sign: "M9 18h18", dots: true, turn: -6 },
];

export function OperationsTile({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect width="120" height="90" fill="#142660" />
      {[
        [8, 8],
        [104, 10],
        [112, 48],
        [6, 82],
        [56, 46],
        [100, 84],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill="#fff" fillOpacity={0.7} />
      ))}
      {TILES.map((tile) => (
        <g key={tile.color} transform={`translate(${tile.x} ${tile.y}) rotate(${tile.turn} 18 18)`}>
          <rect width="36" height="36" rx="9" fill={tile.color} stroke={OUTLINE} strokeOpacity={0.55} strokeWidth="1.8" />
          <rect x="4" y="3" width="10" height="4" rx="2" fill="#fff" fillOpacity={0.35} />
          <path d={tile.sign} stroke="#fff" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          {tile.dots && (
            <>
              <circle cx="18" cy="10.5" r="2.6" fill="#fff" />
              <circle cx="18" cy="25.5" r="2.6" fill="#fff" />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}

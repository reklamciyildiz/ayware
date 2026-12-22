/**
 * A difficulty's mark, drawn like a rank's insignia (Selim, 7 December 2026: "askeri rütbe gibi"): Temel one chevron,
 * Orta two, Zor three; the four operations' two extra levels go on with a bar under three chevrons (Çok Zor) and a
 * star (Uzman). Each difficulty has its own colour; the name beside it stays in the text colour.
 */
const COLOUR = ["#8ee1be", "#7fd0ff", "#fcd34d", "#fb923c", "#f9a8d4"];

const chevron = (y: number) => `M4 ${y + 5}L12 ${y}L20 ${y + 5}V${y + 8.5}L12 ${y + 3.5}L4 ${y + 8.5}Z`;

const STAR = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const r = i % 2 === 0 ? 10 : 4.2;
  return `${(12 + Math.cos(a) * r).toFixed(2)},${(12.5 + Math.sin(a) * r).toFixed(2)}`;
}).join(" ");

export function RankIcon({ level, size = 18, className = "" }: { level: number; size?: number; className?: string }) {
  const shapes =
    level <= 0 ? [chevron(8)] : level === 1 ? [chevron(4.5), chevron(11.5)] : [chevron(1.5), chevron(8), chevron(14.5)];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} fill={COLOUR[Math.min(level, COLOUR.length - 1)]} aria-hidden>
      {level >= 4 ? (
        <polygon points={STAR} strokeLinejoin="round" />
      ) : (
        <>
          {/* Çok Zor: the three chevrons a little higher, a bar under them. */}
          <g transform={level === 3 ? "translate(0 -1.5)" : undefined}>
            {shapes.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
          {level === 3 && <rect x={5} y={22} width={14} height={2} rx={1} />}
        </>
      )}
    </svg>
  );
}

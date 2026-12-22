import type { Room } from "@/lib/geometry/engine";

/**
 * A room's picture for the lobby's rows (Selim, 7 December 2026: a round of one room, a picture for each), drawn like
 * `GeometryTile`: the same sea-blue evening, flat shapes in the castle's tints. Each shows the thing the room asks
 * about: shape stones on the courtyard floor with a triangle's corners marked, a stone bridge with a silhouette waiting
 * for its stone, a stained-glass window mirrored across its middle line, a crown of shapes over a ruler.
 */
export function RoomPicture({ room, className }: { room: Room; className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      <rect width="56" height="56" fill="#166b94" />
      <rect y="36" width="56" height="20" fill="#0d3659" />
      <ellipse cx="28" cy="60" rx="40" ry="10" fill="#09233e" />
      {room === "courtyard" && <Courtyard />}
      {room === "bridge" && <Bridge />}
      {room === "mirror" && <Mirror />}
      {room === "crown" && <Crown />}
    </svg>
  );
}

const STONE = { stroke: "#ffffff", strokeOpacity: 0.55, strokeWidth: 1, strokeLinejoin: "round" as const };

/** Şekil Avlusu: shape stones on the courtyard floor; the triangle's three corners marked, as the room counts them. */
function Courtyard() {
  return (
    <>
      <polygon points="24,9 39,35 9,35" fill="#ffcb79" {...STONE} />
      {[
        [24, 9],
        [39, 35],
        [9, 35],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="2.3" fill="#ffd78a" stroke="#0f2940" strokeWidth="0.8" />
      ))}
      <circle cx="44" cy="20" r="6" fill="#73ecf4" {...STONE} />
      <rect x="37" y="38" width="11" height="11" rx="1" fill="#b9a9ff" {...STONE} transform="rotate(-8 42.5 43.5)" />
      <polygon points="15,40 20,43 20,48.5 15,51.5 10,48.5 10,43" fill="#76eab8" {...STONE} />
    </>
  );
}

/** Köprü Atölyesi: a stone bridge over the water, two stones laid, the third silhouette waiting, its stone above it. */
function Bridge() {
  return (
    <>
      <path d="M2 44C14 40 22 47 30 43S46 40 54 44" fill="none" stroke="#73ecf4" strokeWidth="1.2" opacity="0.5" />
      <path d="M3 34h50v14h-6v-3a19 7 0 0 0-38 0v3H3z" fill="#2e7194" />
      <rect x="6" y="24" width="10" height="10" rx="1" fill="#b9a9ff" {...STONE} />
      <polygon points="23,24 28.5,34 17.5,34" fill="#ffcb79" {...STONE} />
      <polygon points="40.5,24 45,26.6 45,31.4 40.5,34 36,31.4 36,26.6" fill="none" stroke="#ffd78a" strokeWidth="1.3" strokeDasharray="2.2 1.6" />
      <polygon points="40.5,6 45,8.6 45,13.4 40.5,16 36,13.4 36,8.6" fill="#73ecf4" {...STONE} />
      <path d="M40.5 18.5v3" stroke="#ffd78a" strokeWidth="1.2" strokeLinecap="round" />
    </>
  );
}

/** Ayna Kulesi: an arched stained-glass window, the left half's tiles mirrored onto the right across a dashed line. */
function Mirror() {
  const left = [
    [0, 1],
    [1, 0],
    [2, 1],
    [3, 0],
  ];
  const size = 6.4;
  const x0 = 15.6;
  const y0 = 17;
  return (
    <>
      <path d="M11 52V17a17 13 0 0 1 34 0v35z" fill="#17455e" />
      <path d="M14 50V17.5a14 10.5 0 0 1 28 0V50z" fill="#0f2940" />
      {Array.from({ length: 16 }, (_, i) => {
        const row = Math.floor(i / 4);
        const col = i % 4;
        const lit = left.some(([r, c]) => r === row && (col < 2 ? c === col : 3 - c === col));
        return (
          <rect
            key={i}
            x={x0 + col * size + (col >= 2 ? 0.8 : 0)}
            y={y0 + row * size}
            width={size - 1}
            height={size - 1}
            rx="0.8"
            fill={lit ? (col < 2 ? "#ffd78a" : "#7ef1da") : "#32566c"}
          />
        );
      })}
      <line x1="28.5" y1="8" x2="28.5" y2="45" stroke="#ffffff" strokeWidth="0.8" strokeDasharray="1.8 1.2" />
    </>
  );
}

/** Taç Salonu: a crown built of the castle's shapes, measured on a ruler under it. */
function Crown() {
  return (
    <>
      <path d="M10 33L12 14L20 23L28 9L36 23L44 14L46 33z" fill="#ffd78a" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="28" cy="26" r="3.4" fill="#73ecf4" />
      <polygon points="18,24 20.4,27 18,30 15.6,27" fill="#ffa5cb" />
      <polygon points="38,24 40.4,27 38,30 35.6,27" fill="#76eab8" />
      <rect x="10" y="30" width="36" height="3" fill="#ffcb79" />
      <rect x="6" y="40" width="44" height="9" rx="1.5" fill="#e9f7f5" />
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x={8 + i * 4} y="40" width="0.9" height={i % 5 === 0 ? 5 : 3} fill="#0f2940" />
      ))}
    </>
  );
}

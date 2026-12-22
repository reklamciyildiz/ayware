import type { World } from "@/lib/time/engine";

/**
 * A world's picture for the lobby's rows (Selim, 7 December 2026: a picture instead of the number), drawn like
 * `TimeTile`: the same evening sky, flat shapes, the tower's colours. Each shows the thing the world asks about: the
 * workshop's clock with its gear, a hidden clock beside its digital reading, the train on its rail, a calendar page
 * with a sprout, the day's route from stop to stop.
 */
export function WorldPicture({ world, className }: { world: World; className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      <rect width="56" height="56" fill="#154a87" />
      <rect width="56" height="26" fill="#117fb4" opacity="0.55" />
      <ellipse cx="28" cy="60" rx="40" ry="12" fill="#122e65" />
      {world === "clock" && <Workshop />}
      {world === "read" && <Hidden />}
      {world === "train" && <Train />}
      {world === "calendar" && <Calendar />}
      {world === "route" && <Route />}
    </svg>
  );
}

/** A clock face at ten past ten: gold rim, twelve marks, the two hands. */
function Face({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#ffd98a" />
      <circle cx={x} cy={y} r={r * 0.84} fill="#f5faff" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        return <circle key={i} cx={x + Math.sin(a) * r * 0.68} cy={y - Math.cos(a) * r * 0.68} r={i % 3 === 0 ? r * 0.08 : r * 0.045} fill="#204e81" />;
      })}
      <path d={`M${x} ${y}L${x - r * 0.4} ${y - r * 0.24}`} stroke="#142c65" strokeWidth={r * 0.15} strokeLinecap="round" />
      <path d={`M${x} ${y}L${x + r * 0.56} ${y - r * 0.34}`} stroke="#2bb3d6" strokeWidth={r * 0.1} strokeLinecap="round" />
      <circle cx={x} cy={y} r={r * 0.11} fill="#ffd98a" />
    </g>
  );
}

/** Saat Atölyesi: the tower clock, a gear turning behind it. */
function Workshop() {
  const teeth = Array.from({ length: 8 }, (_, i) => i * 45);
  return (
    <>
      <g transform="translate(40 15)">
        {teeth.map((a) => (
          <rect key={a} x="-2.2" y="-10.5" width="4.4" height="5" rx="1" fill="#c9a8ff" transform={`rotate(${a})`} />
        ))}
        <circle r="7.5" fill="#c9a8ff" />
        <circle r="2.8" fill="#154a87" />
      </g>
      <Face x={25} y={31} r={16} />
    </>
  );
}

/** Gizli Saatler: an analogue clock and what it reads, on a little digital screen. */
function Hidden() {
  return (
    <>
      <Face x={19} y={21} r={12} />
      <rect x="20" y="34" width="31" height="15" rx="3.5" fill="#091b42" stroke="#75f1f6" strokeWidth="1.2" />
      <text x="35.5" y="45.4" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#75f1f6" style={{ fontVariantNumeric: "tabular-nums" }}>
        10:10
      </text>
    </>
  );
}

/** Zaman Treni: the tower's violet train on its rail, a puff of steam. */
function Train() {
  return (
    <>
      <circle cx="43" cy="19" r="3.4" fill="#f5faff" opacity="0.55" />
      <circle cx="48" cy="13" r="2.4" fill="#f5faff" opacity="0.4" />
      <rect x="0" y="44" width="56" height="1.6" fill="#ffd98a" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={2 + i * 7} y="43" width="1.4" height="4" fill="#eacf9a" opacity="0.6" />
      ))}
      <g transform="translate(9 22)">
        <rect x="0" y="8" width="38" height="14" rx="3.5" fill="#7654b7" />
        <rect x="4" y="1" width="20" height="8" rx="2" fill="#ffd98a" />
        <rect x="30" y="2" width="5" height="7" rx="1" fill="#142c65" />
        <rect x="7" y="11.5" width="8" height="5.5" rx="1" fill="#9ef5fa" />
        <rect x="19" y="11.5" width="8" height="5.5" rx="1" fill="#9ef5fa" />
        <circle cx="9" cy="22" r="4" fill="#102b54" />
        <circle cx="29" cy="22" r="4" fill="#102b54" />
        <circle cx="9" cy="22" r="1.4" fill="#ffd98a" />
        <circle cx="29" cy="22" r="1.4" fill="#ffd98a" />
      </g>
    </>
  );
}

/** Takvim Bahçesi: a calendar page, one day in gold, a sprout growing at its foot. */
function Calendar() {
  return (
    <>
      <g transform="translate(9 9)">
        <rect width="32" height="32" rx="3.5" fill="#f5faff" />
        <rect width="32" height="8.5" rx="3.5" fill="#75f1f6" />
        <rect y="5" width="32" height="3.5" fill="#75f1f6" />
        <circle cx="9" cy="1" r="1.6" fill="#142c65" />
        <circle cx="23" cy="1" r="1.6" fill="#142c65" />
        {[0, 1, 2, 3].map((r) =>
          [0, 1, 2, 3, 4].map((c) => (
            <rect key={`${r}${c}`} x={2.6 + c * 5.6} y={12 + r * 4.9} width="4" height="3.4" rx="0.7" fill={r === 2 && c === 3 ? "#ffd98a" : "#91a9c8"} />
          )),
        )}
      </g>
      <g transform="translate(43 49)">
        <path d="M0 0V-12" stroke="#5fd08f" strokeWidth="2" strokeLinecap="round" />
        <path d="M0 -6C-6 -6 -8 -10 -8 -13C-3 -13 0 -10 0 -6z" fill="#5fd08f" />
        <path d="M0 -9C5 -9 7 -13 7 -16C2.5 -16 0 -13 0 -9z" fill="#83efb0" />
      </g>
    </>
  );
}

/** Günün Rotası: the day's stops in order along a winding path, a flag at the end. */
function Route() {
  return (
    <>
      <path d="M9 44C20 44 16 30 27 30S36 18 45 16" fill="none" stroke="#f5faff" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" opacity="0.7" />
      {(
        [
          [9, 44, "#ffd98a", "1"],
          [27, 30, "#75f1f6", "2"],
        ] as const
      ).map(([x, y, fill, n]) => (
        <g key={n}>
          <circle cx={x} cy={y} r="6" fill={fill} />
          <text x={x} y={y + 3.2} textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#091b42">
            {n}
          </text>
        </g>
      ))}
      <path d="M45 22V6" stroke="#f5faff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M45 6.5H54L51 10L54 13.5H45z" fill="#c9a8ff" />
      <circle cx="45" cy="22" r="2.2" fill="#c9a8ff" />
    </>
  );
}

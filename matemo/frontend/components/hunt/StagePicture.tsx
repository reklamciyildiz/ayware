import type { Stage } from "@/lib/hunt/beach";
import type { ClassicRegion } from "@/lib/hunt/classic-store";
import type { Ritual } from "@/lib/hunt/temple";

/**
 * A stage's picture for the classic sheet's rows (Selim, 7 December 2026: Kumsal Koyu's and Antik Tapınak's rounds split
 * into their stages and rooms, as Orman Keşfi's were), 56×56, flat shapes and a dark outline. Kumsal Koyu is drawn like
 * `HuntTile`, the beach at noon: shells grouped in threes, the board's stones with the multiples of 3 found, the vault's
 * code going up by 3, the route of stones over the sea, the seal on the treasure map. Antik Tapınak like its rooms'
 * pictures (`public/hunt/temple-*.svg`), sandstone and teal light in the dark: the mosaic laid row by row, the two
 * arrays turned round, the gate with its stones dealt into groups, the mirror that undoes a product.
 */
export function ClassicStagePicture({ region, place, className }: { region: ClassicRegion; place: string; className?: string }) {
  return region === "beach" ? <BeachStagePicture stage={place as Stage} className={className} /> : <TempleRoomPicture room={place as Ritual} className={className} />;
}

const BEACH_OUTLINE = "#0b1230";

export function BeachStagePicture({ stage, className }: { stage: Stage; className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      {stage === "route" ? (
        <>
          <rect width="56" height="56" fill="#1679a8" />
          {[12, 30, 50].map((y) => (
            <path key={y} d={`M0 ${y}Q7 ${y - 2} 14 ${y}T28 ${y}T42 ${y}T56 ${y}`} fill="none" stroke="#fff" strokeOpacity={0.18} strokeWidth="0.8" />
          ))}
        </>
      ) : (
        <>
          <rect width="56" height="56" fill="#59c3e0" />
          <rect y="14" width="56" height="10" fill="#1679a8" />
          <path d="M0 26Q28 20 56 25V56H0Z" fill="#f2cf87" />
        </>
      )}
      {stage === "shells" && <Shells />}
      {stage === "board" && <Board />}
      {stage === "vault" && <Vault />}
      {stage === "route" && <Route />}
      {stage === "seal" && <Seal />}
    </svg>
  );
}

/** A shell, as the shells stage draws it, centred on (x, y). */
function Shell({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x - 5.4} ${y - 5.4}) scale(0.45)`}>
      <path d="M12 21L3.5 11.5Q3 5 12 3Q21 5 20.5 11.5Z" fill="#ffd075" stroke={BEACH_OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 21L7 6M12 21V3.5M12 21L17 6" stroke="#b9852f" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

/** Kabuk Kümeleri: two groups of three shells in the sand, each ringed. */
function Shells() {
  return (
    <>
      {[15, 41].map((cx) => (
        <g key={cx}>
          <ellipse cx={cx} cy="41" rx="12" ry="10.5" fill="#fff5dc" fillOpacity={0.35} stroke="#17765e" strokeWidth="1.2" />
          <Shell x={cx - 5} y={44} />
          <Shell x={cx + 5} y={44} />
          <Shell x={cx} y={35.5} />
        </g>
      ))}
    </>
  );
}

/** Sayı Tahtası: six numbered stones, the three multiples of 3 found. */
function Board() {
  const stones: [number, number, number][] = [
    [11, 34, 5],
    [28, 33, 6],
    [45, 34, 8],
    [11, 47, 9],
    [28, 47, 10],
    [45, 47, 12],
  ];
  return (
    <>
      {stones.map(([x, y, n]) => {
        const found = n % 3 === 0;
        return (
          <g key={n}>
            <ellipse cx={x} cy={y} rx="7.5" ry="5.8" fill={found ? "#17765e" : "#19567d"} stroke={found ? "#83efcb" : BEACH_OUTLINE} strokeWidth={found ? 1.4 : 1} />
            <text x={x} y={y + 0.4} textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="900" fill="#fff5dc">
              {n}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** Şifre Kasası: the chest, locked, and its code going up by 3 with the last one missing. */
function Vault() {
  return (
    <>
      {["3", "6", "9", "?"].map((n, i) => (
        <g key={n}>
          <rect x={3 + i * 13} y="2.5" width="11" height="10" rx="2" fill={n === "?" ? "#b85d2c" : "#081c30"} stroke={n === "?" ? "#ffd075" : BEACH_OUTLINE} strokeWidth="1" />
          <text x={8.5 + i * 13} y="7.9" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="900" fill="#ffd075">
            {n}
          </text>
        </g>
      ))}
      <path d="M12 38Q12 27 28 27Q44 27 44 38Z" fill="#a8642c" stroke={BEACH_OUTLINE} strokeWidth="1.2" />
      <rect x="12" y="38" width="32" height="15" rx="1.5" fill="#c47a35" stroke={BEACH_OUTLINE} strokeWidth="1.2" />
      <path d="M12 42H44" stroke="#ffd075" strokeWidth="2" />
      <path d="M25 38V35.5Q25 32.5 28 32.5Q31 32.5 31 35.5V38" fill="none" stroke="#ffd075" strokeWidth="1.6" />
      <rect x="23.5" y="37.5" width="9" height="8.5" rx="1.5" fill="#ffd075" stroke={BEACH_OUTLINE} strokeWidth="1" />
      <circle cx="28" cy="41.5" r="1.3" fill={BEACH_OUTLINE} />
    </>
  );
}

/** Hazine Rotası: stones over the sea three apart, a gold line walked to the island with the chest. */
function Route() {
  const stones: [number, number, number][] = [
    [11, 47, 3],
    [31, 40, 6],
    [16, 26, 9],
  ];
  return (
    <>
      <ellipse cx="44" cy="12" rx="11" ry="6" fill="#f2cf87" stroke={BEACH_OUTLINE} strokeOpacity={0.4} strokeWidth="0.8" />
      <rect x="40" y="5" width="8" height="6" rx="1" fill="#c47a35" stroke={BEACH_OUTLINE} strokeWidth="0.9" />
      <path d="M40 7.5H48" stroke="#ffd075" strokeWidth="1.2" />
      <path d="M11 47L31 40L16 26L40 13" fill="none" stroke="#ffd075" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 2.4" />
      {stones.map(([x, y, n]) => (
        <g key={n}>
          <circle cx={x} cy={y} r="6.5" fill="#17765e" stroke="#ffd075" strokeWidth="1.6" />
          <text x={x} y={y + 0.4} textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="900" fill="#fff5dc">
            {n}
          </text>
        </g>
      ))}
      <circle cx="44" cy="44" r="5.5" fill="#081c30" fillOpacity={0.9} stroke="#3a6f93" strokeWidth="1" />
      <text x="44" y="44.4" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="900" fill="#fff5dc" fillOpacity={0.6}>
        7
      </text>
    </>
  );
}

/** Hazine Mührü: the treasure map rolled open, its red wax seal stamped with a 3. */
function Seal() {
  return (
    <>
      <rect x="10" y="20" width="36" height="28" rx="1.5" fill="#fff5dc" stroke={BEACH_OUTLINE} strokeWidth="1.1" />
      <rect x="7" y="17" width="5" height="34" rx="2.5" fill="#e6c27a" stroke={BEACH_OUTLINE} strokeWidth="1.1" />
      <rect x="44" y="17" width="5" height="34" rx="2.5" fill="#e6c27a" stroke={BEACH_OUTLINE} strokeWidth="1.1" />
      <path d="M16 27H35M16 32H31M16 37H27" stroke="#b9852f" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M17 44L22 40M17 40L22 44" stroke="#b85d2c" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M34.5 37.5l2.8 2.2 3.5-.6.6 3.5 2.2 2.8-2.2 2.8-.6 3.5-3.5-.6-2.8 2.2-2.8-2.2-3.5.6-.6-3.5-2.2-2.8 2.2-2.8.6-3.5 3.5.6z" fill="#c2412d" stroke={BEACH_OUTLINE} strokeWidth="1" />
      <circle cx="34.5" cy="45.5" r="4.2" fill="none" stroke="#ffd075" strokeOpacity={0.6} strokeWidth="0.8" />
      <text x="34.5" y="45.9" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="900" fill="#ffd075">
        3
      </text>
    </>
  );
}

const TEMPLE_OUTLINE = "#0b1a2a";

export function TempleRoomPicture({ room, className }: { room: Ritual; className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      <rect width="56" height="56" fill="#102D46" />
      <rect width="56" height="17" fill="#20718B" fillOpacity={0.72} />
      <path d="M0 0H56L47 16H9Z" fill="#318F99" fillOpacity={0.65} />
      <rect y="47" width="56" height="9" fill="#8E714F" />
      <path d="M0 47H56" stroke="#CC9955" strokeWidth="1.2" />
      {room === "mosaic" && <Mosaic />}
      {room === "pillars" && <Pillars />}
      {room === "gate" && <Gate />}
      {room === "mirror" && <Mirror />}
    </svg>
  );
}

/** Mozaik Odası: a frame of four by three tiles, laid row by row, the last two still empty. */
function Mosaic() {
  return (
    <>
      <rect x="9" y="11" width="38" height="31" rx="2" fill="#70543C" stroke={TEMPLE_OUTLINE} strokeWidth="1" />
      {Array.from({ length: 12 }, (_, i) => {
        const [r, c] = [Math.floor(i / 4), i % 4];
        const [x, y] = [12 + c * 8.3, 14 + r * 8.6];
        return i >= 10 ? (
          <rect key={i} x={x} y={y} width="7" height="7" rx="1" fill="none" stroke="#FFD893" strokeWidth="0.9" strokeDasharray="1.6 1.2" />
        ) : (
          <rect key={i} x={x} y={y} width="7" height="7" rx="1" fill={(r + c) % 2 === 0 ? "#32BCD0" : "#E4B767"} stroke={TEMPLE_OUTLINE} strokeWidth="0.7" />
        );
      })}
    </>
  );
}

/** Denge Sütunları: two rows of three stones and three rows of two, each on its plinth, equal. */
function Pillars() {
  const array = (x0: number, rows: number, cols: number) =>
    Array.from({ length: rows * cols }, (_, i) => (
      <circle key={i} cx={x0 + (i % cols) * 6.2} cy={40 - Math.floor(i / cols) * 6.2} r="2.6" fill="#FFD893" stroke={TEMPLE_OUTLINE} strokeWidth="0.7" />
    ));
  return (
    <>
      <rect x="4" y="43" width="21" height="4" rx="1" fill="#CC9955" stroke={TEMPLE_OUTLINE} strokeWidth="0.8" />
      <rect x="35" y="43" width="16" height="4" rx="1" fill="#CC9955" stroke={TEMPLE_OUTLINE} strokeWidth="0.8" />
      {array(8.3, 2, 3)}
      {array(39.9, 3, 2)}
      <path d="M27 31H32M27 35H32" stroke="#5FF4EB" strokeWidth="1.6" strokeLinecap="round" />
    </>
  );
}

/** Kayıp Çarpan Kapısı: the stone gate, light behind it, its stones dealt into three equal groups. */
function Gate() {
  return (
    <>
      <path d="M13 44V20Q13 8 28 8Q43 8 43 20V44H36V21Q36 15 28 15Q20 15 20 21V44Z" fill="#ECC379" stroke={TEMPLE_OUTLINE} strokeWidth="1" />
      <path d="M20 44V21Q20 15 28 15Q36 15 36 21V44Z" fill="#B58BEF" fillOpacity={0.45} />
      <path d="M13 26H20M36 26H43M13 35H20M36 35H43" stroke="#8E714F" strokeWidth="0.9" />
      {[10, 28, 46].map((x) => (
        <g key={x}>
          {[
            [-2.6, 1.4],
            [2.6, 1.4],
            [0, -2.4],
          ].map(([dx, dy]) => (
            <circle key={`${dx}-${dy}`} cx={x + dx} cy={50.5 + dy} r="2.2" fill="#32BCD0" stroke={TEMPLE_OUTLINE} strokeWidth="0.6" />
          ))}
        </g>
      ))}
    </>
  );
}

/** Ayna Mekanizması: the mirror on its stand; the stones in front, their reflection behind the glass. */
function Mirror() {
  const dots = (x0: number, faint: boolean) =>
    Array.from({ length: 6 }, (_, i) => (
      <circle key={i} cx={x0 + (i % 2) * 5} cy={19 + Math.floor(i / 2) * 5.5} r="1.9" fill={faint ? "#B4FFF7" : "#FFD893"} fillOpacity={faint ? 0.55 : 1} />
    ));
  return (
    <>
      <path d="M22 47L25 38M34 47L31 38" stroke="#CC9955" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="28" cy="25" rx="15" ry="16" fill="#1C9DAE" fillOpacity={0.5} stroke="#FFD893" strokeWidth="2.6" />
      <ellipse cx="28" cy="25" rx="17" ry="18" fill="none" stroke={TEMPLE_OUTLINE} strokeOpacity={0.5} strokeWidth="0.8" />
      <path d="M28 11V39" stroke="#B4FFF7" strokeOpacity={0.7} strokeWidth="0.9" strokeDasharray="2 1.6" />
      {dots(18.5, false)}
      {dots(32.5, true)}
    </>
  );
}

import { planetName } from "@/lib/space/text";
import { planetById, type PlanetId } from "@/lib/space/engine";
import { planetImage } from "@/lib/space/text";

/** The Kotlin app's `GalaxyScene`: the planet's picture, the ship on the left, the planet's name in a label. */
export function GalaxyScene({ planet, compact = false }: { planet: PlanetId; compact?: boolean }) {
  const p = planetById(planet)!;
  return (
    <div className={`relative w-full overflow-hidden rounded-[22px] ${compact ? "h-24" : "h-48"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={planet} src={planetImage(planet)} alt="" className="anim-fade absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-linear-to-r from-[#070d2c]/70 via-transparent to-[#070d2c]/10" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/space/ship.webp"
        alt=""
        className={`absolute top-1/2 left-6 -translate-y-1/2 ${compact ? "size-16" : "size-28"}`}
      />
      <span
        className="absolute bottom-2.5 left-2.5 rounded-xl border bg-[#070d2c]/85 px-3 py-2 text-sm font-black"
        style={{ borderColor: `${p.color}80` }}
      >
        {planetName(planet)}
      </span>
    </div>
  );
}

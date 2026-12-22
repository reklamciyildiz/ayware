import { CheckIcon } from "@/components/icons";
import { t, type MessageKey } from "@/lib/i18n";
import { TASKS_PER_WORLD, WORLDS, type Tile, type World } from "@/lib/pattern/engine";
import { FOREST } from "@/lib/pattern/store";
import { RuneGlyph } from "./Rune";

/** A stone that stands for each world (instead of the Kotlin app's emoji). */
const SIGN: Record<World, Tile> = {
  colors: { kind: "color", value: 0, accent: 0 },
  shapes: { kind: "shape", value: 3, accent: 0 },
  numbers: { kind: "number", value: 12, accent: 0 },
  motion: { kind: "direction", value: 1, accent: 0 },
  rules: { kind: "dual", value: 4, accent: 4 },
};

/**
 * The five worlds as the road they are (Kotlin: ChapterStrip): one after another on a line, walked in order, not picked.
 * Finished ones gold with a tick, the current one larger in a gold ring, the ones ahead dim. No boxes, so nothing looks
 * like a button (user, 6 December 2026: "seçilebilir bir şey gibi duruyor ama sırayla gidilen şeyler").
 * `index` is the number of tasks done. A round plays one world (`world`, Selim, 7 December 2026): only that one is lit,
 * with its own count; the others are neither done nor ahead, so none is ticked and the line stays plain.
 */
export function ChapterStrip({ index, world }: { index: number; world?: number }) {
  const round = world !== undefined;
  const current = round ? world : Math.min(WORLDS.length - 1, Math.floor(index / TASKS_PER_WORLD));
  // The gold part of the line runs from the first world to the current one.
  const reached = round ? 0 : (current / (WORLDS.length - 1)) * 80;
  return (
    <div className="relative" role="img" aria-label={t("pattern.road", { n: current + 1, of: WORLDS.length })}>
      <span className="absolute top-6 right-[10%] left-[10%] h-1 -translate-y-1/2 rounded-full bg-white/15" />
      <span className="absolute top-6 left-[10%] h-1 -translate-y-1/2 rounded-full" style={{ width: `${reached}%`, background: FOREST.gold }} />
      <ol className="relative grid grid-cols-5">
        {WORLDS.map((place, i) => {
          const done = round && i !== current ? 0 : Math.min(TASKS_PER_WORLD, Math.max(0, index - i * TASKS_PER_WORLD));
          const complete = !round && done === TASKS_PER_WORLD;
          const active = i === current && !complete;
          const ahead = round ? i !== current : i > current;
          return (
            <li key={place} className={`flex flex-col items-center text-center ${ahead ? "opacity-55" : ""}`}>
              <span className="flex h-12 items-center justify-center">
                <span
                  className={`relative flex items-center justify-center rounded-full ${active ? "size-12" : "size-10"}`}
                  style={{
                    background: complete ? "#2f6c77" : "#163a5f",
                    border: `${active ? 3 : 2}px solid ${complete || active ? FOREST.gold : "#4d758c"}`,
                  }}
                >
                  <RuneGlyph tile={SIGN[place]} size={active ? 26 : 22} />
                  {complete && (
                    <span className="absolute -right-1 -bottom-1 flex size-4.5 items-center justify-center rounded-full text-[#0c254d]" style={{ background: FOREST.gold }}>
                      <CheckIcon size={12} />
                    </span>
                  )}
                </span>
              </span>
              <span className={`mt-1 line-clamp-2 text-[11px] leading-tight ${active ? "font-black text-ink" : "font-bold text-ink-soft"}`}>
                {t(`pattern.world.${place}` as MessageKey)}
              </span>
              {active && <span className="mt-0.5 text-[10px] font-bold text-ink-soft tabular-nums">{`${done}/${TASKS_PER_WORLD}`}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

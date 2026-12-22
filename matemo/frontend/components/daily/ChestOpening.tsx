"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Chest } from "@/components/daily/DailyPath";
import { Button } from "@/components/Button";
import { t } from "@/lib/i18n";
import { totalStars, useStarBook } from "@/lib/profile";
import { useBackLayer } from "@/lib/back-layers";
import { buzz, sounds } from "@/lib/sound";

/**
 * The day's chest opened as its own moment (Selim, 7 December 2026: "Clash Royale gibi açılsın … ne çıkacağı belli
 * olsun, rastgele olmasın"). Nothing in it is left to chance: what it holds is on screen before it opens, as empty star
 * slots, and every star that comes out fills the next one. Tap the shaking chest, its lid bursts open (the stars are
 * the child's from that moment, `onOpen`); each tap after that sends one star out to its slot; the last shows the sum.
 */
type Phase = "shut" | "bursting" | "giving" | "done";

const STAR = "M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.9l-5.5 2.85 1.05-6.12L3.1 9.3l6.15-.9z";

function Star({ size, on }: { size: number; on: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path
        d={STAR}
        fill={on ? "#ffd34d" : "rgb(255 255 255 / 0.08)"}
        stroke={on ? "#b8860b" : "rgb(255 255 255 / 0.35)"}
        strokeWidth={1.4}
        strokeLinejoin="round"
        strokeDasharray={on ? undefined : "2.5 2"}
      />
    </svg>
  );
}

interface Flight {
  id: number;
  dx: number;
  dy: number;
}

export function ChestOpening({ stars, onOpen, onClose }: { stars: number; onOpen: () => void; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("shut");
  const [given, setGiven] = useState(0);
  const [flights, setFlights] = useState<Flight[]>([]);
  const total = totalStars(useStarBook());
  const chestRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const timers = useRef<number[]>([]);
  const later = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // The phone's back closes it at any moment: once the lid has given, the stars are the child's already.
  useBackLayer(onClose);

  // Stars in the air count as sent: a quick tap sends the next one before the last has landed.
  const sent = given + flights.length;
  const tap = () => {
    if (phase === "shut") {
      // A hard shake, then the lid gives.
      setPhase("bursting");
      sounds.pop();
      buzz(20);
      later(520, () => {
        onOpen();
        sounds.level();
        buzz([30, 40, 60]);
        setPhase("giving");
      });
      return;
    }
    if (phase !== "giving" || sent >= stars) return;
    const k = sent;
    const slot = slotRefs.current[k]?.getBoundingClientRect();
    const from = chestRef.current?.getBoundingClientRect();
    if (!slot || !from) return;
    // From the chest's mouth to the slot's middle.
    setFlights((f) => [...f, { id: k, dx: slot.x + slot.width / 2 - (from.x + from.width / 2), dy: slot.y + slot.height / 2 - (from.y + from.height * 0.22 + 28) }]);
    sounds.whoosh();
    later(560, () => {
      setFlights((f) => f.filter((x) => x.id !== k));
      setGiven((g) => g + 1);
      sounds.coin();
      buzz(12);
      if (k === stars - 1) later(350, () => (setPhase("done"), sounds.victory()));
    });
  };

  const left = stars - sent;
  // On top of everything: the path it opens from is a scrolled, clipped card.
  return createPortal(
    <div
      role="dialog"
      aria-modal
      aria-label={t("daily.chest")}
      onClick={phase === "done" ? undefined : tap}
      className="anim-fade fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden px-6 select-none"
      style={{ background: "radial-gradient(circle at 50% 52%, #24407e 0%, #0c1840 45%, #040a1f 100%)" }}
    >
      <div className="pt-safe-2 mt-10 flex flex-col items-center gap-4">
        <p className="text-2xl font-black text-white">{t("daily.chest")}</p>
        {/* What is inside, before it opens: a slot for every star. */}
        <div className="flex gap-3" aria-label={t("daily.open.inside", { n: stars })}>
          {Array.from({ length: stars }, (_, i) => (
            <span key={i} ref={(el) => void (slotRefs.current[i] = el)} className={i < given ? "chest-land" : undefined}>
              <Star size={56} on={i < given} />
            </span>
          ))}
        </div>
        <p className="text-sm font-bold text-white/75">
          {phase === "done" ? t("daily.open.total", { n: total }) : t("daily.open.inside", { n: stars })}
        </p>
      </div>

      <div ref={chestRef} className="relative flex items-center justify-center" style={{ width: 260, height: 240 }}>
        <span className={`chest-rays absolute ${phase === "shut" ? "opacity-50" : "opacity-100"}`} aria-hidden />
        {phase === "giving" || phase === "done" ? <span className="chest-flash absolute" aria-hidden /> : null}
        <span className={phase === "shut" ? "chest-wiggle" : phase === "bursting" ? "chest-shake" : "chest-open"}>
          <Chest open={phase === "giving" || phase === "done"} size={220} glow={phase !== "done"} />
        </span>
        {phase === "giving" && left > 0 && (
          <span key={left} className="anim-pop absolute -top-2 right-6 flex size-11 items-center justify-center rounded-full border-2 border-white bg-[#e8392b] text-lg font-black text-white">
            {left}
          </span>
        )}
        {flights.map((f) => (
          <span key={f.id} className="chest-fly pointer-events-none absolute" style={{ "--dx": `${f.dx}px`, "--dy": `${f.dy}px`, top: "22%", left: "calc(50% - 28px)" } as React.CSSProperties}>
            <Star size={56} on />
          </span>
        ))}
      </div>

      <div className="pb-safe-2 mb-12 flex min-h-24 w-full max-w-xs flex-col items-center justify-center gap-3">
        {phase === "done" ? (
          <>
            <p className="anim-pop text-4xl font-black text-[#ffd34d]">{t("daily.open.done", { n: stars })}</p>
            <Button className="w-full" onClick={onClose}>
              {t("daily.open.close")}
            </Button>
          </>
        ) : (
          <p className="chest-hint text-lg font-extrabold text-white">
            {phase === "giving" ? (left > 0 ? t("daily.open.more") : "") : t("daily.open.tap")}
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}

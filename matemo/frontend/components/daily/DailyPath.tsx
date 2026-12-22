"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChestOpening } from "@/components/daily/ChestOpening";
import { GAMES, gameName, GameTile } from "@/components/games";
import { BookIcon, CheckIcon, GamepadIcon, StarFilledIcon } from "@/components/icons";
import { CHEST, chestWaiting, daySeed, LESSON, openChest, pathDone, sceneOf, stopDone, type DayPath, type Stop } from "@/lib/daily";
import { t, type MessageKey } from "@/lib/i18n";
import { createRandom, type Random } from "@/lib/random";
import { sounds } from "@/lib/sound";

/**
 * The day's path drawn: the day's scene, a road winding down through its stops (each a game's picture), the chest at
 * the end. The road colours in as stops are reached. A stop opens its game (an any-game stop, on a path kept from
 * before they went, the games list). The explorer of the store images stands where the child is: beside the first stop not reached
 * yet, by the chest once all are. Once every stop is reached the chest waits, glowing, for the child to open it. A past
 * day (`past`) is drawn the same, to look at: no links, no explorer; a chest left shut can still be opened.
 */
interface Scene {
  sky: [string, string];
  road: string;
  edge: string;
  /** Things beside the road, drawn at (x, y). */
  deco: (r: Random, x: number, y: number, key: string) => React.ReactNode;
  /** Once over the whole scene (a moon, stars). */
  backdrop?: (r: Random, height: number) => React.ReactNode;
}

const pine = (x: number, y: number, s: number, key: string) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-3} y={8} width={6} height={10} rx={1.5} fill="#5b3a22" />
    <path d="M0 -30 L16 -4 L8 -4 L20 12 L-20 12 L-8 -4 L-16 -4 Z" fill="#1f7a4f" />
    <path d="M0 -30 L16 -4 L8 -4 L20 12 L0 12 Z" fill="#17603e" />
  </g>
);

const SCENES: Scene[] = [
  // Forest
  {
    sky: ["#0f4a37", "#06231b"],
    road: "#8a6a43",
    edge: "#5c4329",
    deco: (r, x, y, key) => (
      <g key={key}>
        {pine(x, y, 0.9 + r.next() * 0.5, `${key}a`)}
        {r.next() > 0.4 && pine(x + (r.next() > 0.5 ? 26 : -26), y + 18, 0.7, `${key}b`)}
      </g>
    ),
  },
  // Beach
  {
    sky: ["#0b5a78", "#062a40"],
    road: "#e2c08d",
    edge: "#b8925a",
    deco: (r, x, y, key) =>
      r.next() > 0.45 ? (
        <g key={key} transform={`translate(${x} ${y})`}>
          <path d="M0 20 Q4 0 -2 -22" stroke="#8b5e34" strokeWidth={5} fill="none" strokeLinecap="round" />
          {[-60, -20, 20, 60, 100].map((a) => (
            <path key={a} d="M-2 -22 q14 -6 24 6" transform={`rotate(${a} -2 -22)`} stroke="#2fa36b" strokeWidth={6} fill="none" strokeLinecap="round" />
          ))}
        </g>
      ) : (
        <g key={key} stroke="#5fc4e0" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.7}>
          <path d={`M${x - 24} ${y} q8 -7 16 0 t16 0 t16 0`} />
          <path d={`M${x - 14} ${y + 12} q8 -7 16 0 t16 0`} />
        </g>
      ),
  },
  // Mountains
  {
    sky: ["#2b3a5a", "#121a2c"],
    road: "#9aa5b8",
    edge: "#646d80",
    deco: (r, x, y, key) => {
      const w = 34 + r.next() * 18;
      return (
        <g key={key} transform={`translate(${x} ${y})`}>
          <path d={`M${-w} 18 L0 ${-w} L${w} 18 Z`} fill="#3d4d6e" />
          <path d={`M0 ${-w} L${w} 18 L0 18 Z`} fill="#33415e" />
          <path d={`M0 ${-w} L${w * 0.3} ${-w * 0.62} L${w * 0.1} ${-w * 0.55} L-${w * 0.08} ${-w * 0.66} L-${w * 0.3} ${-w * 0.62} Z`} fill="#e8f1ff" />
        </g>
      );
    },
  },
  // Desert
  {
    sky: ["#7a4330", "#2e1a1f"],
    road: "#e9b872",
    edge: "#b5803f",
    deco: (r, x, y, key) =>
      r.next() > 0.5 ? (
        <g key={key} transform={`translate(${x} ${y})`} fill="#3f8f5a">
          <rect x={-5} y={-26} width={10} height={44} rx={5} />
          <rect x={-17} y={-12} width={8} height={18} rx={4} />
          <rect x={-17} y={0} width={14} height={7} rx={3.5} />
          <rect x={9} y={-18} width={8} height={16} rx={4} />
          <rect x={3} y={-6} width={14} height={7} rx={3.5} />
        </g>
      ) : (
        <path key={key} d={`M${x - 44} ${y + 16} Q${x - 10} ${y - 18} ${x + 44} ${y + 16} Z`} fill="#8f4f31" />
      ),
  },
  // Starry valley
  {
    sky: ["#1d1650", "#070a24"],
    road: "#4b4f8a",
    edge: "#2f3266",
    deco: (r, x, y, key) => (
      <g key={key} transform={`translate(${x} ${y})`}>
        <path d="M-30 16 Q-12 -14 0 -6 Q14 -22 34 16 Z" fill="#1a1d4a" />
        <circle cx={r.next() * 20 - 10} cy={-26} r={2.5} fill="#ffe9a8" />
      </g>
    ),
    backdrop: (r, height) => (
      <g>
        <circle cx={300} cy={44} r={18} fill="#fff4cf" />
        <circle cx={309} cy={38} r={16} fill="#1d1650" />
        {Array.from({ length: Math.round(height / 14) }, (_, i) => (
          <circle key={i} cx={r.next() * 360} cy={r.next() * height} r={r.next() * 1.4 + 0.5} fill="#ffffff" opacity={0.35 + r.next() * 0.5} />
        ))}
      </g>
    ),
  },
  // Flower garden
  {
    sky: ["#1f5230", "#0d2817"],
    road: "#c9a26b",
    edge: "#94733f",
    deco: (r, x, y, key) => (
      <g key={key}>
        <ellipse cx={x} cy={y + 10} rx={30} ry={14} fill="#245f36" />
        {[0, 1, 2].map((i) => {
          const fx = x - 18 + i * 18 + r.next() * 6;
          const fy = y - 2 + r.next() * 8;
          const petal = ["#ff8fb8", "#ffd166", "#c3a6ff"][r.int(0, 3)];
          return (
            <g key={i} transform={`translate(${fx} ${fy})`}>
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a} cx={0} cy={-5} r={4} fill={petal} transform={`rotate(${a})`} />
              ))}
              <circle r={3} fill="#fff3b0" />
            </g>
          );
        })}
      </g>
    ),
  },
  // Ice
  {
    sky: ["#1d5a80", "#0b2540"],
    road: "#d6eef9",
    edge: "#93c3db",
    deco: (r, x, y, key) =>
      r.next() > 0.5 ? (
        <g key={key} transform={`translate(${x} ${y}) rotate(${r.next() * 30})`} stroke="#bfe8ff" strokeWidth={3} strokeLinecap="round">
          {[0, 60, 120].map((a) => (
            <g key={a} transform={`rotate(${a})`}>
              <line x1={0} y1={-18} x2={0} y2={18} />
              <line x1={0} y1={-11} x2={-6} y2={-16} />
              <line x1={0} y1={-11} x2={6} y2={-16} />
            </g>
          ))}
        </g>
      ) : (
        <g key={key} transform={`translate(${x} ${y})`}>
          <path d="M-36 16 Q-14 -18 6 4 Q20 -10 38 16 Z" fill="#e6f6ff" opacity={0.85} />
          <path d="M-36 16 Q-14 -18 6 4 Q20 -10 38 16 Z" fill="none" stroke="#9ccbe4" strokeWidth={2} />
        </g>
      ),
  },
];

const W = 360;
const GAP = 150;
const TOP = 80;

interface Layout {
  height: number;
  points: { x: number; y: number }[];
}

/** Where the stops sit: one side, then the other, by how much the day decides. */
function layoutOf(path: DayPath): Layout {
  const r = createRandom(daySeed(path.day));
  let side = r.next() > 0.5 ? 1 : -1;
  const points = path.stops.map((_, i) => {
    side = -side;
    return { x: W / 2 + side * (70 + r.next() * 40), y: TOP + i * GAP };
  });
  points.push({ x: W / 2, y: TOP + path.stops.length * GAP + 10 });
  return { height: TOP + path.stops.length * GAP + 120, points };
}

const segment = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  `M${a.x} ${a.y} C${a.x} ${a.y + GAP * 0.55} ${b.x} ${b.y - GAP * 0.55} ${b.x} ${b.y}`;

export const sceneName = (day: string) => t(`daily.scene.${sceneOf(day)}` as MessageKey);
export const sceneSky = (day: string) => SCENES[sceneOf(day)].sky;

export function goalText(stop: Stop): string {
  if (stop.game === LESSON) return t("daily.goal.lesson");
  const goal = stop.count === 1 ? t("daily.goal.one") : t("daily.goal.many", { n: stop.count });
  return stop.count > 1 && stop.done > 0 && !stopDone(stop) ? `${goal} · ${stop.done}/${stop.count}` : goal;
}

/** Where the child is: the first stop not reached yet; the chest (index = stops) when all are. */
export function hereOf(path: DayPath): number {
  const i = path.stops.findIndex((s) => !stopDone(s));
  return i < 0 ? path.stops.length : i;
}

const hrefOf = (stop: Stop) => (stop.game === LESSON ? "/learn" : stop.game ? GAMES.find((g) => g.id === stop.game)!.href : "/games");
const nameOf = (stop: Stop) => (stop.game === LESSON ? t("tab.learn") : stop.game ? gameName(stop.game) : t("daily.any"));

/** A stop's picture: its game's tile, an open book for the lesson, a gamepad for any game. */
function StopTile({ stop, icon, className }: { stop: Stop; icon: number; className: string }) {
  if (stop.game === LESSON)
    return (
      <span className={`flex items-center justify-center bg-linear-to-b from-[#3b82f6] to-[#1d4ed8] text-white ${className}`}>
        <BookIcon size={icon} />
      </span>
    );
  if (stop.game) return <GameTile id={stop.game} className={className} />;
  return (
    <span className={`flex items-center justify-center text-ink-soft ${className}`}>
      <GamepadIcon size={icon} />
    </span>
  );
}

export function DailyPathView({ path, past = false }: { path: DayPath; past?: boolean }) {
  const scene = SCENES[sceneOf(path.day)];
  const { height, points } = layoutOf(path);
  const decoRandom = createRandom(daySeed(path.day) ^ 0x5eed);
  const waiting = chestWaiting(path);
  const [opening, setOpening] = useState(false);
  const [unboxing, setUnboxing] = useState(false);
  const here = hereOf(path);
  const spot = points[here];
  // On the inner side of the stop (the road's outer side is the screen's edge); left of the chest.
  const hereX = here === path.stops.length ? spot.x - 94 : spot.x < W / 2 ? spot.x + 80 : spot.x - 80;
  const me = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!past) me.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [here, past]);
  // The chest opens in its own moment (ChestOpening); the stars are given when its lid bursts.
  const open = () => {
    sounds.unlock();
    setUnboxing(true);
  };

  // Beside every bend, on the side the road leaves free.
  const decos: React.ReactNode[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const y = (a.y + b.y) / 2;
    const free = (a.x + b.x) / 2 > W / 2 ? 50 + decoRandom.next() * 30 : W - 50 - decoRandom.next() * 30;
    decos.push(scene.deco(decoRandom, free, y, `m${i}`));
    const away = a.x > W / 2 ? 34 + decoRandom.next() * 20 : W - 34 - decoRandom.next() * 20;
    if (decoRandom.next() > 0.35) decos.push(scene.deco(decoRandom, away, a.y + 6, `s${i}`));
  }

  return (
    <div className="relative w-full overflow-hidden rounded-[28px]" style={{ aspectRatio: `${W} / ${height}` }}>
      <svg viewBox={`0 0 ${W} ${height}`} className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <linearGradient id="daily-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={scene.sky[0]} />
            <stop offset="1" stopColor={scene.sky[1]} />
          </linearGradient>
        </defs>
        <rect width={W} height={height} fill="url(#daily-sky)" />
        {scene.backdrop?.(createRandom(daySeed(path.day) ^ 0xbac), height)}
        {decos}
        {points.slice(0, -1).map((a, i) => (
          <g key={i}>
            <path d={segment(a, points[i + 1])} stroke={scene.edge} strokeWidth={36} fill="none" strokeLinecap="round" />
            <path d={segment(a, points[i + 1])} stroke={scene.road} strokeWidth={28} fill="none" strokeLinecap="round" />
          </g>
        ))}
        {points.slice(0, -1).map((a, i) =>
          stopDone(path.stops[i]) ? (
            <path key={`d${i}`} d={segment(a, points[i + 1])} stroke="#ffd775" strokeWidth={12} fill="none" strokeLinecap="round" />
          ) : (
            <path key={`d${i}`} d={segment(a, points[i + 1])} stroke="#ffffff" strokeOpacity={0.45} strokeWidth={3} strokeDasharray="2 12" fill="none" strokeLinecap="round" />
          ),
        )}
      </svg>

      {path.stops.map((stop, i) => {
        const p = points[i];
        const done = stopDone(stop);
        const place = {
          className: `absolute flex w-33 -translate-x-1/2 -translate-y-9.5 flex-col items-center ${past ? "" : "press"}`,
          style: { left: `${(p.x / W) * 100}%`, top: `${(p.y / height) * 100}%` },
        };
        const inside = (
          <>
            <span className={`relative flex size-19 items-center justify-center rounded-full border-4 bg-tone shadow-lg ${done ? "border-gold" : "border-white/45"}`}>
              <StopTile stop={stop} icon={34} className="size-full rounded-full" />
              {done && (
                <span className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#22c55e] text-white">
                  <CheckIcon size={16} />
                </span>
              )}
            </span>
            <span className="mt-1.5 rounded-xl bg-black/45 px-2.5 py-1 text-center">
              <span className="block text-sm leading-tight font-extrabold">{nameOf(stop)}</span>
              <span className={`block text-xs font-bold ${done ? "text-gold" : "text-white/80"}`}>{goalText(stop)}</span>
            </span>
          </>
        );
        return past ? (
          <div key={i} {...place}>
            {inside}
          </div>
        ) : (
          <Link key={i} href={hrefOf(stop)} {...place}>
            {inside}
          </Link>
        );
      })}

      {!past && (
      <div
        ref={me}
        className="pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
        style={{ left: `${(hereX / W) * 100}%`, top: `${(spot.y / height) * 100}%` }}
      >
        <Explorer day={path.day} className="w-16" />
        <span className="relative mt-1 rounded-full bg-gold px-2 text-xs font-black text-[#5b3a06]">{t("daily.here")}</span>
      </div>
      )}

      {unboxing && (
        <ChestOpening
          stars={CHEST}
          onOpen={() => {
            if (openChest(path.day)) setOpening(true);
          }}
          onClose={() => setUnboxing(false)}
        />
      )}

      {(() => {
        const p = points[points.length - 1];
        return (
          <div
            className="absolute flex w-45 -translate-x-1/2 -translate-y-7.5 flex-col items-center"
            style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / height) * 100}%` }}
          >
            {waiting ? (
              <button type="button" onClick={open} className="press anim-pulse rounded-full" aria-label={t("daily.chestTap", { n: CHEST })}>
                <Chest open={false} size={84} glow />
              </button>
            ) : (
              <span className={opening ? "anim-pop" : undefined}>
                <Chest open={!!path.opened} size={84} />
              </span>
            )}
            <span className="mt-1 rounded-xl bg-black/45 px-2.5 py-1 text-center">
              <span className="block text-sm leading-tight font-extrabold">{t("daily.chest")}</span>
              <span className={`block text-xs font-bold ${waiting || path.opened ? "text-gold" : "text-white/80"}`}>
                {path.opened
                  ? t("daily.chestOpen", { n: CHEST })
                  : waiting
                    ? t("daily.chestTap", { n: CHEST })
                    : t("daily.chestHint", { n: CHEST })}
              </span>
            </span>
          </div>
        );
      })()}
    </div>
  );
}

/** A wooden chest with gold bands; open, its lid up and its stars showing; `glow`, light around it while it waits. */
export function Chest({ open, size, glow = false }: { open: boolean; size: number; glow?: boolean }) {
  return (
    <svg width={size} height={size * 0.86} viewBox="0 0 100 86" aria-hidden>
      {glow && <ellipse cx={50} cy={54} rx={48} ry={32} fill="#ffd775" opacity={0.35} />}
      {open && (
        <g>
          <ellipse cx={50} cy={44} rx={40} ry={26} fill="#ffd775" opacity={0.28} />
          {[
            [34, 30],
            [50, 22],
            [66, 30],
          ].map(([x, y]) => (
            <path
              key={x}
              transform={`translate(${x} ${y}) scale(0.55)`}
              d="M0 -14 L4 -4 L14 -4 L6 3 L9 13 L0 7 L-9 13 L-6 3 L-14 -4 L-4 -4 Z"
              fill="#ffd34d"
              stroke="#b8860b"
              strokeWidth={1.5}
            />
          ))}
        </g>
      )}
      <rect x={14} y={42} width={72} height={38} rx={6} fill="#8b5a2b" stroke="#4a2c12" strokeWidth={3} />
      <rect x={14} y={54} width={72} height={6} fill="#d9a441" />
      <rect x={44} y={50} width={12} height={16} rx={2} fill="#ffd34d" stroke="#8a6416" strokeWidth={2} />
      {open ? (
        <path d="M14 42 L22 14 L78 14 L86 42 Z" fill="#a0692f" stroke="#4a2c12" strokeWidth={3} strokeLinejoin="round" />
      ) : (
        <path d="M14 44 Q14 22 50 22 Q86 22 86 44 Z" fill="#a0692f" stroke="#4a2c12" strokeWidth={3} strokeLinejoin="round" />
      )}
      {!open && <path d="M48 22 L52 22 L52 44 L48 44 Z" fill="#d9a441" />}
    </svg>
  );
}

/** The explorer's costume for a day's scene: the forest one among trees and flowers, the space suit under the stars. */
const COSTUME = ["forest", "classic", "classic", "classic", "space", "forest", "classic"] as const;

/** The explorer of the store images, alive: he breathes, sways and hops now and then over his shadow. */
function Explorer({ day, className }: { day: string; className: string }) {
  return (
    <span className={`pointer-events-none block ${className}`} aria-hidden>
      <span className="relative block">
        <span className="explorer-shadow absolute bottom-[-1%] left-[14%] h-[6%] w-[70%] rounded-[50%] bg-black/40" />
        <span className="explorer-hop block">
          <span className="explorer-sway block">
            <img src={`/home/explorer-${COSTUME[sceneOf(day)]}.webp`} alt="" draggable={false} className="explorer-breathe block w-full select-none" />
          </span>
        </span>
      </span>
    </span>
  );
}

/** The home card's drawing: 360 × 340, the stops down its left two thirds, the explorer in the bottom right corner. */
const HW = 360;
const HH = 340;
const CHEST_AT = { x: 200, y: 298 };
const STOP = 56;

/** The stops zigzag down between two columns (the last one on the left, so the road runs along the bottom to the chest). */
function heroPoints(path: DayPath): { x: number; y: number }[] {
  const r = createRandom(daySeed(path.day) ^ 0x40e);
  const n = path.stops.length;
  const points = path.stops.map((_, i) => ({
    x: ((n - 1 - i) % 2 === 0 ? 50 : 150) + (r.next() - 0.5) * 16,
    y: 120 + (n > 1 ? (i * 140) / (n - 1) : 0),
  }));
  points.push(CHEST_AT);
  return points;
}

const bend = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const dx = (b.x - a.x) * 0.55;
  return `M${a.x} ${a.y} C${a.x + dx} ${a.y} ${b.x - dx} ${b.y} ${b.x} ${b.y}`;
};

const at = (p: { x: number; y: number }) => ({ left: `${(p.x / HW) * 100}%`, top: `${(p.y / HH) * 100}%` });

/**
 * The home page's way in, its biggest thing: the day's scene with its road, the stops on it as large as the games'
 * pictures allow, the chest at the end, and the explorer of the store images standing in front of it, breathing and
 * hopping now and then, saying in a bubble what comes next. The whole card opens the day's path (`/daily`).
 */
export function DailyCard({ path }: { path: DayPath }) {
  const sceneIndex = sceneOf(path.day);
  const scene = SCENES[sceneIndex];
  const reached = path.stops.filter(stopDone).length;
  const waiting = chestWaiting(path);
  const here = hereOf(path);
  const points = heroPoints(path);
  const decoRandom = createRandom(daySeed(path.day) ^ 0x5eed);
  const entry = { x: -24, y: 96 };
  const next = path.stops[here];

  const bubble = path.opened
    ? { label: t("daily.bubble.done"), title: t("daily.bubble.tomorrow"), sub: t("daily.chestOpen", { n: CHEST }) }
    : waiting
      ? { label: t("daily.bubble.allDone"), title: t("daily.chest"), sub: t("daily.chestTap", { n: CHEST }) }
      : { label: t("daily.bubble.next"), title: nameOf(next), sub: goalText(next) };

  return (
    <Link
      href="/daily"
      className="press relative block overflow-hidden rounded-[28px] border-2 border-[#ffd47b] shadow-[0_10px_30px_rgb(2_16_40/0.45)]"
      style={{ aspectRatio: `${HW} / ${HH}` }}
    >
      <svg viewBox={`0 0 ${HW} ${HH}`} className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <linearGradient id="home-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={scene.sky[0]} />
            <stop offset="1" stopColor={scene.sky[1]} />
          </linearGradient>
        </defs>
        <rect width={HW} height={HH} fill="url(#home-sky)" />
        {scene.backdrop?.(createRandom(daySeed(path.day) ^ 0xbac), HH)}
        {scene.deco(decoRandom, 26, 326, "a")}
        {scene.deco(decoRandom, 118, 338, "b")}
        {scene.deco(decoRandom, 212, 214, "c")}
        {[entry, ...points].slice(0, -1).map((a, i, all) => {
          const b = i + 1 < all.length ? all[i + 1] : points[points.length - 1];
          return (
            <g key={i}>
              <path d={bend(a, b)} stroke={scene.edge} strokeWidth={32} fill="none" strokeLinecap="round" />
              <path d={bend(a, b)} stroke={scene.road} strokeWidth={24} fill="none" strokeLinecap="round" />
            </g>
          );
        })}
        {points.slice(0, -1).map((a, i) =>
          stopDone(path.stops[i]) ? (
            <path key={i} d={bend(a, points[i + 1])} stroke="#ffd775" strokeWidth={10} fill="none" strokeLinecap="round" />
          ) : (
            <path key={i} d={bend(a, points[i + 1])} stroke="#ffffff" strokeOpacity={0.5} strokeWidth={3} strokeDasharray="2 11" fill="none" strokeLinecap="round" />
          ),
        )}
      </svg>

      <div className="absolute inset-x-0 top-0 flex items-start gap-3 p-4">
        <div className="min-w-0 flex-1 [text-shadow:0_2px_6px_rgb(0_0_0/0.45)]">
          <p className="text-sm font-bold text-[#ffd47b]">{t("daily.today")}</p>
          <p className="truncate text-[26px] leading-tight font-black">{sceneName(path.day)}</p>
        </div>
        <span className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-xl bg-black/35 px-2.5 py-1 text-sm font-extrabold">
          {t("daily.progress", { done: reached, all: path.stops.length })}
        </span>
      </div>

      {path.stops.map((stop, i) => {
        const done = stopDone(stop);
        return (
          <span key={i} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ ...at(points[i]), width: `${(STOP / HW) * 100}%` }}>
            {i === here && <span className="anim-pulse absolute inset-[-18%] rounded-full bg-[#ffd775]/50" />}
            <span
              className={`relative block aspect-square overflow-hidden rounded-full border-[3px] bg-tone shadow-lg ${
                done ? "border-gold" : i === here ? "border-white" : "border-white/45"
              }`}
            >
              <StopTile stop={stop} icon={22} className="size-full" />
            </span>
            {done && (
              <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-white bg-[#22c55e] text-white">
                <CheckIcon size={14} />
              </span>
            )}
          </span>
        );
      })}

      <span className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ ...at(CHEST_AT), width: "19%" }}>
        <span className={`block w-full [&>svg]:h-auto [&>svg]:w-full ${waiting ? "anim-pulse" : ""}`}>
          <Chest open={!!path.opened} size={68} glow={waiting} />
        </span>
        {!path.opened && (
          <span className="-mt-1 inline-flex items-center gap-0.5 rounded-full bg-black/45 px-2 text-xs font-black text-gold">
            +{CHEST}
            <StarFilledIcon size={12} />
          </span>
        )}
      </span>

      <Explorer day={path.day} className="absolute right-[1%] bottom-[1%] w-[34%]" />

      <span className="explorer-bubble absolute top-[21%] right-[3%] z-20 block max-w-[44%] rounded-2xl bg-white px-3 py-2 text-[#0b2545] shadow-lg">
        <span className="block text-[11px] font-extrabold text-[#2563eb]">{bubble.label}</span>
        <span className="block text-[15px] leading-tight font-black">{bubble.title}</span>
        <span className="block text-xs font-bold text-[#475569]">{bubble.sub}</span>
        <span className="absolute right-[34%] -bottom-1.5 size-3.5 rotate-45 bg-white" />
      </span>
    </Link>
  );
}

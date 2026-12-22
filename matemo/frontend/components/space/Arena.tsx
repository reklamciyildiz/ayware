"use client";

import { useEffect, useRef } from "react";
import { planetById, type SpaceRun } from "@/lib/space/engine";
import {
  advance,
  clampShip,
  emptyFrame,
  fire,
  position,
  SHIP_Y,
  targets as targetsFor,
  type CombatFrame,
  type Target,
} from "@/lib/space/physics";
import { planetImage } from "@/lib/space/text";
import { buzz, sounds } from "@/lib/sound";

/**
 * The firing range, drawn as the Kotlin app's `SpaceCombatArena`: the planet's own backdrop under a dark veil, two
 * layers of stars, the aiming beam, its laser, meteor and ship pictures, the impact picture.
 *
 * Steering is what changed: one finger plays. Touch and slide, the ship follows; lift, it fires; a tap moves and fires
 * at once. A mouse moves it and clicks fire; on a keyboard, arrows and space. (Kotlin: ◀ ▶ and a LAZER button.)
 *
 * Flight runs on `requestAnimationFrame` with refs, outside React; only a hit leaves the arena (`onHit`).
 */
const WHITE = "#f4fbff";
const GOLD = "#ffd784";
const TEAL = "#79f4e9";
const WRONG = "#ff9468";
const SHOT_COOLDOWN_MS = 170;

interface Burst {
  x: number;
  y: number;
  correct: boolean;
  start: number;
}

type Sprites = Record<"ship" | "laser" | "impact" | "meteor_1" | "meteor_2" | "meteor_3" | "meteor_4", HTMLImageElement>;

function load(src: string): HTMLImageElement {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return img;
}

const ready = (img: HTMLImageElement | undefined): img is HTMLImageElement => !!img && img.complete && img.naturalWidth > 0;

/** The meteors of one question: what each carries, left to right, and which is right. */
export interface Meteors {
  labels: string[];
  right: number;
  /** Read aloud by a screen reader: the question. */
  question: string;
}

export function Arena({
  run,
  meteors,
  paused,
  onHit,
}: {
  run: SpaceRun;
  meteors: Meteors;
  paused: boolean;
  /** A laser hit meteor `index`. */
  onHit: (index: number) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shipX = useRef(0.5);
  const frame = useRef<CombatFrame>(emptyFrame());
  const burst = useRef<Burst | null>(null);
  const lastShot = useRef(0);
  const dragging = useRef<number | null>(null);
  const live = useRef({ targets: targetsFor(meteors.labels.length), meteors, run, paused, onHit });

  live.current.meteors = meteors;
  live.current.run = run;
  live.current.paused = paused;
  live.current.onHit = onHit;

  // A new question (or a wrong hit): meteors from the top again, no lasers left in the air.
  useEffect(() => {
    live.current.targets = targetsFor(meteors.labels.length);
    frame.current = emptyFrame();
  }, [run.seed, run.stage, meteors]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctx = canvas.getContext("2d")!;
    const font = getComputedStyle(document.body).fontFamily;
    const sprites = Object.fromEntries(
      (["ship", "laser", "impact", "meteor_1", "meteor_2", "meteor_3", "meteor_4"] as const).map((n) => [n, load(`/space/${n}.webp`)]),
    ) as Sprites;
    const meteors = [sprites.meteor_1, sprites.meteor_2, sprites.meteor_3, sprites.meteor_4];
    const backdrops = new Map<string, HTMLImageElement>();
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);

    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const { paused: isPaused, run: r, meteors: q, targets } = live.current;
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      if (!isPaused && !r.completed) {
        const result = advance(frame.current, dt, targets, r.tier);
        frame.current = result.frame;
        if (result.impact) hit(result.impact, now, q, r);
      }
      draw(now);
      raf = requestAnimationFrame(tick);
    };

    const hit = (target: Target, now: number, q: Meteors, r: SpaceRun) => {
      const p = position(target, frame.current.elapsed, r.tier);
      const correct = target.value === q.right;
      burst.current = { x: p.x, y: p.y, correct, start: now };
      frame.current = emptyFrame();
      if (correct) buzz(18);
      else {
        buzz([30, 40, 30]);
        wrap.animate(
          [
            { transform: "translateX(0)" },
            { transform: "translateX(-7px)" },
            { transform: "translateX(6px)" },
            { transform: "translateX(-3px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 260, easing: "ease-out" },
        );
      }
      live.current.onHit(target.value);
    };

    const draw = (now: number) => {
      const w = width;
      const h = height;
      if (!w || !h) return;
      const { run: r, targets, meteors: m } = live.current;
      const planet = planetById(r.planet)!;
      const t = frame.current.elapsed;

      // The planet's backdrop, covering the arena, under the Kotlin app's veil.
      let backdrop = backdrops.get(r.planet);
      if (!backdrop) backdrops.set(r.planet, (backdrop = load(planetImage(r.planet))));
      ctx.fillStyle = "#070d2c";
      ctx.fillRect(0, 0, w, h);
      if (ready(backdrop)) {
        const scale = Math.max(w / backdrop.naturalWidth, h / backdrop.naturalHeight);
        const bw = backdrop.naturalWidth * scale;
        const bh = backdrop.naturalHeight * scale;
        ctx.drawImage(backdrop, (w - bw) / 2, (h - bh) / 2, bw, bh);
      }
      const veil = ctx.createLinearGradient(0, 0, 0, h);
      veil.addColorStop(0, "rgba(5,17,40,0.6)");
      veil.addColorStop(0.5, "rgba(2,9,35,0.15)");
      veil.addColorStop(1, "rgba(6,7,33,0.52)");
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);

      // Two layers of stars drifting down (Kotlin: the same 65 stars).
      for (let i = 0; i <= 64; i++) {
        const x = (w * ((i * 37 + planet.index * 11) % 101)) / 101;
        const speed = i % 4 === 0 ? 0.047 : 0.023;
        const y = h * ((((i * 59) % 103) / 103 + t * speed) % 1);
        ctx.globalAlpha = 0.23 + (i % 4) * 0.16;
        ctx.fillStyle = WHITE;
        ctx.beginPath();
        ctx.arc(x, y, i % 5 === 0 ? 1.6 : 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const sx = w * shipX.current;
      const sy = h * SHIP_Y;

      // The aiming beam.
      const beam = ctx.createLinearGradient(0, 0, 0, sy);
      beam.addColorStop(0, "rgba(121,244,233,0)");
      beam.addColorStop(1, "rgba(121,244,233,0.2)");
      ctx.fillStyle = beam;
      ctx.fillRect(sx - w * 0.0135, 0, w * 0.027, sy);
      ctx.strokeStyle = "rgba(121,244,233,0.3)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, h * 0.1);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      if (ready(sprites.laser)) {
        const lw = Math.max(6, w * 0.06);
        const lh = Math.max(20, h * 0.13);
        for (const laser of frame.current.lasers) {
          ctx.drawImage(sprites.laser, w * laser.x - lw / 2, h * laser.y - lh / 2, lw, lh);
        }
      }

      const radius = Math.max(26, Math.min(48, w * (targets.length >= 4 ? 0.08 : 0.092)));
      // A long label may use the meteor's lane, on a dark pill.
      const lane = (w / Math.max(targets.length, 1)) * 0.9;
      for (const target of targets) {
        const p = position(target, t, r.tier);
        const x = w * p.x;
        const y = h * p.y;
        // Fade out at the bottom instead of vanishing, before coming back at the top.
        ctx.globalAlpha = p.cycle > 0.9 ? Math.max(0, (1 - p.cycle) / 0.1) : 1;
        const sprite = meteors[(planet.index + target.id) % meteors.length];
        const d = radius * 2.65;
        if (ready(sprite)) ctx.drawImage(sprite, x - d / 2, y - d / 2, d, d);
        // The label as large as fits across the meteor: a digit big, a word or an equation smaller.
        const text = m.labels[target.value] ?? "";
        let size = text.length >= 3 ? radius * 0.68 : radius * 0.95;
        ctx.font = `900 ${size}px ${font}`;
        const room = Math.max(radius * 1.9, lane);
        let wide = ctx.measureText(text).width;
        if (wide > room) {
          size = Math.max(11, (size * room) / wide);
          ctx.font = `900 ${size}px ${font}`;
          wide = ctx.measureText(text).width;
        }
        if (wide > radius * 1.6) {
          ctx.fillStyle = "rgba(7,13,44,0.8)";
          ctx.beginPath();
          ctx.roundRect(x - wide / 2 - 7, y - size * 0.78, wide + 14, size * 1.56, size * 0.6);
          ctx.fill();
        }
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgb(8,12,48)";
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(text, x, y);
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.globalAlpha = 1;
      }

      const b = burst.current;
      if (b) {
        const k = (now - b.start) / 440;
        if (k >= 1) burst.current = null;
        else {
          const cx = w * b.x;
          const cy = h * b.y;
          const dia = w * (0.1 + k * 0.42);
          if (ready(sprites.impact)) {
            ctx.globalAlpha = (1 - k) * 0.95;
            ctx.drawImage(sprites.impact, cx - dia / 2, cy - dia / 2, dia, dia);
          }
          ctx.globalAlpha = (1 - k) * 0.88;
          ctx.strokeStyle = b.correct ? TEAL : WRONG;
          ctx.lineWidth = (1 - k) * 6 + 1;
          ctx.beginPath();
          ctx.arc(cx, cy, w * (0.06 + k * 0.16), 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      // Engines flicker behind the ship.
      const flicker = 0.7 + 0.3 * Math.sin(t * 18);
      ctx.lineCap = "round";
      for (const sign of [-1, 1]) {
        const ex = sx + sign * w * 0.033;
        ctx.strokeStyle = "rgba(121,244,233,0.42)";
        ctx.lineWidth = w * 0.025;
        ctx.beginPath();
        ctx.moveTo(ex, sy + h * 0.025);
        ctx.lineTo(ex, sy + h * (0.1 + flicker * 0.018));
        ctx.stroke();
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = w * 0.011;
        ctx.beginPath();
        ctx.moveTo(ex, sy + h * 0.025);
        ctx.lineTo(ex, sy + h * (0.072 + flicker * 0.018));
        ctx.stroke();
      }
      ctx.lineCap = "butt";
      if (ready(sprites.ship)) {
        const size = Math.min(w * 0.3, h * 0.24);
        ctx.drawImage(sprites.ship, sx - size / 2, sy - size * 0.61, size, size);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  // Keyboard: arrows steer, space or up fires.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (live.current.paused) return;
      if (e.key === "ArrowLeft") shipX.current = clampShip(shipX.current - 0.05);
      else if (e.key === "ArrowRight") shipX.current = clampShip(shipX.current + 0.05);
      else if (e.key === " " || e.key === "ArrowUp") shoot();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function shoot() {
    const { paused: isPaused, run: r } = live.current;
    if (isPaused || r.completed) return;
    const now = performance.now();
    if (now - lastShot.current < SHOT_COOLDOWN_MS) return;
    lastShot.current = now;
    const before = frame.current.lasers.length;
    frame.current = fire(frame.current, shipX.current);
    if (frame.current.lasers.length > before) sounds.laser();
  }

  function steer(clientX: number) {
    const rect = wrapRef.current!.getBoundingClientRect();
    shipX.current = clampShip((clientX - rect.left) / rect.width);
  }

  return (
    <div
      ref={wrapRef}
      className="relative h-full w-full touch-none overflow-hidden select-none"
      onPointerDown={(e) => {
        if (live.current.paused) return;
        sounds.unlock();
        e.currentTarget.setPointerCapture(e.pointerId);
        dragging.current = e.pointerId;
        steer(e.clientX);
      }}
      onPointerMove={(e) => {
        if (live.current.paused) return;
        if (dragging.current === e.pointerId || e.pointerType === "mouse") steer(e.clientX);
      }}
      onPointerUp={(e) => {
        if (dragging.current !== e.pointerId) return;
        dragging.current = null;
        shoot();
      }}
      onPointerCancel={() => {
        dragging.current = null;
      }}
    >
      <canvas
        ref={canvasRef}
        className="block"
        role="img"
        aria-label={`${meteors.question}: ${meteors.labels.join(", ")}`}
      />
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { explorerArt, lottieFile, PLAIN, recolour, recolours, STAGE, type AvatarStyle } from "@/lib/avatar-style";
import { t, type MessageKey } from "@/lib/i18n";

export const avatarName = (id: number) => t(`avatar.${id}.name` as MessageKey);
export const avatarLine = (id: number) => t(`avatar.${id}.line` as MessageKey);

type LottiePlayer = typeof import("lottie-web").default;
let player: Promise<LottiePlayer> | null = null;
const files = new Map<string, Promise<object>>();

/** lottie-web's SVG player, loaded with the first character on screen (no expressions needed). */
function lottie(): Promise<LottiePlayer> {
  player ??= import("lottie-web/build/player/lottie_svg").then((m) => (m.default ?? m) as LottiePlayer);
  return player;
}

/** An animation file, recoloured for a look when it is one; each kept once per page. */
function animation(id: number, look: number): Promise<object> {
  const src = lottieFile(id, look);
  const key = recolours(id, look) ? `${src}#${look}` : src;
  let file = files.get(key);
  if (!file) {
    file = fetch(src)
      .then((r) => r.json())
      .then((data: object) => {
        if (recolours(id, look)) recolour(data, look);
        return data;
      });
    files.set(key, file);
  }
  return file.then((data) => structuredClone(data));
}

/**
 * Where a still character stops in its animation. Kotlin stops at a quarter; some characters are still being drawn
 * there (İşlem Canavarı is a bare square until its plus signs fly in), so the still frame is later, when all are whole.
 */
const STILL = 0.6;

/**
 * The character's own animation (Kotlin's AnimatedAvatarView). Moving where `animate` (the chosen character, the
 * workshop); elsewhere it stands still at `STILL`. The drawn picture shows until the animation is ready.
 */
function LottieArt({ id, look, animate }: { id: number; look: number; animate: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let gone = false;
    let anim: ReturnType<LottiePlayer["loadAnimation"]> | null = null;
    setReady(false);
    Promise.all([lottie(), animation(id, look)])
      .then(([lib, data]) => {
        if (gone || !box.current) return;
        anim = lib.loadAnimation({
          container: box.current,
          renderer: "svg",
          loop: true,
          autoplay: animate,
          animationData: data,
          rendererSettings: { preserveAspectRatio: "xMidYMid meet" },
        });
        anim.addEventListener("DOMLoaded", () => {
          if (!animate && anim) anim.goToAndStop(Math.floor(anim.totalFrames * STILL), true);
          if (!gone) setReady(true);
        });
      })
      .catch(() => {
        // The drawn picture stays.
      });
    return () => {
      gone = true;
      anim?.destroy();
    };
  }, [id, look, animate]);

  return (
    <span className="relative block size-full">
      {!ready && <img src={`/avatars/${id}.svg`} alt="" className="absolute inset-[8%] size-[84%]" />}
      <span ref={box} className={`absolute inset-[4%] block size-[92%] ${ready ? "" : "opacity-0"}`} />
    </span>
  );
}

/**
 * The explorer's drawn costume (a 512 × 768 sprite); a portrait crop when small, the whole body in the workshop. Kotlin
 * crops 16 % from the left and 11.5 % from the top, 69 % × 54 % of the sprite, and fits it in the circle.
 */
function ExplorerArt({ look, fullBody, animate }: { look: number; fullBody: boolean; animate: boolean }) {
  const image = `url(${explorerArt(look)})`;
  return (
    <span className={`flex size-full items-center justify-center ${animate ? "anim-bob" : ""}`}>
      {fullBody ? (
        <span className="block size-full bg-contain bg-center bg-no-repeat" style={{ backgroundImage: image }} />
      ) : (
        <span
          className="block h-full bg-no-repeat"
          style={{
            aspectRatio: `${512 * 0.69} / ${768 * 0.54}`,
            backgroundImage: image,
            backgroundSize: `${100 / 0.69}% ${100 / 0.54}%`,
            backgroundPosition: `${(0.16 / 0.31) * 100}% ${(0.115 / 0.46) * 100}%`,
          }}
        />
      )}
    </span>
  );
}

/** The light star or the gold crown over the head (Kotlin draws them on a canvas over the character). */
function Accessory({ kind }: { kind: number }) {
  if (kind === 1) {
    const points = Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 12 : 5.2;
      return `${50 + Math.cos(a) * r},${18 + Math.sin(a) * r}`;
    }).join(" ");
    return (
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
        <defs>
          <linearGradient id="mm-star" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#60eedd" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="18" r="18" fill="#84fff0" opacity="0.22" />
        <polygon points={points} fill="url(#mm-star)" />
      </svg>
    );
  }
  if (kind === 2) {
    return (
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
        <defs>
          <linearGradient id="mm-crown" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffcf" />
            <stop offset="1" stopColor="#ffb944" />
          </linearGradient>
        </defs>
        <path d="M32 26.5L28 12 40.5 19.5 50 8 60 19.5 72 12 68 26.5z" fill="url(#mm-crown)" />
        <circle cx="50" cy="20" r="2.7" fill="#55e8ff" />
        <circle cx="49.5" cy="19.4" r="1.3" fill="#ffffff" opacity="0.84" />
      </svg>
    );
  }
  return null;
}

/** Seven lights around the stage and, with an effect, a halo; they pulse while the character moves. */
function Lights({ look, effect, animate }: { look: number; effect: number; animate: boolean }) {
  if (look === 0 && effect === 0) return null;
  const light = effect === 2 ? "#ffe09b" : "#b4eeff";
  const pulse = animate && effect !== 0 ? "anim-pulse" : "";
  return (
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
      <g className={pulse} style={{ opacity: effect === 0 ? 0.34 : 0.62 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const a = (i * 2 * Math.PI) / 7;
          return <circle key={i} cx={50 + Math.cos(a) * 37} cy={50 + Math.sin(a) * 37} r={look === 2 ? 2.75 : 1.7} fill={light} />;
        })}
      </g>
      {effect !== 0 && (
        <g opacity="0.65">
          <circle cx="50" cy="50" r="46" fill="none" stroke={light} strokeWidth="2.5" className={pulse} style={{ opacity: 0.62 }} />
        </g>
      )}
    </svg>
  );
}

/**
 * A character in one round frame: the look's colours behind it (Kotlin's Avatar3CharacterStage palette), the lights
 * and halo when chosen, the character (the explorer's drawn costume, the others their animation), the accessory over
 * the head, and at most one rim (`ring`). Kotlin stacked three rims here (card, stage, character circle); one is
 * enough. `id` null is the empty frame before the device's choice is read.
 */
export function CharacterStage({
  id,
  style = PLAIN,
  size,
  ring,
  ringWidth = 2,
  animate = false,
  lottieExplorer = false,
}: {
  id: number | null;
  style?: Pick<AvatarStyle, "look" | "accessory" | "effect">;
  size: number;
  /** The one rim's colour; none when the frame sits in a box of its own. */
  ring?: string;
  ringWidth?: number;
  animate?: boolean;
  /** The workshop's switch: the explorer's animation instead of its drawn costume. */
  lottieExplorer?: boolean;
}) {
  const stage = STAGE[style.look] ?? STAGE[0];
  return (
    <span
      className="relative block shrink-0 overflow-hidden rounded-full"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle, ${stage.palette.join(", ")})`,
        boxShadow: ring ? `inset 0 0 0 ${ringWidth}px ${ring}` : undefined,
      }}
    >
      <Lights look={style.look} effect={style.effect} animate={animate} />
      {id !== null && (
        <span className="absolute inset-[6%]">
          {id === 6 && !lottieExplorer ? (
            <ExplorerArt look={style.look} fullBody={size >= 128} animate={animate} />
          ) : (
            <LottieArt id={id} look={style.look} animate={animate} />
          )}
        </span>
      )}
      <Accessory kind={style.accessory} />
    </span>
  );
}

/** The player's portrait on the home bar and the profile: the character in a gold rim, the grade in a gold badge. */
export function Avatar({
  id,
  style,
  size,
  ring,
  grade,
  animate = false,
}: {
  id: number | null;
  style?: Pick<AvatarStyle, "look" | "accessory" | "effect">;
  size: number;
  ring: number;
  grade?: number | null;
  animate?: boolean;
}) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <CharacterStage id={id} style={style} size={size} ring="#ffd700" ringWidth={ring} animate={animate} />
      {grade != null && (
        <span className="absolute -right-0.5 -bottom-0.5 flex size-4.5 items-center justify-center rounded-full border border-white bg-[#ffd700] text-[10px] font-extrabold text-[#78350f]">
          {grade}
        </span>
      )}
    </span>
  );
}

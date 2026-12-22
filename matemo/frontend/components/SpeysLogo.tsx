"use client";

import { useId } from "react";

/**
 * Speys' app icon (dark tile, orange diamond, orbit): the same as `speys/frontend/public/favicon.svg`, drawing untouched;
 * a copy of the one in Speys Watch, Business and Oyundaş. Only on the "Speys ile giriş" button (`SpeysSignInButton`):
 * every Speys sign-in carries Speys' logo, so it is clear whose account it is.
 */
export default function SpeysLogo({ size, className }: { size: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const g = `speys-g-${id}`;
  const back = `speys-back-${id}`;
  const front = `speys-front-${id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="7.04" fill="#17171b" />
      <svg x="0" y="0" width="32" height="32" viewBox="0 0 180 180">
        <defs>
          <linearGradient id={g} x1="90" y1="20" x2="90" y2="160" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FDAC00" />
            <stop offset="0.55" stopColor="#FB7A01" />
            <stop offset="1" stopColor="#F1490D" />
          </linearGradient>
          <mask id={back} maskUnits="userSpaceOnUse" x="-20" y="-20" width="220" height="220">
            <rect x="-20" y="-20" width="220" height="220" fill="#fff" />
            <path
              d="M77.98 46.87 A17 17 0 0 1 102.02 46.87 L133.13 77.98 A17 17 0 0 1 133.13 102.02 L102.02 133.13 A17 17 0 0 1 77.98 133.13 L46.87 102.02 A17 17 0 0 1 46.87 77.98 Z"
              fill="#000"
            />
          </mask>
          <mask id={front} maskUnits="userSpaceOnUse" x="-20" y="-20" width="220" height="220">
            <rect x="-20" y="-20" width="220" height="220" fill="#fff" />
            <path d="M14 90 A76 16 0 0 0 166 90" transform="rotate(-22 90 90)" fill="none" stroke="#000" strokeWidth="20" />
          </mask>
        </defs>
        <g mask={`url(#${back})`}>
          <ellipse cx="90" cy="90" rx="76" ry="16" transform="rotate(-22 90 90)" fill="none" stroke="#FFD9B8" strokeWidth="12" />
        </g>
        <path
          d="M80.81 49.69 A13 13 0 0 1 99.19 49.69 L130.31 80.81 A13 13 0 0 1 130.31 99.19 L99.19 130.31 A13 13 0 0 1 80.81 130.31 L49.69 99.19 A13 13 0 0 1 49.69 80.81 Z"
          fill={`url(#${g})`}
          mask={`url(#${front})`}
        />
        <path d="M14 90 A76 16 0 0 0 166 90" transform="rotate(-22 90 90)" fill="none" stroke="#FFD9B8" strokeWidth="12" />
      </svg>
    </svg>
  );
}

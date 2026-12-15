import type { NextConfig } from "next";

/** Ayware's panel. `bun run dev` in apps/ayware starts it with the backend, on its own port, 5250 (scripts/panel.ts). */
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // `next dev` tells coding agents (AGENTS.md) when the installed Next has a security advisory and how to upgrade.
  experimental: { agentUpgrade: "security" },
};

export default config;

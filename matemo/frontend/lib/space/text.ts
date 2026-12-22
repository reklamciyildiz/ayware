import { t, type MessageKey } from "../i18n";
import type { Label, Text } from "./content";
import { gameGrade, type PlanetId, type Tier } from "./engine";

export const planetName = (id: PlanetId) => t(`space.planet.${id}` as MessageKey);
/** What a planet asks: the grade's topic (lib/space/content.ts); without a grade, the planet's old line. */
export const planetDetail = (id: PlanetId, grade?: number | null) =>
  grade ? t(`space.topic.${gameGrade(grade)}.${id}` as MessageKey) : t(`space.planetDetail.${id}` as MessageKey);

/** A question's text, its parts (a thing, a colour, an event) said too. */
export function say(text: Text): string {
  const vars = text.vars && Object.fromEntries(Object.entries(text.vars).map(([k, v]) => [k, typeof v === "object" ? say(v) : v]));
  return t(text.key as MessageKey, vars);
}
export const sayLabel = (label: Label) => (typeof label === "string" ? label : say(label));
export const tierName = (tier: Tier) => t(`tier.${tier}` as MessageKey);

/** The Kotlin app's picture of each planet (`space_bg_*_premium.webp`), also the arena's backdrop. */
export const planetImage = (id: PlanetId) => `/space/bg_${id}.webp`;

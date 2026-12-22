"use client";

import { useEffect, useRef } from "react";

/**
 * What the phone's own back does on each screen (Selim, 7 December 2026: "ekle, ama iyi çalışıyor mu ondan emin ol"):
 * the layer on top answers it. A layer is whatever is in front: an open sheet or dialog closes, a running timed game
 * pauses, the chest's moment closes; under them the page's own back button (TopBar, ResultView) goes back as its
 * button does. With no layer at all, `BackHost` takes the back stack (lib/nav.ts), and on the home page leaves the app.
 *
 * The newest layer is on top: a sheet opened over a page registers after it, and a page's own layer (a game's pause)
 * after its TopBar, as a parent's effects run after its children's.
 */
type Layer = { id: number; run: () => void };

const layers: Layer[] = [];
let next = 0;

/** Puts `run` on top while `active`; it comes off when inactive or unmounted. Returns how to take it off. */
export function pushLayer(run: () => void): () => void {
  const layer = { id: next++, run };
  layers.push(layer);
  return () => {
    const i = layers.findIndex((l) => l.id === layer.id);
    if (i !== -1) layers.splice(i, 1);
  };
}

/** The phone's back: the top layer answers it. False when there is none. */
export function backToLayer(): boolean {
  const top = layers[layers.length - 1];
  if (!top) return false;
  top.run();
  return true;
}

/** A component's layer, while `active`. The latest `run` is called, without moving the layer. */
export function useBackLayer(run: () => void, active = true) {
  const ref = useRef(run);
  useEffect(() => {
    ref.current = run;
  });
  useEffect(() => (active ? pushLayer(() => ref.current()) : undefined), [active]);
}

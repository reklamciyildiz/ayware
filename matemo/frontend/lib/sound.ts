"use client";

import { readStored, useStored, writeStored } from "./storage";

/**
 * The Kotlin app's AudioService: its own sound files (`public/sounds`, the `mm2_*` cues) through Web Audio, and the
 * adventure theme looping under the whole app, lowered to about half while a game is being played. Settings as
 * Kotlin's: music on at 28 %, effects on at 76 %, kept in `mm.audio`.
 *
 * Browsers keep audio closed until the first touch; `sounds.unlock()` on that touch opens it and starts the music.
 */
export interface AudioSettings {
  music: boolean;
  effects: boolean;
  musicVolume: number;
  effectsVolume: number;
  vibration: boolean;
}

const KEY = "mm.audio";
export const AUDIO_DEFAULTS: AudioSettings = { music: true, effects: true, musicVolume: 0.28, effectsVolume: 0.76, vibration: true };

function clean(value: unknown): AudioSettings {
  const v = (value && typeof value === "object" ? value : {}) as Partial<AudioSettings>;
  const level = (n: unknown, d: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : d);
  return {
    music: typeof v.music === "boolean" ? v.music : AUDIO_DEFAULTS.music,
    effects: typeof v.effects === "boolean" ? v.effects : AUDIO_DEFAULTS.effects,
    musicVolume: level(v.musicVolume, AUDIO_DEFAULTS.musicVolume),
    effectsVolume: level(v.effectsVolume, AUDIO_DEFAULTS.effectsVolume),
    vibration: typeof v.vibration === "boolean" ? v.vibration : AUDIO_DEFAULTS.vibration,
  };
}

export const readAudio = () => clean(readStored<unknown>(KEY, null));

export function useAudio(): AudioSettings {
  return clean(useStored<unknown>(KEY, null));
}

export function setAudio(change: Partial<AudioSettings>) {
  writeStored(KEY, { ...readAudio(), ...change });
  music.refresh();
}

type Cue = "correct" | "wrong" | "success" | "failure" | "level" | "quest" | "coin" | "combo" | "ui" | "pop" | "whoosh" | "laser" | "impact";
const CUES: Cue[] = ["correct", "wrong", "success", "failure", "level", "quest", "coin", "combo", "ui", "pop", "whoosh", "laser", "impact"];

let context: AudioContext | null = null;
const buffers = new Map<Cue, Promise<AudioBuffer | null>>();

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

function sample(ctx: AudioContext, cue: Cue): Promise<AudioBuffer | null> {
  let buffer = buffers.get(cue);
  if (!buffer) {
    buffer = fetch(`/sounds/${cue}.wav`)
      .then((r) => r.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => null);
    buffers.set(cue, buffer);
  }
  return buffer;
}

/** Kotlin's playCue: an effect at the effects level, the music ducked under it for a moment. */
function play(cue: Cue) {
  const settings = readAudio();
  if (!settings.effects || settings.effectsVolume <= 0) return;
  const ctx = audio();
  if (!ctx) return;
  void sample(ctx, cue).then((buffer) => {
    if (!buffer) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = settings.effectsVolume;
    source.connect(gain).connect(ctx.destination);
    source.start();
    music.duck(buffer.duration);
  });
}

/** The adventure theme: one looping element for the whole app, at the music level, half that during a game. */
const music = (() => {
  let element: HTMLAudioElement | null = null;
  let gameplay = false;
  let ducked = false;
  let narrating = false;
  let duckTimer: ReturnType<typeof setTimeout> | undefined;

  const level = () => {
    const s = readAudio();
    return s.music ? s.musicVolume * (gameplay ? 0.53 : 1) * (ducked ? 0.45 : 1) * (narrating ? 0.24 : 1) : 0;
  };

  const refresh = () => {
    if (!element) return;
    element.volume = level();
    const s = readAudio();
    if (s.music && document.visibilityState === "visible") void element.play().catch(() => undefined);
    else element.pause();
  };

  return {
    start() {
      if (typeof window === "undefined" || element) return refresh();
      element = new Audio("/sounds/theme.m4a");
      element.loop = true;
      document.addEventListener("visibilitychange", refresh);
      refresh();
    },
    refresh,
    setNarrating(on: boolean) {
      narrating = on;
      refresh();
    },
    setGameplay(on: boolean) {
      gameplay = on;
      refresh();
    },
    duck(seconds: number) {
      ducked = true;
      refresh();
      clearTimeout(duckTimer);
      duckTimer = setTimeout(() => {
        ducked = false;
        refresh();
      }, Math.min(2500, seconds * 1000));
    },
  };
})();

export const setGameplay = (on: boolean) => music.setGameplay(on);

/** The theme lowered to a quarter while a lesson is read aloud (Kotlin's onLessonNarrationChanged). */
export const setNarrating = (on: boolean) => music.setNarrating(on);

/** Kotlin's narrator speaks only while the sound effects are on and audible. */
export const narrationAllowed = (s: AudioSettings) => s.effects && s.effectsVolume > 0;

export const sounds = {
  /** Opens audio on the first touch: loads the effects, starts the music. */
  unlock() {
    const ctx = audio();
    if (ctx) for (const cue of CUES) void sample(ctx, cue);
    music.start();
  },
  correct: () => play("correct"),
  wrong: () => play("wrong"),
  /** Kotlin's playVictorySound is its success cue. */
  victory: () => play("success"),
  failure: () => play("failure"),
  level: () => play("level"),
  quest: () => play("quest"),
  coin: () => play("coin"),
  combo: () => play("combo"),
  tap: () => play("ui"),
  pop: () => play("pop"),
  whoosh: () => play("whoosh"),
  laser: () => play("laser"),
  impact: () => play("impact"),
  /** Settings' "listen" button: correct, wrong, level, quest, spaced as Kotlin's playSoundTest. */
  test() {
    play("correct");
    setTimeout(() => play("wrong"), 600);
    setTimeout(() => play("level"), 1200);
    setTimeout(() => play("quest"), 2700);
  },
};

/** A short buzz where the device has one (Android), unless turned off in the settings. */
export function buzz(pattern: number | number[]) {
  if (!readAudio().vibration) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // No vibration here.
  }
}

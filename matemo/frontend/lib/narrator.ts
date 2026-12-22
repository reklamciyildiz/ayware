"use client";

import { Capacitor } from "@capacitor/core";
import { useEffect, useSyncExternalStore } from "react";
import { pickVoice, toSpeech } from "./learn/speech";
import { narrationAllowed, readAudio, setNarrating } from "./sound";

/**
 * Lessons read aloud in Turkish (Kotlin's LessonNarrator): the device's own offline Turkish voice, the text first made
 * speakable (`lib/learn/speech.ts`). In the phone app through @capacitor-community/text-to-speech (Android's
 * TextToSpeech, as Kotlin), on the web through the browser's speechSynthesis; the Android WebView has no reliable
 * speechSynthesis, so the plugin is loaded only there. No cloud voice: without an offline Turkish voice there is no
 * narration and no button. It speaks only while the sound effects are on, lowers the music meanwhile and stops when
 * the app goes to the background. Free, as in Kotlin. (Selim, 7 December 2026.)
 */
export interface NarratorState {
  /** The device's voices have been looked at. */
  ready: boolean;
  /** An offline Turkish voice is there. */
  available: boolean;
  speaking: boolean;
}

const SERVER: NarratorState = { ready: false, available: false, speaking: false };
let state: NarratorState = SERVER;
const listeners = new Set<() => void>();
/** The plugin's voice index on the phone, the browser's voice on the web. */
let voice: { index: number } | { web: SpeechSynthesisVoice } | null = null;
let probing: Promise<void> | null = null;
/** Only the latest request may end the speaking state: a stopped one reports late, or never. */
let serial = 0;

const plugin = () => import("@capacitor-community/text-to-speech");
const onPhone = () => Capacitor.isNativePlatform();

function set(change: Partial<NarratorState>) {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}

/** The browser lists its voices late (after `voiceschanged`), sometimes never: wait a little. */
function webVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener("voiceschanged", done);
      resolve(synth.getVoices());
    };
    synth.addEventListener("voiceschanged", done);
    window.setTimeout(done, 1500);
  });
}

async function findVoice(): Promise<void> {
  try {
    if (onPhone()) {
      const { TextToSpeech } = await plugin();
      // Android's engine starts on its own time; until it has, the plugin lists nothing (or fails). Ask a few times.
      for (let attempt = 0; attempt < 4 && !voice; attempt++) {
        if (attempt > 0) await new Promise((r) => window.setTimeout(r, 700));
        const voices = await TextToSpeech.getSupportedVoices().then(
          (r) => r.voices,
          () => [],
        );
        const index = pickVoice(voices);
        if (index >= 0) voice = { index };
      }
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const voices = await webVoices();
      const index = pickVoice(voices);
      voice = index >= 0 ? { web: voices[index] } : null;
    }
  } catch {
    voice = null;
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") stopSpeaking();
  });
  set({ ready: true, available: voice !== null });
}

function probe() {
  probing ??= findVoice();
  return probing;
}

/** Whether this text can be read now: a voice, the effects on, something to say. */
export function canSpeak(text: string): boolean {
  return state.available && narrationAllowed(readAudio()) && text.trim() !== "";
}

/** Reads the text, cutting off whatever was being read. */
export function speak(text: string) {
  if (!canSpeak(text) || !voice) return;
  const spoken = toSpeech(text.slice(0, 1200));
  const id = ++serial;
  const end = () => {
    if (id !== serial) return;
    set({ speaking: false });
    setNarrating(false);
  };
  set({ speaking: true });
  setNarrating(true);
  if ("index" in voice) {
    const index = voice.index;
    void plugin()
      .then(({ TextToSpeech, QueueStrategy }) =>
        TextToSpeech.speak({ text: spoken, lang: "tr-TR", rate: 0.96, pitch: 1, volume: 1, voice: index, queueStrategy: QueueStrategy.Flush }),
      )
      .then(end, end);
  } else {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.voice = voice.web;
    utterance.lang = voice.web.lang;
    // A natural pace for maths read aloud (Kotlin's 0.96).
    utterance.rate = 0.96;
    utterance.onend = end;
    utterance.onerror = end;
    synth.speak(utterance);
  }
}

export function stopSpeaking() {
  serial++;
  if (state.speaking) {
    set({ speaking: false });
    setNarrating(false);
  }
  if (!voice) return;
  if ("index" in voice) void plugin().then(({ TextToSpeech }) => TextToSpeech.stop()).catch(() => undefined);
  else window.speechSynthesis.cancel();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The narrator's state; the first page that asks makes it look for a voice. */
export function useNarrator(): NarratorState {
  useEffect(() => {
    void probe();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER,
  );
}

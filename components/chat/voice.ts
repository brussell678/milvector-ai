"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { chooseVoice, DEFAULT_VOICE, parseVoiceSettings, type VoiceSettings } from "@/lib/chat/voice";

// The browser side of the interviewer's voice and the member's spoken answers
// (lib/chat/voice.ts holds the pure parts). Speech in: the browser's own
// speech recognition, which turns the voice into text. Speech out: the
// device's voices.

const SETTINGS_KEY = "mv.voice.v1";
const NONE: SpeechSynthesisVoice[] = [];

const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

// Voices arrive after the page loads on most browsers (voiceschanged).
let voices: SpeechSynthesisVoice[] = NONE;
function readVoices() {
  if (!canSpeak()) return NONE;
  const now = window.speechSynthesis.getVoices();
  if (now.length !== voices.length || now.some((v, i) => v.voiceURI !== voices[i]?.voiceURI)) voices = now;
  return voices;
}
function subscribeVoices(onChange: () => void) {
  if (!canSpeak()) return () => {};
  const handler = () => {
    readVoices();
    onChange();
  };
  window.speechSynthesis.addEventListener("voiceschanged", handler);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", handler);
}

/** The voices this device offers, as they arrive. */
export function useVoices(): SpeechSynthesisVoice[] {
  return useSyncExternalStore(subscribeVoices, readVoices, () => NONE);
}

/** The member's voice choice, kept on this device. */
export function useVoiceSettings(): [VoiceSettings, (next: VoiceSettings) => void] {
  const [settings, setSettings] = useState<VoiceSettings>(() => {
    try {
      return parseVoiceSettings(window.localStorage.getItem(SETTINGS_KEY));
    } catch {
      return DEFAULT_VOICE;
    }
  });
  const save = useCallback((next: VoiceSettings) => {
    setSettings(next);
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Private browsing: the choice lasts this visit.
    }
  }, []);
  return [settings, save];
}

/** Read text aloud in the member's chosen voice, cutting off anything still speaking. */
export function speak(text: string, settings: VoiceSettings) {
  if (!canSpeak() || !text.trim()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = chooseVoice(readVoices(), settings.voiceURI, navigator.language || "en-US");
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }
  utterance.rate = settings.rate;
  synth.speak(utterance);
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

/**
 * Phones only let a page speak after a tap. Called inside the tap that starts
 * the mock interview, so the first question, which arrives later, is heard.
 */
export function unlockSpeech() {
  if (!canSpeak()) return;
  const silent = new SpeechSynthesisUtterance(" ");
  silent.volume = 0;
  window.speechSynthesis.speak(silent);
}

export const speechOut = canSpeak;

// Browser speech recognition is not in the standard DOM typings.
export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionCtor = new () => Recognition;

export function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

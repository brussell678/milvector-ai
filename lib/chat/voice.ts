// The interviewer's voice in the mock interview (docs/AI_TOOLS_PRD.md Q2,
// Phase 6a). First option, free: the voices the member's own phone or
// computer offers, chosen well. Many now ship natural voices ("Natural",
// "Enhanced", "Premium"), but the browser's default is often a robotic one,
// so the best English voice is picked first and the member can change it.
// Pure pieces here; the browser calls are in components/chat/voice.ts.

export type VoiceLike = { name: string; lang: string; voiceURI: string; localService?: boolean; default?: boolean };

export type VoiceSettings = { voiceURI: string | null; rate: number; autoRead: boolean };
export const DEFAULT_VOICE: VoiceSettings = { voiceURI: null, rate: 1, autoRead: true };
export const VOICE_RATES = [
  { rate: 0.85, label: "Slower" },
  { rate: 1, label: "Normal" },
  { rate: 1.15, label: "Faster" },
] as const;

export const VOICE_SAMPLE = "Tell me about a time you led a team through a hard change, and what you would do differently.";

// macOS joke voices: never offered.
const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|junior|ralph|fred|kathy)\b/i;
const NATURAL = /natural|neural|enhanced|premium|online/i;

const norm = (lang: string) => lang.replace("_", "-").toLowerCase();

/** How good a voice is likely to sound for this member; below zero is never offered. */
export function voiceScore(voice: VoiceLike, lang = "en-US"): number {
  const want = norm(lang);
  const have = norm(voice.lang);
  if (!have.startsWith("en")) return -1;
  if (NOVELTY.test(voice.name)) return -1;
  let score = 10;
  if (have === want) score += 40;
  else if (have.split("-")[0] === want.split("-")[0]) score += 20;
  if (NATURAL.test(voice.name)) score += 30;
  if (/google/i.test(voice.name)) score += 15;
  if (voice.default) score += 5;
  return score;
}

/** English voices, the likely best first; others are left out. */
export function rankVoices<T extends VoiceLike>(voices: readonly T[], lang = "en-US"): T[] {
  return voices
    .map((voice, i) => ({ voice, i, score: voiceScore(voice, lang) }))
    .filter((v) => v.score >= 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((v) => v.voice);
}

/** The voice to use: the member's choice if this device still has it, else the best. */
export function chooseVoice<T extends VoiceLike>(voices: readonly T[], voiceURI: string | null, lang = "en-US"): T | null {
  const ranked = rankVoices(voices, lang);
  return (voiceURI ? ranked.find((v) => v.voiceURI === voiceURI) : undefined) ?? ranked[0] ?? null;
}

/** "Aria (Natural), US": the name without the vendor's prefix, and the accent. */
export function voiceLabel(voice: VoiceLike): string {
  const name = voice.name
    .replace(/^(Microsoft|Google|Apple)\s+/i, "")
    .replace(/\s+-\s+English.*$/i, "")
    .replace(/\s+Online\s+\(Natural\)/i, " (Natural)")
    .trim();
  const region = norm(voice.lang).split("-")[1]?.toUpperCase();
  const accent = region ? ({ US: "US", GB: "UK", AU: "Australia", IN: "India", IE: "Ireland", ZA: "South Africa", CA: "Canada", NZ: "New Zealand" } as Record<string, string>)[region] ?? region : "";
  return accent && !name.toLowerCase().includes(accent.toLowerCase()) ? `${name}, ${accent}` : name;
}

/** A stored value back to settings, anything odd to the default. */
export function parseVoiceSettings(raw: string | null): VoiceSettings {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<VoiceSettings>) : null;
    if (!value || typeof value !== "object") return DEFAULT_VOICE;
    const rate = VOICE_RATES.some((r) => r.rate === value.rate) ? (value.rate as number) : DEFAULT_VOICE.rate;
    return { voiceURI: typeof value.voiceURI === "string" && value.voiceURI ? value.voiceURI : null, rate, autoRead: value.autoRead !== false };
  } catch {
    return DEFAULT_VOICE;
  }
}

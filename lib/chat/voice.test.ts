import { describe, expect, it } from "vitest";
import { chooseVoice, DEFAULT_VOICE, parseVoiceSettings, rankVoices, voiceLabel, type VoiceLike } from "@/lib/chat/voice";

const v = (name: string, lang: string, extra: Partial<VoiceLike> = {}): VoiceLike => ({ name, lang, voiceURI: name, ...extra });

// What a Windows Edge, a Mac, and an Android phone list, in part.
const voices = [
  v("Microsoft David - English (United States)", "en-US", { default: true }),
  v("Microsoft Aria Online (Natural) - English (United States)", "en-US"),
  v("Microsoft Sonia Online (Natural) - English (United Kingdom)", "en-GB"),
  v("Zarvox", "en-US"),
  v("Bad News", "en-US"),
  v("Google US English", "en-US"),
  v("Samantha (Enhanced)", "en_US"),
  v("Thomas", "fr-FR"),
  v("Google Deutsch", "de-DE"),
];

describe("the interviewer's voice", () => {
  it("puts natural US voices first for a US member, and never offers joke or non-English voices", () => {
    const ranked = rankVoices(voices, "en-US").map((x) => x.name);
    expect(ranked[0]).toBe("Microsoft Aria Online (Natural) - English (United States)");
    expect(ranked.indexOf("Samantha (Enhanced)")).toBeLessThan(ranked.indexOf("Microsoft David - English (United States)"));
    expect(ranked.indexOf("Google US English")).toBeLessThan(ranked.indexOf("Microsoft David - English (United States)"));
    expect(ranked).not.toContain("Zarvox");
    expect(ranked).not.toContain("Bad News");
    expect(ranked).not.toContain("Thomas");
    expect(ranked).not.toContain("Google Deutsch");
  });

  it("puts the member's own accent first", () => {
    expect(rankVoices(voices, "en-GB")[0].name).toBe("Microsoft Sonia Online (Natural) - English (United Kingdom)");
  });

  it("keeps the member's choice while the device has it, else the best", () => {
    expect(chooseVoice(voices, "Google US English")?.name).toBe("Google US English");
    expect(chooseVoice(voices, "Gone")?.name).toBe("Microsoft Aria Online (Natural) - English (United States)");
    expect(chooseVoice(voices, "Zarvox")?.name).toBe("Microsoft Aria Online (Natural) - English (United States)");
    expect(chooseVoice([], null)).toBeNull();
  });

  it("names a voice without the vendor", () => {
    expect(voiceLabel(voices[1])).toBe("Aria (Natural), US");
    expect(voiceLabel(voices[2])).toBe("Sonia (Natural), UK");
    expect(voiceLabel(voices[5])).toBe("US English");
    expect(voiceLabel(voices[6])).toBe("Samantha (Enhanced), US");
  });

  it("reads stored settings, anything odd back to the default", () => {
    expect(parseVoiceSettings(null)).toEqual(DEFAULT_VOICE);
    expect(parseVoiceSettings("not json")).toEqual(DEFAULT_VOICE);
    expect(parseVoiceSettings(JSON.stringify({ voiceURI: "x", rate: 1.15, autoRead: false }))).toEqual({ voiceURI: "x", rate: 1.15, autoRead: false });
    expect(parseVoiceSettings(JSON.stringify({ rate: 9 }))).toEqual(DEFAULT_VOICE);
  });
});

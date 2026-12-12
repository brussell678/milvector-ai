import { describe, expect, it } from "vitest";
import {
  EMPTY_LINKEDIN,
  IMAGE_FRESH_MS,
  imageFresh,
  bannerDownloadHref,
  bannerFileName,
  industriesFor,
  linkedinContext,
  linkedinSuggestions,
  normalizeCareer,
  normalizeProfile,
  normalizeScore,
  otherRoles,
  profileText,
  splitLines,
  stateFromVersion,
  targetFor,
  targetReady,
  versionName,
  type LinkedinCareer,
  type LinkedinProfile,
  type LinkedinState,
  type SavedVersion,
} from "@/lib/chat/linkedin";
import { linkedinTranscript } from "@/lib/chat/linkedin-transcript";
import { LinkedinContextSchema } from "@/lib/chat/schemas";
import { TRANSCRIPT_LIMITS } from "@/lib/chat/transcript";
import { promptChatSystem } from "@/lib/llm/prompts-chat";

const career: LinkedinCareer = {
  suggested_roles: [
    { title: "Operations Manager", why_fit: "Ran maintenance for a battalion.", target_industries: ["Logistics", "Manufacturing"], seniority: "Mid" },
    { title: "Program Manager", why_fit: "Managed a $2M budget.", target_industries: ["Defense", "logistics"], seniority: "Senior" },
    { title: "Fleet Manager", why_fit: "Kept 60 vehicles ready.", target_industries: [], seniority: "Mid" },
  ],
  suggested_industries: ["Defense", "Energy", "Logistics"],
  recommended_seniority: "Mid to senior",
  positioning_advice: ["Lead with readiness."],
  location_strategy: "Remote first.",
};

const profile: LinkedinProfile = {
  headlines: ["Operations Leader | Maintenance | Logistics", "Operations Manager | Readiness"],
  about_versions: ["I keep fleets ready.", "Twenty years of keeping equipment ready."],
  experience: [{ title: "Maintenance Chief, 2d LAR", bullets: ["Led 40 technicians across three shifts", "Raised readiness to 92 percent"] }],
  skills: ["Fleet maintenance", "Logistics"],
  networking_guidance: { connection_targets: ["Recruiters in logistics"], outreach_messages: ["Hi [Name], I am a Marine veteran..."], activation_plan: ["Post your story in week one"] },
};

describe("normalizing what the model sent", () => {
  it("drops blanks and junk, and keeps the shape", () => {
    const c = normalizeCareer({ suggested_roles: [{ title: " Ops ", target_industries: ["A", "", null] }, { title: "" }, "x"], suggested_industries: "nope" });
    expect(c.suggested_roles).toEqual([{ title: "Ops", why_fit: "", target_industries: ["A"], seniority: "" }]);
    expect(c.suggested_industries).toEqual([]);
    const p = normalizeProfile({ headlines: ["H", " "], experience: [{ title: "", bullets: [] }, { title: "T", bullets: ["b"] }] });
    expect(p.headlines).toEqual(["H"]);
    expect(p.experience).toEqual([{ title: "T", bullets: ["b"] }]);
    expect(p.networking_guidance).toEqual({ connection_targets: [], outreach_messages: [], activation_plan: [] });
    expect(normalizeScore({ overall_score: 140 }).overall_score).toBe(100);
    expect(normalizeScore(null).overall_score).toBe(0);
  });
});

describe("aiming the profile", () => {
  it("offers the role's own industries first, then the rest, once each", () => {
    expect(industriesFor("Program Manager", career)).toEqual(["Defense", "logistics", "Energy"]);
    expect(industriesFor("Unknown role", career)).toEqual(["Defense", "Energy", "Logistics"]);
    expect(industriesFor("x", null)).toEqual([]);
  });

  it("offers the other matched roles to also be open to", () => {
    expect(otherRoles("operations manager", career)).toEqual(["Program Manager", "Fleet Manager"]);
  });

  it("starts on the role's first industry and needs a role and an industry to build", () => {
    expect(targetFor("Operations Manager", career)).toEqual({ role: "Operations Manager", industry: "Logistics", also: [] });
    expect(targetReady(targetFor("Fleet Manager", career))).toBe(true);
    expect(targetReady({ role: "Ops", industry: " ", also: [] })).toBe(false);
    expect(targetReady(null)).toBe(false);
  });
});

describe("editing in the panel", () => {
  it("reads an edit box one item a line, with bullet marks and blanks dropped", () => {
    expect(splitLines("- One\n\n* Two\n• Three\n2. Four\n  Five  \r\nSix-sigma")).toEqual(["One", "Two", "Three", "Four", "Five", "Six-sigma"]);
  });

  it("copies the whole profile as plain text", () => {
    const text = profileText(profile);
    expect(text).toContain("Headline options\nOperations Leader | Maintenance | Logistics");
    expect(text).toContain("Version 2\nTwenty years of keeping equipment ready.");
    expect(text).toContain("Maintenance Chief, 2d LAR\n- Led 40 technicians across three shifts");
    expect(text).toContain("Skills\nFleet maintenance, Logistics");
    expect(text).not.toMatch(/\n{3,}/);
  });
});

describe("saved versions", () => {
  const version: SavedVersion = {
    id: "3f2a9c1e-8b7d-4e6f-9a5b-1c2d3e4f5a6b",
    versionLabel: null,
    targetRole: "Operations Manager",
    industry: "Logistics",
    locationPref: "Remote",
    analysisContext: { analysis: { positioning_summary: "A maintenance leader." }, careerSuggestions: career },
    careerSuggestions: {},
    generatedProfile: profile,
    profileScore: { overall_score: 81 },
    bannerOutput: {},
    bannerImageUrl: "https://example.com/banner.png",
    createdAt: "2026-12-10T12:00:00Z",
  };

  it("are named by their label, else their role and industry", () => {
    expect(versionName(version)).toBe("Operations Manager, Logistics");
    expect(versionName({ ...version, versionLabel: "Federal PM v1" })).toBe("Federal PM v1");
    expect(versionName({ versionLabel: null, targetRole: null, industry: null })).toBe("Saved LinkedIn profile");
  });

  it("open into the chat with their read, matches, score and banner image", () => {
    const s = stateFromVersion(version, { ...EMPTY_LINKEDIN, tone: "Bold and energetic" }, 1000)!;
    expect(s.profileId).toBe(version.id);
    expect(s.built).toEqual({ role: "Operations Manager", industry: "Logistics", also: [] });
    expect(s.analysis?.positioning_summary).toBe("A maintenance leader.");
    expect(s.career?.suggested_roles).toHaveLength(3);
    expect(s.score?.overall_score).toBe(81);
    expect(s.banner).toBeNull();
    expect(s.image).toEqual({ url: "https://example.com/banner.png", at: 1000 });
    expect(s.tone).toBe("Bold and energetic");
    expect(s.collapsed).toBe(true);
    expect(stateFromVersion({ ...version, generatedProfile: {} }, EMPTY_LINKEDIN)).toBeNull();
  });

  it("download the banner as a file, by the type it was saved as", () => {
    const signed = "https://x.supabase.co/storage/v1/object/sign/linkedin-banners/u/1.png?token=abc";
    expect(bannerDownloadHref(signed)).toBe(`${signed}&download=LinkedIn-banner.png`);
    expect(bannerDownloadHref(`${signed}&download=LinkedIn-banner.png`)).toBe(`${signed}&download=LinkedIn-banner.png`);
    expect(bannerFileName("https://x.supabase.co/storage/v1/object/sign/linkedin-banners/u/1.jpg?token=abc")).toBe("LinkedIn-banner.jpg");
    expect(bannerDownloadHref("https://example.com/b.jpeg")).toBe("https://example.com/b.jpeg?download=LinkedIn-banner.jpg");
    expect(bannerDownloadHref("data:image/png;base64,AAAA")).toBe("data:image/png;base64,AAAA");
    expect(bannerFileName("data:image/jpeg;base64,AAAA")).toBe("LinkedIn-banner.jpg");
  });

  it("sign the banner link again after 50 minutes", () => {
    expect(imageFresh({ url: "u", at: 0 }, IMAGE_FRESH_MS - 1)).toBe(true);
    expect(imageFresh({ url: "u", at: 0 }, IMAGE_FRESH_MS)).toBe(false);
    expect(imageFresh(null)).toBe(false);
  });
});

describe("follow-up questions", () => {
  const state: LinkedinState = {
    ...EMPTY_LINKEDIN,
    location: "Remote",
    analysis: { strengths: ["Readiness"], functional_areas: [], leadership_scope: [], role_families: ["Operations"], skills: ["Maintenance"], civilian_translation_notes: [], positioning_summary: "A maintenance leader." },
    career,
    target: { role: "Operations Manager", industry: "Logistics", also: ["Fleet Manager"] },
    built: { role: "Operations Manager", industry: "Logistics", also: ["Fleet Manager"] },
    profile,
    score: { overall_score: 74, recruiter_readiness: "Close.", strengths: [], improvement_priorities: ["Add a number to the About"], section_scores: [] },
  };

  it("send the target, the read, the matches, the edited profile and the score, and the endpoint takes them", () => {
    const parsed = LinkedinContextSchema.safeParse(linkedinContext(state));
    expect(parsed.success).toBe(true);
    const prompt = promptChatSystem("linkedin_builder", parsed.data!);
    expect(prompt).toContain("THIS TOOL: the LinkedIn Profile Builder");
    expect(prompt).toContain("Never add an employer, a number");
    expect(prompt).toContain("Never name or claim to know a real person");
    expect(prompt).toContain("THE PROFILE IS AIMED AT (data): Operations Manager, in Logistics; also open to Fleet Manager");
    expect(prompt).toContain("1. Operations Manager (Logistics, Manufacturing): Ran maintenance for a battalion.");
    expect(prompt).toContain("  - Led 40 technicians across three shifts");
    expect(prompt).toContain("THE PROFILE'S SCORE (data): 74 of 100. Close.");
    expect(prompt).not.toMatch(/[\u2013\u2014]/);
    expect(promptChatSystem("linkedin_builder", LinkedinContextSchema.parse({}))).toContain("taps Read My Resume");
  });

  it("are capped so a long profile is cut, not refused", () => {
    const big: LinkedinState = {
      ...state,
      career: { ...career, suggested_roles: Array.from({ length: 15 }, (_, i) => ({ ...career.suggested_roles[0], title: `Role ${i}` })) },
      profile: {
        ...profile,
        headlines: Array.from({ length: 12 }, () => "h".repeat(500)),
        about_versions: Array.from({ length: 5 }, () => "a".repeat(5000)),
        experience: Array.from({ length: 14 }, () => ({ title: "t", bullets: Array.from({ length: 12 }, () => "b".repeat(600)) })),
        skills: Array.from({ length: 50 }, () => "s"),
      },
    };
    const context = linkedinContext(big);
    expect(LinkedinContextSchema.safeParse(context).success).toBe(true);
    expect(context.profile!.about).toHaveLength(3);
    expect(context.profile!.experience).toHaveLength(8);
    expect(JSON.stringify(context).length).toBeLessThan(40_000);
  });

  it("suggest questions for where the member is, never one already asked", () => {
    expect(linkedinSuggestions({ hasMatches: false, hasProfile: false, asked: [] })).toEqual([]);
    expect(linkedinSuggestions({ hasMatches: true, hasProfile: false, asked: ["which role fits me best?"] })).toEqual(["What would make me stand out for these roles?"]);
    expect(linkedinSuggestions({ hasMatches: true, hasProfile: true, asked: [] })).toHaveLength(3);
  });
});

describe("the Word file", () => {
  it("writes the conversation, then the profile as edited, its score and the banner prompt", () => {
    const edited: LinkedinState = {
      ...EMPTY_LINKEDIN,
      built: { role: "Operations Manager", industry: "Logistics", also: [] },
      profile: { ...profile, headlines: ["My own headline"], experience: [{ title: "Chief", bullets: Array.from({ length: 150 }, (_, i) => `Bullet ${i + 1}`) }] },
      score: { overall_score: 74, recruiter_readiness: "Close.", strengths: [], improvement_priorities: [], section_scores: [{ section: "Headline", score: 15, max_score: 20, rationale: "Clear.", actions: ["Add a keyword"] }] },
      banner: { banner_prompt: "A clean banner with a fleet of trucks at dawn.", style_notes: [], visual_focus: [] },
    };
    const t = linkedinTranscript(
      [
        { role: "user", text: "Read my resume", action: true },
        { role: "assistant", kind: "result", result: { step: "matches", summary: "A maintenance leader.", roles: career.suggested_roles, seniority: "Mid", location: "" }, inputs: { role: "" } },
        { role: "assistant", kind: "text", text: "Tap a role.", local: true },
        { role: "user", text: "Aim at Operations Manager", action: true },
        { role: "assistant", kind: "result", result: { step: "target", role: "Operations Manager" }, inputs: { role: "Operations Manager" } },
        { role: "assistant", kind: "result", result: { step: "built", role: "Operations Manager", industry: "Logistics" }, inputs: { role: "Operations Manager" } },
        { role: "user", text: "Which headline is strongest?" },
        { role: "assistant", kind: "text", text: "The first one." },
      ],
      edited,
    );
    const text = t.blocks.flatMap((b) => [b.heading ?? "", ...b.lines.map((l) => l.text)]);
    expect(t.inputs).toBe("Aimed at Operations Manager, in Logistics");
    expect(text).toContain("Your career matches");
    expect(text).toContain("Operations Manager: Ran maintenance for a battalion.");
    expect(text).not.toContain("Tap a role.");
    expect(text).toContain("The first one.");
    expect(text).toContain("My own headline");
    expect(text).toContain("Bullet 150");
    expect(text).toContain("Score: 74 of 100");
    expect(text).toContain("Headline: 15 of 20");
    expect(text).toContain("A clean banner with a fleet of trucks at dawn.");
    expect(t.blocks.every((b) => b.lines.length <= TRANSCRIPT_LIMITS.lines)).toBe(true);
  });
});

// The LinkedIn Profile Builder as a chat (docs/AI_TOOLS_PRD.md, Phase 6c).
// The member's resume is read for strengths and career matches; a tap picks
// the role to aim at, and the profile is built for it. The profile is in the
// panel, where every part can be copied and edited; the chat offers a score,
// a banner (a prompt, then an image) and saving to My Files. Pure pieces here,
// shared with the route; the page is components/chat/linkedin-chat.tsx.

export type LinkedinAnalysis = {
  strengths: string[];
  functional_areas: string[];
  leadership_scope: string[];
  role_families: string[];
  skills: string[];
  civilian_translation_notes: string[];
  positioning_summary: string;
};

export type LinkedinRole = { title: string; why_fit: string; target_industries: string[]; seniority: string };

export type LinkedinCareer = {
  suggested_roles: LinkedinRole[];
  suggested_industries: string[];
  recommended_seniority: string;
  positioning_advice: string[];
  location_strategy: string;
};

export type LinkedinExperience = { title: string; bullets: string[] };

export type LinkedinProfile = {
  headlines: string[];
  about_versions: string[];
  experience: LinkedinExperience[];
  skills: string[];
  networking_guidance: { connection_targets: string[]; outreach_messages: string[]; activation_plan: string[] };
};

export type LinkedinScore = {
  overall_score: number;
  recruiter_readiness: string;
  strengths: string[];
  improvement_priorities: string[];
  section_scores: { section: string; score: number; max_score: number; rationale: string; actions: string[] }[];
};

export type LinkedinBanner = { banner_prompt: string; style_notes: string[]; visual_focus: string[] };

// ── Normalizing what the model sent (the route and the page both use these) ──

export function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? "").trim()).filter(Boolean);
}

const str = (value: unknown) => String(value ?? "").trim();
const obj = (value: unknown): Record<string, unknown> => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});

export function normalizeAnalysis(raw: unknown): LinkedinAnalysis {
  const d = obj(raw);
  return {
    strengths: toStringArray(d.strengths),
    functional_areas: toStringArray(d.functional_areas),
    leadership_scope: toStringArray(d.leadership_scope),
    role_families: toStringArray(d.role_families),
    skills: toStringArray(d.skills),
    civilian_translation_notes: toStringArray(d.civilian_translation_notes),
    positioning_summary: str(d.positioning_summary),
  };
}

export function normalizeCareer(raw: unknown): LinkedinCareer {
  const d = obj(raw);
  return {
    suggested_roles: Array.isArray(d.suggested_roles)
      ? d.suggested_roles
          .map((r) => {
            const role = obj(r);
            return { title: str(role.title), why_fit: str(role.why_fit), target_industries: toStringArray(role.target_industries), seniority: str(role.seniority) };
          })
          .filter((role) => role.title)
      : [],
    suggested_industries: toStringArray(d.suggested_industries),
    recommended_seniority: str(d.recommended_seniority),
    positioning_advice: toStringArray(d.positioning_advice),
    location_strategy: str(d.location_strategy),
  };
}

export function normalizeProfile(raw: unknown): LinkedinProfile {
  const d = obj(raw);
  const net = obj(d.networking_guidance);
  return {
    headlines: toStringArray(d.headlines),
    about_versions: toStringArray(d.about_versions),
    experience: Array.isArray(d.experience)
      ? d.experience
          .map((e) => {
            const entry = obj(e);
            return { title: str(entry.title), bullets: toStringArray(entry.bullets) };
          })
          .filter((entry) => entry.title || entry.bullets.length > 0)
      : [],
    skills: toStringArray(d.skills),
    networking_guidance: {
      connection_targets: toStringArray(net.connection_targets),
      outreach_messages: toStringArray(net.outreach_messages),
      activation_plan: toStringArray(net.activation_plan),
    },
  };
}

export function normalizeScore(raw: unknown): LinkedinScore {
  const d = obj(raw);
  return {
    overall_score: Math.max(0, Math.min(100, Number(d.overall_score ?? 0) || 0)),
    recruiter_readiness: str(d.recruiter_readiness),
    strengths: toStringArray(d.strengths),
    improvement_priorities: toStringArray(d.improvement_priorities),
    section_scores: Array.isArray(d.section_scores)
      ? d.section_scores
          .map((s) => {
            const section = obj(s);
            return {
              section: str(section.section),
              score: Math.max(0, Number(section.score ?? 0) || 0),
              max_score: Math.max(1, Number(section.max_score ?? 20) || 20),
              rationale: str(section.rationale),
              actions: toStringArray(section.actions),
            };
          })
          .filter((section) => section.section)
      : [],
  };
}

export function normalizeBanner(raw: unknown): LinkedinBanner {
  const d = obj(raw);
  return { banner_prompt: str(d.banner_prompt), style_notes: toStringArray(d.style_notes), visual_focus: toStringArray(d.visual_focus) };
}

/** Whether a saved JSON column holds anything (saved versions keep {} for "none"). */
export const hasData = (value: unknown) => !!value && typeof value === "object" && Object.keys(value as object).length > 0;

// ── The session ──

// What the profile is aimed at. also: other roles the member is open to.
export type LinkedinTarget = { role: string; industry: string; also: string[] };

export type LinkedinImage = { url: string; at: number };

export type LinkedinState = {
  location: string;
  usePaste: boolean;
  pasted: string;
  collapsed: boolean;
  analysis: LinkedinAnalysis | null;
  career: LinkedinCareer | null;
  // The target being chosen in the chat; built: what the profile was built for.
  target: LinkedinTarget | null;
  built: LinkedinTarget | null;
  profileId: string | null;
  profile: LinkedinProfile | null;
  score: LinkedinScore | null;
  tone: string;
  banner: LinkedinBanner | null;
  image: LinkedinImage | null;
  // The My Files copy, cleared by any edit made after it.
  documentId: string | null;
};

export const DEFAULT_TONE = "professional, confident, modern";
export const TONES = ["Professional, confident, modern", "Bold and energetic", "Calm and trustworthy", "Clean and minimal"];

export const EMPTY_LINKEDIN: LinkedinState = {
  location: "",
  usePaste: false,
  pasted: "",
  collapsed: false,
  analysis: null,
  career: null,
  target: null,
  built: null,
  profileId: null,
  profile: null,
  score: null,
  tone: DEFAULT_TONE,
  banner: null,
  image: null,
  documentId: null,
};

// One card in the conversation.
export type LinkedinStep =
  | { step: "matches"; summary: string; roles: LinkedinRole[]; seniority: string; location: string }
  | { step: "target"; role: string }
  | { step: "built"; role: string; industry: string; loaded?: boolean }
  | { step: "scored"; overall: number; readiness: string; priorities: string[] }
  | { step: "banner"; prompt: string }
  | { step: "image"; prompt: string };

export type LinkedinRun = { role: string };

/** A pasted resume this short is refused by the route. */
export const PASTE_MIN = 100;

/** The industries to offer for a role: its own first, then the overall ones. */
export function industriesFor(role: string, career: LinkedinCareer | null): string[] {
  const match = career?.suggested_roles.find((r) => r.title === role);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of [...(match?.target_industries ?? []), ...(career?.suggested_industries ?? [])]) {
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out.slice(0, 6);
}

/** The other matched roles, to also be open to. */
export function otherRoles(role: string, career: LinkedinCareer | null): string[] {
  return (career?.suggested_roles ?? []).map((r) => r.title).filter((t) => t.toLowerCase() !== role.trim().toLowerCase()).slice(0, 5);
}

/** A target for a tapped role: the role's first industry, nothing else picked. */
export function targetFor(role: string, career: LinkedinCareer | null): LinkedinTarget {
  return { role, industry: industriesFor(role, career)[0] ?? "", also: [] };
}

/** The route needs at least two characters in each. */
export const targetReady = (t: LinkedinTarget | null) => !!t && t.role.trim().length >= 2 && t.industry.trim().length >= 2;

/** Lines of an edit box: one item a line, bullet marks dropped, blanks dropped. */
export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
}

/** The whole profile as plain text, for Copy all. */
export function profileText(profile: LinkedinProfile): string {
  const section = (title: string, lines: string[]) => (lines.length ? [title, ...lines, ""] : []);
  return [
    ...section("Headline options", profile.headlines),
    ...section(
      "About",
      profile.about_versions.flatMap((about, i) => [`Version ${i + 1}`, about, ""]),
    ),
    ...section(
      "Experience",
      profile.experience.flatMap((e) => [e.title, ...e.bullets.map((b) => `- ${b}`), ""]),
    ),
    ...section("Skills", [profile.skills.join(", ")]),
    ...section("People to connect with", profile.networking_guidance.connection_targets.map((t) => `- ${t}`)),
    ...section(
      "Outreach messages",
      profile.networking_guidance.outreach_messages.flatMap((m, i) => [`Message ${i + 1}`, m, ""]),
    ),
    ...section("Your first weeks", profile.networking_guidance.activation_plan.map((t) => `- ${t}`)),
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** A banner link is signed for an hour; past 50 minutes it is fetched again. */
export const IMAGE_FRESH_MS = 50 * 60 * 1000;
export const imageFresh = (image: LinkedinImage | null, now = Date.now()) => !!image && now - image.at < IMAGE_FRESH_MS;

/** The banner's file name, by the type the route saved it as. */
export function bannerFileName(url: string): string {
  const ext = /^data:image\/jpe?g/i.test(url) || /\.jpe?g(?:[?#]|$)/i.test(url) ? "jpg" : "png";
  return `LinkedIn-banner.${ext}`;
}

/**
 * A link that saves the banner instead of opening it. The banner lives on the
 * storage host, where a page's download attribute is ignored, so the signed
 * link asks for it as a download (storage reads download=, which the signature
 * does not cover). A data: link downloads by the attribute alone.
 */
export function bannerDownloadHref(url: string): string {
  if (url.startsWith("data:")) return url;
  const hash = url.indexOf("#");
  const base = hash < 0 ? url : url.slice(0, hash);
  if (/[?&]download=/.test(base)) return base;
  return `${base}${base.includes("?") ? "&" : "?"}download=${encodeURIComponent(bannerFileName(base))}`;
}

export function linkedinSuggestions(args: { hasMatches: boolean; hasProfile: boolean; asked: readonly string[] }): string[] {
  const asked = new Set(args.asked.map((q) => q.toLowerCase()));
  const options = args.hasProfile
    ? ["Which headline is strongest, and why?", "Write a message to a recruiter at a company I like", "What should I post in my first week?"]
    : args.hasMatches
      ? ["Which role fits me best?", "What would make me stand out for these roles?"]
      : [];
  return options.filter((q) => !asked.has(q.toLowerCase()));
}

// ── A version saved by the route (linkedin_profiles) ──

export type SavedVersion = {
  id: string;
  versionLabel: string | null;
  targetRole: string | null;
  industry: string | null;
  locationPref: string | null;
  analysisContext: unknown;
  careerSuggestions: unknown;
  generatedProfile: unknown;
  profileScore: unknown;
  bannerOutput: unknown;
  bannerImageUrl: string | null;
  createdAt: string;
};

/** "Program Manager, Defense" */
export function versionName(v: Pick<SavedVersion, "versionLabel" | "targetRole" | "industry">): string {
  return v.versionLabel?.trim() || [v.targetRole, v.industry].map((s) => s?.trim()).filter(Boolean).join(", ") || "Saved LinkedIn profile";
}

/** A saved version as this chat's state; null when it holds no profile. */
export function stateFromVersion(v: SavedVersion, prev: LinkedinState, now = Date.now()): LinkedinState | null {
  if (!hasData(v.generatedProfile)) return null;
  const context = obj(v.analysisContext);
  const career = hasData(v.careerSuggestions) ? v.careerSuggestions : context.careerSuggestions;
  const built: LinkedinTarget = { role: v.targetRole?.trim() ?? "", industry: v.industry?.trim() ?? "", also: [] };
  return {
    ...prev,
    location: v.locationPref ?? prev.location,
    collapsed: true,
    analysis: hasData(context.analysis) ? normalizeAnalysis(context.analysis) : null,
    career: hasData(career) ? normalizeCareer(career) : null,
    target: built,
    built,
    profileId: v.id,
    profile: normalizeProfile(v.generatedProfile),
    score: hasData(v.profileScore) ? normalizeScore(v.profileScore) : null,
    banner: hasData(v.bannerOutput) ? normalizeBanner(v.bannerOutput) : null,
    image: v.bannerImageUrl ? { url: v.bannerImageUrl, at: now } : null,
    documentId: null,
  };
}

// ── The follow-up chat's context ──

const cut = (s: string, n: number) => s.slice(0, n);
const cutList = (items: readonly string[], count: number, chars: number) => items.slice(0, count).map((s) => cut(s, chars));

export const LINKEDIN_LIMITS = {
  headlines: [6, 300],
  about: [3, 2600],
  experience: 8,
  bullets: [6, 400],
  skills: [30, 80],
  targets: [10, 300],
  messages: [5, 1200],
  plan: [10, 300],
  strengths: [10, 300],
  roles: 10,
} as const;

export type LinkedinChatContext = {
  target: { role: string; industry: string; also: string[] } | null;
  location: string;
  analysis: { summary: string; strengths: string[]; skills: string[]; families: string[] } | null;
  roles: { title: string; why: string; industries: string[] }[];
  profile: {
    headlines: string[];
    about: string[];
    experience: { title: string; bullets: string[] }[];
    skills: string[];
    targets: string[];
    messages: string[];
    plan: string[];
  } | null;
  score: { overall: number; readiness: string; priorities: string[] } | null;
};

export function linkedinContext(state: LinkedinState): LinkedinChatContext {
  const L = LINKEDIN_LIMITS;
  const t = state.built ?? state.target;
  const p = state.profile;
  return {
    target: t ? { role: cut(t.role, 200), industry: cut(t.industry, 200), also: cutList(t.also, 5, 150) } : null,
    location: cut(state.location.trim(), 200),
    analysis: state.analysis
      ? { summary: cut(state.analysis.positioning_summary, 1500), strengths: cutList(state.analysis.strengths, ...L.strengths), skills: cutList(state.analysis.skills, 20, 80), families: cutList(state.analysis.role_families, 8, 120) }
      : null,
    roles: (state.career?.suggested_roles ?? []).slice(0, L.roles).map((r) => ({ title: cut(r.title, 150), why: cut(r.why_fit, 500), industries: cutList(r.target_industries, 4, 80) })),
    profile: p
      ? {
          headlines: cutList(p.headlines, ...L.headlines),
          about: cutList(p.about_versions, ...L.about),
          experience: p.experience.slice(0, L.experience).map((e) => ({ title: cut(e.title, 200), bullets: cutList(e.bullets, ...L.bullets) })),
          skills: cutList(p.skills, ...L.skills),
          targets: cutList(p.networking_guidance.connection_targets, ...L.targets),
          messages: cutList(p.networking_guidance.outreach_messages, ...L.messages),
          plan: cutList(p.networking_guidance.activation_plan, ...L.plan),
        }
      : null,
    score: state.score ? { overall: state.score.overall_score, readiness: cut(state.score.recruiter_readiness, 600), priorities: cutList(state.score.improvement_priorities, 6, 400) } : null,
  };
}

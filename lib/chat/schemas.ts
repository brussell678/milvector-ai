import { z } from "zod";
import { CHAT_MESSAGE_CHARS, CHAT_TURN_CHARS, CHAT_TURNS_SENT } from "@/lib/chat/tools";
import { TRANSCRIPT_LIMITS } from "@/lib/chat/transcript";
import { POSTING_CONTEXT_CHARS } from "@/lib/chat/jd";
import { RESUME_POSTING_CHARS } from "@/lib/chat/resume";
import { SbpAdvisorInputSchema } from "@/lib/validators/advisors";
import { INTERVIEW_POSTING_CHARS } from "@/lib/chat/interview";
import { MASTER_DRAFT_CHARS } from "@/lib/chat/master";
import { LINKEDIN_LIMITS as LI } from "@/lib/chat/linkedin";

// What the chat endpoints accept. Everything here comes from the member's own
// page, so it is checked and capped before it reaches the model or a file.

const text = (max: number) => z.coerce.string().transform((s) => s.slice(0, max));

// The last few turns of the conversation; longer ones are cut, not refused.
export const FollowUpSchema = z.object({
  message: z.string().trim().min(1).max(CHAT_MESSAGE_CHARS),
  turns: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: text(CHAT_TURN_CHARS) }))
    .max(60)
    .default([])
    .transform((turns) => turns.filter((t) => t.content.trim()).slice(-CHAT_TURNS_SENT)),
  context: z.unknown(),
});

export const MosContextSchema = z.object({
  inputs: z.object({
    mos: text(40).default(""),
    billets: z.array(text(120)).max(20).default([]),
    yearsExp: z.number().int().min(0).max(60).nullable().default(null),
    interests: z.array(text(120)).max(20).default([]),
  }),
  result: z
    .object({
      civilian_roles: z
        .array(
          z.object({
            title: text(160),
            match_strength: text(40).optional(),
            why_fit: text(1200).default(""),
            common_industries: z.array(text(80)).max(8).default([]),
            keywords: z.array(text(80)).max(12).default([]),
          }),
        )
        .max(8),
      recommended_certs: z.array(z.object({ name: text(160), why: text(800).default(""), time_to_get: text(80).default("") })).max(8).default([]),
    })
    .nullable()
    .default(null),
});

const textList = (items: number, chars: number) => z.array(text(chars)).max(items).default([]);

export const JdContextSchema = z.object({
  // Both null before any decode.
  posting: z
    .object({
      title: text(200).nullable().default(null),
      company: text(200).nullable().default(null),
      text: text(POSTING_CONTEXT_CHARS),
    })
    .nullable()
    .default(null),
  decode: z.object({
    job_title: text(200).optional(),
    plain_english_summary: text(2000).default(""),
    role_mission_summary: text(2000).default(""),
    role_level_guess: text(40).default(""),
    role_level_confidence: text(20).optional(),
    hard_requirements: textList(30, 400),
    soft_requirements: textList(30, 400),
    implied_expectations: textList(30, 400),
    top_must_have_signals: textList(20, 400),
    ats_keywords_priority: textList(40, 80),
    company_context_signals: textList(20, 400),
    fit_risks: textList(20, 400),
    clarifying_questions: textList(20, 400),
    interview_focus_areas: textList(20, 400),
    likely_interview_questions: textList(30, 400),
  }).nullable().default(null),
  fit: z
    .object({
      recommendation: text(20),
      reason: text(1000).default(""),
      requirements: z
        .array(z.object({ requirement: text(400), type: text(20), assessment: text(20), evidence: textList(8, 600), bridge: text(800).default("") }))
        .max(40),
    })
    .nullable()
    .default(null),
  fitNote: text(400).nullable().default(null),
});

const fitSchema = z
  .object({
    recommendation: text(20),
    reason: text(1000).default(""),
    requirements: z
      .array(z.object({ requirement: text(400), type: text(20), assessment: text(20), evidence: textList(8, 600), bridge: text(800).default("") }))
      .max(40),
  })
  .nullable()
  .default(null);

export const ResumeContextSchema = z.object({
  job: z.object({ title: text(200), company: text(200).default(""), posting: text(RESUME_POSTING_CHARS) }).nullable().default(null),
  fit: fitSchema,
  resume: z
    .object({
      text: text(12000),
      checks: text(400).default(""),
      findings: z.array(z.object({ check: text(200), level: text(10), detail: text(600) })).max(30).default([]),
      gaps: textList(12, 400),
      toCheck: z.number().int().min(0).max(200).default(0),
      checked: z.number().int().min(0).max(200).default(0),
    })
    .nullable()
    .default(null),
});

export const VaContextSchema = z.object({
  asOf: text(40).nullable().default(null),
  conditions: z
    .array(
      z.object({
        input: text(160),
        // The code only: its title and allowed ratings are looked up on the
        // server, never taken from the page.
        code: text(8).default(""),
        rating: z.number().int().min(0).max(100).nullable().default(null),
        side: text(20).default(""),
        analysis: z
          .object({
            low: z.number().nullable().default(null),
            high: z.number().nullable().default(null),
            confidence: text(10).default(""),
            why: text(800).default(""),
            up: text(600).default(""),
            down: text(600).default(""),
            described: textList(12, 400),
            missing: textList(12, 400),
            weak: textList(12, 400),
            strengthen: textList(12, 400),
            checklistOpen: textList(20, 300),
            examPrep: textList(12, 400),
            secondary: textList(10, 200),
          })
          .nullable()
          .default(null),
      }),
    )
    .max(60)
    .default([]),
  combined: z.object({ rating: z.number(), value: z.number(), rated: z.number().int(), steps: textList(70, 200) }).nullable().default(null),
});

// The member's answers without the free-text notes, checked as the tool
// route checks them; the server works the figures out from them itself.
const sbpIntake = SbpAdvisorInputSchema.omit({ notes: true });

export const SbpContextSchema = z.object({
  intake: sbpIntake.nullable().default(null),
  assessment: z
    .object({
      snapshot: text(1500).default(""),
      best_fit_option: text(200).default(""),
      why_it_fits: textList(10, 500),
      main_risks: textList(10, 500),
      strong_alternative: text(600).default(""),
      if_you_value_flexibility_more: text(600).default(""),
      if_you_value_certainty_more: text(600).default(""),
      next_steps: textList(10, 500),
      missing_information: textList(10, 500),
    })
    .nullable()
    .default(null),
  whatIf: sbpIntake.nullable().default(null),
  whatIfLabel: text(300).nullable().default(null),
});

export const TranscriptRequestSchema = z.object({
  mode: z.enum(["download", "save"]),
  title: z.string().trim().min(2).max(120),
  inputs: z.string().max(1000).default(""),
  blocks: z
    .array(
      z.object({
        speaker: z.enum(["you", "milvector"]),
        heading: z.string().max(300).optional(),
        lines: z.array(z.object({ kind: z.enum(["para", "bullet", "label"]), text: z.string().max(TRANSCRIPT_LIMITS.chars) })).max(TRANSCRIPT_LIMITS.lines),
      }),
    )
    .min(1)
    .max(TRANSCRIPT_LIMITS.blocks),
});

// The Interview Strategist (Phase 6a): the job, the role read, the member's
// own answers, the package, the mock interview and the debrief.
export const InterviewContextSchema = z.object({
  job: z.object({ title: text(200), company: text(200).default(""), posting: text(INTERVIEW_POSTING_CHARS) }).nullable().default(null),
  read: z
    .object({ cares: textList(8, 300), competencies: textList(8, 200), format: text(400).default(""), strongest: textList(8, 300), thin: textList(8, 300) })
    .nullable()
    .default(null),
  answers: z.array(z.object({ question: text(300), answer: text(1200) })).max(10).default([]),
  pkg: z
    .object({
      priorities: textList(5, 300),
      selling: textList(6, 300),
      risk: text(400).default(""),
      mitigation: text(600).default(""),
      leadStory: text(800).default(""),
      pitch: text(1500).default(""),
      questions: z.array(z.object({ question: text(300), strong: text(700).default("") })).max(10).default([]),
      askThem: textList(6, 300),
    })
    .nullable()
    .default(null),
  mock: z.array(z.object({ role: z.enum(["interviewer", "candidate"]), text: text(900) })).max(14).default([]),
  review: z
    .object({ scores: z.record(z.string().max(40), z.number().min(0).max(10)).default({}), summary: text(1200).default(""), improvements: textList(5, 400) })
    .nullable()
    .default(null),
});

// The Master Resume Builder (Phase 6b): the draft, its timeline, the
// questions the records left open, and the member's answers.
export const MasterContextSchema = z.object({
  role: text(200).default(""),
  draft: text(MASTER_DRAFT_CHARS).nullable().default(null),
  timeline: z.array(z.object({ role: text(200).default(""), organization: text(200).default(""), dates: text(80).default("") })).max(20).default([]),
  questions: textList(12, 400),
  answers: z.array(z.object({ question: text(400), answer: text(1500) })).max(20).default([]),
});

// The LinkedIn Profile Builder (Phase 6c): the target, the read of the
// resume, the matched roles, the profile as the member has edited it, and its
// score. Capped as linkedinContext caps them.
export const LinkedinContextSchema = z.object({
  target: z.object({ role: text(200).default(""), industry: text(200).default(""), also: textList(5, 150) }).nullable().default(null),
  location: text(200).default(""),
  analysis: z
    .object({ summary: text(1500).default(""), strengths: textList(...LI.strengths), skills: textList(20, 80), families: textList(8, 120) })
    .nullable()
    .default(null),
  roles: z.array(z.object({ title: text(150).default(""), why: text(500).default(""), industries: textList(4, 80) })).max(LI.roles).default([]),
  profile: z
    .object({
      headlines: textList(...LI.headlines),
      about: textList(...LI.about),
      experience: z.array(z.object({ title: text(200).default(""), bullets: textList(...LI.bullets) })).max(LI.experience).default([]),
      skills: textList(...LI.skills),
      targets: textList(...LI.targets),
      messages: textList(...LI.messages),
      plan: textList(...LI.plan),
    })
    .nullable()
    .default(null),
  score: z.object({ overall: z.number().min(0).max(100), readiness: text(600).default(""), priorities: textList(6, 400) }).nullable().default(null),
});

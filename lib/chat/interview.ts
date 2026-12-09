import { jobName } from "@/lib/jobs/status";

// The Interview Strategist as a chat (docs/AI_TOOLS_PRD.md, Phase 6a). The
// member gives the job and the resume they applied with; the tool reads the
// role, asks a few questions one at a time, builds the interview package (in
// the panel), then runs a mock interview in the conversation and writes a
// debrief. Pure pieces here; the page is components/chat/interview-chat.tsx.

export type Prepare = {
  role_analysis?: {
    what_the_hiring_manager_cares_about?: string[];
    top_competencies?: string[];
    likely_interview_format?: string;
    likely_tone?: string;
  };
  resume_read?: { strongest_evidence?: string[]; gaps_or_vague_areas?: string[] };
  clarifying_questions?: { id: string; question: string; why_it_matters: string }[];
};

export type Package = {
  battle_card?: {
    top_three_interviewer_priorities?: string[];
    strongest_selling_points?: string[];
    biggest_risk?: string;
    risk_mitigation?: string;
    lead_story?: string;
    questions_to_ask?: string[];
  };
  attire?: { rank: number; presentation: string; outfit: string; why: string }[];
  elevator_pitch?: string;
  likely_questions?: { question: string; type: string; why_they_ask: string; strong_answer: string; experience_to_lean_on: string }[];
  risk_areas?: { concern: string; how_to_handle: string }[];
  interview_style?: { format?: string; tone?: string; basis?: string };
  first_five_minutes?: string[];
  things_to_research?: string[];
};

export type Turn = { role: "interviewer" | "candidate"; text: string };
export type Feedback = { what_worked?: string; what_to_fix?: string; stronger_version?: string };
export type Review = {
  scores?: Record<string, number>;
  summary?: string;
  top_three_improvements?: string[];
  revised_answers?: { question: string; revised_answer: string }[];
};

export type Attire = "all" | "masculine" | "feminine" | "neutral";

// What the member gave: the job, and the resume they applied with ("master",
// "artifact:<id>" for a resume saved in MilVector, or "paste").
export type InterviewSetup = {
  title: string;
  company: string;
  posting: string;
  link: string;
  jobId: string | null;
  resume: string;
  pasted: string;
  attire: Attire;
};

export const EMPTY_SETUP: InterviewSetup = { title: "", company: "", posting: "", link: "", jobId: null, resume: "master", pasted: "", attire: "all" };

// One card in the conversation.
export type InterviewStep =
  | { step: "read"; prepare: Prepare }
  | { step: "ask"; id: string; question: string; why: string; n: number; total: number }
  | { step: "package"; pkg: Package }
  | { step: "interviewer"; text: string; n: number; total: number }
  | { step: "feedback"; feedback: Feedback }
  | { step: "debrief"; review: Review };

/** The job a card is about. */
export type InterviewJob = { title: string; company: string };

export type Answer = { id: string; question: string; answer: string };
export type Mock = { transcript: Turn[]; done: boolean; total: number };

// Where the session stands, kept with the messages.
export type InterviewState = {
  setup: InterviewSetup;
  collapsed: boolean;
  prepare: Prepare | null;
  answers: Answer[];
  pkg: Package | null;
  mock: Mock | null;
  review: Review | null;
};

export const EMPTY_STATE: InterviewState = { setup: EMPTY_SETUP, collapsed: false, prepare: null, answers: [], pkg: null, mock: null, review: null };

export const SKIP_ONE = "Skip this one";
export const SKIP_REST = "Skip the rest and build my package";
export const END_MOCK = "End here and get my debrief";

export const SCORE_LABELS: Record<string, string> = {
  confidence: "Confidence",
  clarity: "Clarity",
  leadership_presence: "Leadership presence",
  relevance_to_role: "Relevance to the role",
  overall_readiness: "Overall readiness",
};

/** "Operations Manager at Acme" */
export const interviewName = (job: InterviewJob) => jobName({ title: job.title, company: job.company });

/** The clarifying question the member has not answered or skipped yet, else null. */
export function nextQuestion(prepare: Prepare | null, answers: readonly Answer[]): { id: string; question: string; why: string; n: number; total: number } | null {
  const questions = prepare?.clarifying_questions ?? [];
  const done = new Set(answers.map((a) => a.id));
  const at = questions.findIndex((q) => !done.has(q.id));
  if (at < 0) return null;
  const q = questions[at];
  return { id: q.id, question: q.question, why: q.why_it_matters, n: at + 1, total: questions.length };
}

/** What the reply box does now: answer a question, answer the interviewer, or ask a follow-up. */
export function replyMode(state: Pick<InterviewState, "prepare" | "answers" | "pkg" | "mock">): "clarify" | "mock" | "chat" {
  const mock = state.mock;
  if (mock && !mock.done && mock.transcript.at(-1)?.role === "interviewer") return "mock";
  if (state.prepare && !state.pkg && nextQuestion(state.prepare, state.answers)) return "clarify";
  return "chat";
}

/** How many answers the mock interview has. */
export const answeredCount = (mock: Mock | null) => (mock ? mock.transcript.filter((t) => t.role === "candidate").length : 0);

/** "7 of 10 overall": the readiness score, if the debrief gave one. */
export function readinessLine(review: Review | null): string | null {
  const score = review?.scores?.overall_readiness;
  return typeof score === "number" && Number.isFinite(score) ? `${score} of 10 overall` : null;
}

/** The chips under the conversation. */
export function interviewSuggestions(args: { mode: "clarify" | "mock" | "chat"; hasPackage: boolean; hasReview: boolean; answered: number; asked: readonly string[] }): string[] {
  if (args.mode === "clarify") return [SKIP_ONE, SKIP_REST];
  if (args.mode === "mock") return args.answered >= 1 ? [END_MOCK] : [];
  if (!args.hasPackage) return [];
  const asked = new Set(args.asked.map((q) => q.toLowerCase()));
  const pool = args.hasReview
    ? ["How do I fix my weakest answer?", "Give me a stronger opening story", "What should I practice before the real one?"]
    : ["How do I answer my biggest risk?", "Help me shorten my two-minute pitch", "What questions should I ask them?"];
  return pool.filter((q) => !asked.has(q.toLowerCase()));
}

const cut = (text: string | undefined | null, max: number) => (text ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const cutList = (items: readonly (string | undefined)[] | undefined, count: number, max: number) => (items ?? []).flatMap((item) => (item ? [cut(item, max)] : [])).slice(0, count);

export const INTERVIEW_POSTING_CHARS = 8000;

// What a follow-up question sends as context: the job, the role read, the
// member's own answers, the package, the mock interview and the debrief, each cut short.
export type InterviewChatContext = {
  job: { title: string; company: string; posting: string } | null;
  read: { cares: string[]; competencies: string[]; format: string; strongest: string[]; thin: string[] } | null;
  answers: { question: string; answer: string }[];
  pkg: { priorities: string[]; selling: string[]; risk: string; mitigation: string; leadStory: string; pitch: string; questions: { question: string; strong: string }[]; askThem: string[] } | null;
  mock: Turn[];
  review: { scores: Record<string, number>; summary: string; improvements: string[] } | null;
};

export const EMPTY_INTERVIEW_CONTEXT: InterviewChatContext = { job: null, read: null, answers: [], pkg: null, mock: [], review: null };

export function interviewContext(state: InterviewState): InterviewChatContext {
  const { setup, prepare, pkg, mock, review } = state;
  if (!prepare) return EMPTY_INTERVIEW_CONTEXT;
  const scores: Record<string, number> = {};
  for (const [key, value] of Object.entries(review?.scores ?? {})) if (typeof value === "number" && Number.isFinite(value) && key in SCORE_LABELS) scores[key] = value;
  return {
    job: { title: cut(setup.title, 200), company: cut(setup.company, 200), posting: setup.posting.trim().slice(0, INTERVIEW_POSTING_CHARS) },
    read: {
      cares: cutList(prepare.role_analysis?.what_the_hiring_manager_cares_about, 8, 300),
      competencies: cutList(prepare.role_analysis?.top_competencies, 8, 200),
      format: cut([prepare.role_analysis?.likely_interview_format, prepare.role_analysis?.likely_tone].filter(Boolean).join(" "), 400),
      strongest: cutList(prepare.resume_read?.strongest_evidence, 8, 300),
      thin: cutList(prepare.resume_read?.gaps_or_vague_areas, 8, 300),
    },
    answers: state.answers.filter((a) => a.answer.trim()).slice(0, 10).map((a) => ({ question: cut(a.question, 300), answer: cut(a.answer, 1200) })),
    pkg: pkg
      ? {
          priorities: cutList(pkg.battle_card?.top_three_interviewer_priorities, 5, 300),
          selling: cutList(pkg.battle_card?.strongest_selling_points, 6, 300),
          risk: cut(pkg.battle_card?.biggest_risk, 400),
          mitigation: cut(pkg.battle_card?.risk_mitigation, 600),
          leadStory: cut(pkg.battle_card?.lead_story, 800),
          pitch: cut(pkg.elevator_pitch, 1500),
          questions: (pkg.likely_questions ?? []).slice(0, 10).map((q) => ({ question: cut(q.question, 300), strong: cut(q.strong_answer, 700) })),
          askThem: cutList(pkg.battle_card?.questions_to_ask, 6, 300),
        }
      : null,
    mock: (mock?.transcript ?? []).slice(-14).map((t) => ({ role: t.role, text: cut(t.text, 900) })),
    review: review ? { scores, summary: cut(review.summary, 1200), improvements: cutList(review.top_three_improvements, 5, 400) } : null,
  };
}

/** The resume the member chose, said back to them. */
export function resumeLabel(choice: string, artifacts: readonly { id: string; title: string }[], masterName: string | null): string {
  if (choice === "paste") return "the resume you pasted";
  if (choice.startsWith("artifact:")) {
    const found = artifacts.find((a) => a.id === choice.slice(9));
    return found ? found.title : "a resume saved in MilVector";
  }
  return masterName ? `your master resume (${masterName})` : "your master resume";
}

/** Why the setup cannot start yet, or null. */
export function setupProblem(setup: InterviewSetup): string | null {
  if (!setup.posting.trim() && !setup.link.trim()) return "Add the job posting's link, or paste the whole posting.";
  if (setup.posting.trim() && setup.posting.trim().length < 100) return "Paste the full job posting, at least 100 characters.";
  if (setup.posting.trim() && setup.title.trim().length < 2) return "Add the job title.";
  if (setup.resume === "paste" && setup.pasted.trim().length < 100) return "Paste the resume you applied with, at least 100 characters.";
  return null;
}

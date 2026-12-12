// The Master Resume Builder as a chat (docs/AI_TOOLS_PRD.md, Phase 6b). The
// member's records build a master resume draft; the questions the build could
// not answer from the records are asked one at a time, and one tap rebuilds
// the draft with the member's answers added as a source. The draft is in the
// panel, with Download Word and "Use this draft as my master". Pure pieces
// here; the page is components/chat/master-chat.tsx.

export type MasterBuild = {
  artifactId: string;
  master_resume: string;
  validation_questions: string[];
  career_timeline: { role_title: string; organization: string; date_range: string }[];
  fitrepDocsDetected?: number;
  fitrepDocsIncluded?: number;
  fitrepDocsTruncated?: boolean;
  autosaveWarning?: string | null;
};

export type MasterAnswer = { id: string; question: string; answer: string };

// Where the session stands, kept with the messages. round: how many builds.
export type MasterState = { role: string; collapsed: boolean; build: MasterBuild | null; round: number; answers: MasterAnswer[]; chosen: string | null };
export const EMPTY_MASTER: MasterState = { role: "", collapsed: false, build: null, round: 0, answers: [], chosen: null };

// One card in the conversation.
export type MasterStep =
  | { step: "built"; build: MasterBuild; round: number }
  | { step: "ask"; id: string; question: string; n: number; total: number }
  | { step: "rebuild"; answered: number };

export type MasterRun = { role: string };

export const SKIP_ONE = "Skip this one";
export const SKIP_REST = "Skip the rest";

// The records a build reads (the documents table's types).
export type RecordRow = { doc_type: string; text_extracted: boolean };
export type RecordSummary = { fitreps: number; vmet: boolean; jst: boolean; awards: number; linkedin: number };

export function recordSummary(rows: readonly RecordRow[]): RecordSummary {
  const ready = rows.filter((r) => r.text_extracted);
  return {
    fitreps: ready.filter((r) => r.doc_type === "FITREP" || r.doc_type === "EVAL").length,
    vmet: ready.some((r) => r.doc_type === "VMET"),
    jst: ready.some((r) => r.doc_type === "JST"),
    awards: ready.filter((r) => r.doc_type === "AWARD").length,
    linkedin: ready.filter((r) => r.doc_type === "LINKEDIN_PROFILE").length,
  };
}

/** Whether a build has anything to read. */
export const hasRecords = (s: RecordSummary) => s.fitreps > 0 || s.vmet || s.jst || s.awards > 0 || s.linkedin > 0;

/** "Built from 6 of 8 FITREPs and EVALs, your VMET, and your JST." */
export function builtFromLine(build: MasterBuild, records: RecordSummary | null): string {
  const parts: string[] = [];
  const detected = build.fitrepDocsDetected ?? 0;
  const included = build.fitrepDocsIncluded ?? 0;
  if (detected > 0) parts.push(included < detected ? `${included} of ${detected} FITREPs and EVALs (the most recent; the rest did not fit)` : `${detected === 1 ? "your FITREP or EVAL" : `${detected} FITREPs and EVALs`}`);
  if (records?.vmet) parts.push("your VMET");
  if (records?.jst) parts.push("your JST");
  if (records && records.awards > 0) parts.push(records.awards === 1 ? "an award" : `${records.awards} awards`);
  if (records && records.linkedin > 0) parts.push("your LinkedIn profile");
  if (!parts.length) return "Built from your records.";
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")}${parts.length > 2 ? "," : ""} and ${parts.at(-1)}`;
  return `Built from ${list}.`;
}

/** The questions of the newest build, numbered by build so a rebuild's never clash with the first's. */
export function buildQuestions(build: MasterBuild | null, round: number): { id: string; question: string }[] {
  return (build?.validation_questions ?? []).flatMap((q, i) => (q && q.trim() ? [{ id: `r${round}q${i + 1}`, question: q.trim() }] : []));
}

/** The newest build's question still to answer or skip, else null. */
export function nextMasterQuestion(state: Pick<MasterState, "build" | "round" | "answers">): { id: string; question: string; n: number; total: number } | null {
  const questions = buildQuestions(state.build, state.round);
  const done = new Set(state.answers.map((a) => a.id));
  const at = questions.findIndex((q) => !done.has(q.id));
  return at < 0 ? null : { ...questions[at], n: at + 1, total: questions.length };
}

/** Answers with words in them, every build's, newest wording of a question last. */
export const givenAnswers = (answers: readonly MasterAnswer[]) => answers.filter((a) => a.answer.trim());

/** Answers to this build's questions that a rebuild has not used yet. */
export function newAnswers(state: Pick<MasterState, "round" | "answers">): MasterAnswer[] {
  return givenAnswers(state.answers).filter((a) => a.id.startsWith(`r${state.round}q`));
}

export function masterSuggestions(args: { asking: boolean; hasBuild: boolean; asked: readonly string[] }): string[] {
  if (args.asking) return [SKIP_ONE, SKIP_REST];
  if (!args.hasBuild) return [];
  const asked = new Set(args.asked.map((q) => q.toLowerCase()));
  return ["How do I make my summary stronger?", "Which lines need a number?", "What should I fix first in Word?"].filter((q) => !asked.has(q.toLowerCase()));
}

export const MASTER_DRAFT_CHARS = 14000;

export type MasterChatContext = {
  role: string;
  draft: string | null;
  timeline: { role: string; organization: string; dates: string }[];
  questions: string[];
  answers: { question: string; answer: string }[];
};

export function masterContext(state: MasterState): MasterChatContext {
  const build = state.build;
  return {
    role: state.role.trim().slice(0, 200),
    draft: build ? build.master_resume.slice(0, MASTER_DRAFT_CHARS) : null,
    timeline: (build?.career_timeline ?? []).slice(0, 20).map((t) => ({ role: (t.role_title ?? "").slice(0, 200), organization: (t.organization ?? "").slice(0, 200), dates: (t.date_range ?? "").slice(0, 80) })),
    questions: buildQuestions(build, state.round).slice(0, 12).map((q) => q.question.slice(0, 400)),
    answers: givenAnswers(state.answers).slice(-20).map((a) => ({ question: a.question.slice(0, 400), answer: a.answer.slice(0, 1500) })),
  };
}

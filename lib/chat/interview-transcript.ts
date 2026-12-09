import { interviewName, SCORE_LABELS, type InterviewJob, type InterviewStep, type Package, type Prepare, type Review } from "@/lib/chat/interview";
import { textBlocks } from "@/lib/chat/text";
import type { Transcript, TranscriptBlock, TranscriptLine } from "@/lib/chat/transcript";

// The Interview Strategist chat written out for its Word file (Phase 6a): the
// role read, the member's answers, the whole package, the mock interview with
// each piece of feedback, the debrief, and every follow-up answer. Notices and
// the page's own lines are left out.

type Message =
  | { role: "user"; text: string; action?: boolean }
  | { role: "assistant"; kind: "text"; text: string; error?: string; local?: boolean }
  | { role: "assistant"; kind: "result"; result: InterviewStep; inputs: InterviewJob }
  | { role: "assistant"; kind: "notice"; text: string };

function answerLines(text: string): TranscriptLine[] {
  return textBlocks(text).flatMap((block): TranscriptLine[] => (block.kind === "para" ? [{ kind: "para", text: block.text }] : block.items.map((item) => ({ kind: "bullet", text: item }))));
}

const listLines = (title: string, items: readonly (string | undefined)[] | undefined): TranscriptLine[] => {
  const kept = (items ?? []).filter((item): item is string => !!item && !!item.trim());
  return kept.length ? [{ kind: "label", text: title }, ...kept.map((text) => ({ kind: "bullet" as const, text }))] : [];
};
const labeled = (title: string, text: string | undefined): TranscriptLine[] => (text && text.trim() ? [{ kind: "label", text: title }, { kind: "para", text }] : []);

export function readLines(prepare: Prepare): TranscriptLine[] {
  const r = prepare.role_analysis ?? {};
  return [
    ...listLines("What the hiring manager cares about", r.what_the_hiring_manager_cares_about),
    ...listLines("Competencies they screen for", r.top_competencies),
    ...labeled("Likely format (estimate)", [r.likely_interview_format, r.likely_tone].filter(Boolean).join(" ")),
    ...listLines("Your strongest evidence", prepare.resume_read?.strongest_evidence),
    ...listLines("Where your resume is thin for this job", prepare.resume_read?.gaps_or_vague_areas),
  ];
}

export function packageLines(pkg: Package): TranscriptLine[] {
  const card = pkg.battle_card ?? {};
  return [
    ...listLines("Top 3 things the interviewer cares about", card.top_three_interviewer_priorities),
    ...listLines("Your strongest selling points", card.strongest_selling_points),
    ...labeled("Biggest risk", card.biggest_risk),
    ...labeled("How to handle it", card.risk_mitigation),
    ...labeled("Story to lead with", card.lead_story),
    ...listLines("Questions to ask them", card.questions_to_ask),
    ...labeled("Two-minute pitch", pkg.elevator_pitch),
    ...(pkg.likely_questions ?? []).flatMap((q): TranscriptLine[] => [
      { kind: "label", text: q.question },
      ...(q.why_they_ask ? [{ kind: "para" as const, text: `Why they ask: ${q.why_they_ask}` }] : []),
      ...(q.strong_answer ? [{ kind: "para" as const, text: `Strong answer: ${q.strong_answer}` }] : []),
      ...(q.experience_to_lean_on ? [{ kind: "para" as const, text: `Experience to lean on: ${q.experience_to_lean_on}` }] : []),
    ]),
    ...labeled("Likely style (estimate)", [pkg.interview_style?.format, pkg.interview_style?.tone, pkg.interview_style?.basis].filter(Boolean).join(" ")),
    ...listLines("Your first five minutes", pkg.first_five_minutes),
    ...listLines(
      "What to wear, best choice first",
      (pkg.attire ?? []).map((a) => `${a.presentation}: ${a.outfit} ${a.why}`.trim()),
    ),
    ...listLines(
      "Risk areas and how to handle them",
      (pkg.risk_areas ?? []).map((r) => `${r.concern}: ${r.how_to_handle}`),
    ),
    ...listLines("Look these up before you go", pkg.things_to_research),
  ];
}

export function debriefLines(review: Review): TranscriptLine[] {
  const scores = Object.entries(SCORE_LABELS).flatMap(([key, label]) => (typeof review.scores?.[key] === "number" ? [`${label}: ${review.scores[key]} of 10`] : []));
  return [
    ...listLines("Scores (out of 10, this practice only)", scores),
    ...labeled("Summary", review.summary),
    ...listLines("Top 3 improvements", review.top_three_improvements),
    ...(review.revised_answers ?? []).flatMap((r): TranscriptLine[] => [{ kind: "label", text: r.question }, { kind: "para", text: r.revised_answer }]),
  ];
}

function stepBlock(step: InterviewStep, job: InterviewJob): TranscriptBlock | null {
  switch (step.step) {
    case "read":
      return { speaker: "milvector", heading: `The role read: ${interviewName(job)}`, lines: readLines(step.prepare) };
    case "ask":
      return { speaker: "milvector", heading: `Question ${step.n} of ${step.total}`, lines: [{ kind: "para", text: step.question }] };
    case "package":
      return { speaker: "milvector", heading: `Your interview package: ${interviewName(job)}`, lines: packageLines(step.pkg) };
    case "interviewer":
      return { speaker: "milvector", heading: `Interviewer, question ${step.n} of ${step.total}`, lines: [{ kind: "para", text: step.text }] };
    case "feedback": {
      const f = step.feedback;
      const lines: TranscriptLine[] = [...labeled("What worked", f.what_worked), ...labeled("Fix", f.what_to_fix), ...labeled("Stronger version", f.stronger_version)];
      return lines.length ? { speaker: "milvector", heading: "Feedback", lines } : null;
    }
    case "debrief":
      return { speaker: "milvector", heading: "Your debrief", lines: debriefLines(step.review) };
  }
}

export function interviewTranscript(messages: readonly Message[], job: InterviewJob | null): Transcript {
  const blocks: TranscriptBlock[] = [];
  for (const m of messages) {
    if (m.role === "user") {
      const text = m.text.length > 600 && m.action ? `(A job posting, ${m.text.length.toLocaleString("en-US")} characters)` : m.text;
      if (text.trim()) blocks.push({ speaker: "you", lines: [{ kind: "para", text }] });
    } else if (m.kind === "text") {
      if (!m.error && !m.local && m.text.trim()) blocks.push({ speaker: "milvector", lines: answerLines(m.text) });
    } else if (m.kind === "result") {
      const block = stepBlock(m.result, m.inputs);
      if (block) blocks.push(block);
    }
  }
  const name = job && (job.title.trim() || job.company.trim()) ? interviewName(job) : "";
  return { title: name ? `Interview Strategist chat, ${name}` : "Interview Strategist chat", inputs: "", blocks };
}

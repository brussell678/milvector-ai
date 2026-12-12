import type { LinkedinRun, LinkedinState, LinkedinStep } from "@/lib/chat/linkedin";
import { textBlocks } from "@/lib/chat/text";
import type { Transcript, TranscriptBlock, TranscriptLine } from "@/lib/chat/transcript";

// The LinkedIn Profile Builder chat written out for its Word file (Phase 6c):
// the conversation, then the profile as the member has edited it, its score,
// and the banner prompt. The cards in the chat are short, so the profile is
// written once, at the end, in its latest form.

type Message =
  | { role: "user"; text: string; action?: boolean }
  | { role: "assistant"; kind: "text"; text: string; error?: string; local?: boolean }
  | { role: "assistant"; kind: "result"; result: LinkedinStep; inputs: LinkedinRun }
  | { role: "assistant"; kind: "notice"; text: string };

function answerLines(text: string): TranscriptLine[] {
  return textBlocks(text).flatMap((block): TranscriptLine[] => (block.kind === "para" ? [{ kind: "para", text: block.text }] : block.items.map((item) => ({ kind: "bullet", text: item }))));
}

const para = (text: string): TranscriptLine => ({ kind: "para", text });
const bullet = (text: string): TranscriptLine => ({ kind: "bullet", text });
const label = (text: string): TranscriptLine => ({ kind: "label", text });

// A block holds at most 120 lines (TRANSCRIPT_LIMITS).
const PER_BLOCK = 100;

function chunked(heading: string, lines: TranscriptLine[]): TranscriptBlock[] {
  const blocks: TranscriptBlock[] = [];
  for (let i = 0; i < lines.length; i += PER_BLOCK) blocks.push({ speaker: "milvector", ...(i === 0 ? { heading } : {}), lines: lines.slice(i, i + PER_BLOCK) });
  return blocks;
}

function stepBlocks(step: LinkedinStep): TranscriptBlock[] {
  if (step.step === "matches") {
    return chunked("Your career matches", [
      ...(step.summary ? [para(step.summary)] : []),
      ...step.roles.map((r) => bullet(`${r.title}${r.why_fit ? `: ${r.why_fit}` : ""}`)),
    ]);
  }
  if (step.step === "built") return [{ speaker: "milvector", heading: step.loaded ? "Saved profile opened" : "Profile built", lines: [para(`Aimed at ${step.role}${step.industry ? `, in ${step.industry}` : ""}.`)] }];
  if (step.step === "scored") return chunked(`Profile score: ${step.overall} of 100`, [...(step.readiness ? [para(step.readiness)] : []), ...step.priorities.map(bullet)]);
  if (step.step === "banner") return [{ speaker: "milvector", heading: "Banner prompt", lines: [para(step.prompt)] }];
  if (step.step === "image") return [{ speaker: "milvector", heading: "Banner image made", lines: [para("Saved with this profile; open it from the panel's Banner tab.")] }];
  return [];
}

function profileBlocks(state: LinkedinState): TranscriptBlock[] {
  const p = state.profile;
  if (!p) return [];
  const n = p.networking_guidance;
  const lines: TranscriptLine[] = [
    ...(p.headlines.length ? [label("Headline options"), ...p.headlines.map(bullet)] : []),
    ...p.about_versions.flatMap((about, i) => [label(`About, version ${i + 1}`), ...about.split(/\n+/).filter((s) => s.trim()).map(para)]),
    ...p.experience.flatMap((e) => [label(e.title || "Experience"), ...e.bullets.map(bullet)]),
    ...(p.skills.length ? [label("Skills"), para(p.skills.join(", "))] : []),
    ...(n.connection_targets.length ? [label("People to connect with"), ...n.connection_targets.map(bullet)] : []),
    ...n.outreach_messages.flatMap((m, i) => [label(`Outreach message ${i + 1}`), para(m)]),
    ...(n.activation_plan.length ? [label("Your first weeks"), ...n.activation_plan.map(bullet)] : []),
  ];
  const t = state.built;
  const blocks = chunked(t?.role ? `Your LinkedIn profile, aimed at ${t.role}` : "Your LinkedIn profile", lines);
  if (state.score) {
    blocks.push(
      ...chunked(`Score: ${state.score.overall_score} of 100`, [
        ...(state.score.recruiter_readiness ? [para(state.score.recruiter_readiness)] : []),
        ...state.score.section_scores.flatMap((s) => [label(`${s.section}: ${s.score} of ${s.max_score}`), ...(s.rationale ? [para(s.rationale)] : []), ...s.actions.map(bullet)]),
      ]),
    );
  }
  if (state.banner?.banner_prompt) blocks.push({ speaker: "milvector", heading: "Banner prompt", lines: [para(state.banner.banner_prompt)] });
  return blocks;
}

export function linkedinTranscript(messages: readonly Message[], state: LinkedinState): Transcript {
  const blocks: TranscriptBlock[] = [];
  for (const m of messages) {
    if (m.role === "user") {
      if (m.text.trim()) blocks.push({ speaker: "you", lines: [para(m.text)] });
    } else if (m.kind === "text") {
      if (!m.error && !m.local && m.text.trim()) blocks.push({ speaker: "milvector", lines: answerLines(m.text) });
    } else if (m.kind === "result") {
      blocks.push(...stepBlocks(m.result));
    }
  }
  blocks.push(...profileBlocks(state));
  const t = state.built;
  return { title: "LinkedIn Profile Builder chat", inputs: t?.role ? `Aimed at ${t.role}${t.industry ? `, in ${t.industry}` : ""}` : "", blocks };
}

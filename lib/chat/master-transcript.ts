import type { MasterRun, MasterStep } from "@/lib/chat/master";
import { textBlocks } from "@/lib/chat/text";
import type { Transcript, TranscriptBlock, TranscriptLine } from "@/lib/chat/transcript";

// The Master Resume Builder chat written out for its Word file (Phase 6b):
// each draft in full, the questions and the member's answers, and every
// follow-up answer. The draft's own Word file is its Download Word button;
// this is the conversation.

type Message =
  | { role: "user"; text: string; action?: boolean }
  | { role: "assistant"; kind: "text"; text: string; error?: string; local?: boolean }
  | { role: "assistant"; kind: "result"; result: MasterStep; inputs: MasterRun }
  | { role: "assistant"; kind: "notice"; text: string };

function answerLines(text: string): TranscriptLine[] {
  return textBlocks(text).flatMap((block): TranscriptLine[] => (block.kind === "para" ? [{ kind: "para", text: block.text }] : block.items.map((item) => ({ kind: "bullet", text: item }))));
}

// The draft is plain text: one line each, blank lines dropped.
const draftLines = (text: string): TranscriptLine[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (/^[-*•]\s+/.test(line) ? { kind: "bullet" as const, text: line.replace(/^[-*•]\s+/, "") } : { kind: "para" as const, text: line }));

// A block holds at most 120 lines (TRANSCRIPT_LIMITS), so a long draft runs on over several.
const PER_BLOCK = 100;

function stepBlocks(step: MasterStep): TranscriptBlock[] {
  if (step.step === "built") {
    const lines = draftLines(step.build.master_resume);
    const heading = step.round > 1 ? "Master resume draft, rebuilt with your answers" : "Master resume draft";
    const blocks: TranscriptBlock[] = [];
    for (let i = 0; i < lines.length; i += PER_BLOCK) blocks.push({ speaker: "milvector", ...(i === 0 ? { heading } : {}), lines: lines.slice(i, i + PER_BLOCK) });
    return blocks;
  }
  if (step.step === "ask") return [{ speaker: "milvector", heading: `Question ${step.n} of ${step.total}`, lines: [{ kind: "para", text: step.question }] }];
  return [];
}

export function masterTranscript(messages: readonly Message[]): Transcript {
  const blocks: TranscriptBlock[] = [];
  for (const m of messages) {
    if (m.role === "user") {
      if (m.text.trim()) blocks.push({ speaker: "you", lines: [{ kind: "para", text: m.text }] });
    } else if (m.kind === "text") {
      if (!m.error && !m.local && m.text.trim()) blocks.push({ speaker: "milvector", lines: answerLines(m.text) });
    } else if (m.kind === "result") {
      blocks.push(...stepBlocks(m.result));
    }
  }
  return { title: "Master Resume Builder chat", inputs: "", blocks };
}

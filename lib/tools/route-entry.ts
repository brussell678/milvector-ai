// The box at the top of the AI Tools page (docs/AI_TOOLS_PRD.md, Phase 4).
// Decided by the page, with no AI: a link or a whole posting is a job, a few
// words are a military job (an MOS code like 0311 or 11B, or its name), and
// anything in between is not enough to go on.

import { spotPosting } from "@/lib/chat/jd";

/** The longest entry taken as a military job (the MOS Translator's limit). */
export const MOS_ENTRY_MAX = 40;
/** Below this, pasted text is too short to be a whole posting. */
export const POSTING_ENTRY_MIN = 300;

export type EntryRoute =
  | { kind: "job"; link: string; posting?: undefined }
  | { kind: "job"; posting: string; link?: undefined }
  | { kind: "mos"; mos: string }
  | { kind: "unclear" };

export function routeEntry(text: string): EntryRoute | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const offer = spotPosting(trimmed);
  if (offer?.link) return { kind: "job", link: offer.link };
  if (trimmed.length >= POSTING_ENTRY_MIN) return { kind: "job", posting: trimmed };
  const oneLine = trimmed.replace(/\s+/g, " ");
  if (oneLine.length <= MOS_ENTRY_MAX) return { kind: "mos", mos: oneLine };
  return { kind: "unclear" };
}

// A job handed from the box on the AI Tools page to the JD Decoder or the
// Targeted Resume Builder (docs/AI_TOOLS_PRD.md, Phase 4). A posting can be too
// long for an address, so it waits in this tab's sessionStorage for a minute;
// the tool takes it once, starts a new chat, and fills it in.

import type { AccountChatTool } from "@/lib/chat/conversations";

const KEY = "mv.handoff.v1";
const FRESH_MS = 60_000;

export type Handoff = { tool: AccountChatTool; link?: string; posting?: string; at: number };

export function leaveHandoff(handoff: Omit<Handoff, "at">) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ ...handoff, at: Date.now() }));
  } catch {
    // Storage off: the tool opens without the job, and the member pastes it there.
  }
}

function read(tool: AccountChatTool): Handoff | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Handoff>;
    if (value.tool !== tool || typeof value.at !== "number" || Date.now() - value.at > FRESH_MS) return null;
    const link = typeof value.link === "string" ? value.link : undefined;
    const posting = typeof value.posting === "string" ? value.posting : undefined;
    return link || posting ? { tool, link, posting, at: value.at } : null;
  } catch {
    return null;
  }
}

/** The job waiting for this tool, left waiting (take it once used). */
export const peekHandoff = (tool: AccountChatTool) => read(tool);

/** Whether a job is waiting for this tool (it stays waiting). */
export const handoffWaiting = (tool: AccountChatTool) => !!read(tool);

/** The job waiting for this tool, taken so it is used once. */
export function takeHandoff(tool: AccountChatTool): Handoff | null {
  const found = read(tool);
  if (found) {
    try {
      window.sessionStorage.removeItem(KEY);
    } catch {
      // Nothing more to do.
    }
  }
  return found;
}

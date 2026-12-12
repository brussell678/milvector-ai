import { z } from "zod";
import { isJobStatus, type JobStatus } from "@/lib/jobs/status";

// Chats kept on the member's account (migration 0050, docs/AI_TOOLS_PRD.md
// 3b). Only these tools; the VA and SBP chats are never saved there. The
// Interview Strategist joined in Phase 6a (migration 0051; before it runs its
// chats stay in the browser).
// A chat is kept 90 days after it was last used, then deleted.

export const ACCOUNT_CHAT_TOOLS = ["mos_translator", "jd_decoder", "resume_targeter", "interview_strategist", "fitrep_bullets", "linkedin_builder"] as const;
export type AccountChatTool = (typeof ACCOUNT_CHAT_TOOLS)[number];
export const isAccountChatTool = (tool: string): tool is AccountChatTool => (ACCOUNT_CHAT_TOOLS as readonly string[]).includes(tool);

export const CONVERSATION_KEEP_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
/** The oldest updated_at still kept, as of now. */
export const keptSince = (now = Date.now()) => new Date(now - CONVERSATION_KEEP_DAYS * DAY_MS).toISOString();

/** How many saved chats the lists show. */
export const RECENT_LIST = 12;
/** The most jobs or chats the AI Tools page loads; it shows LIST_SHOWN until Show all. */
export const LIST_MAX = 50;
export const LIST_SHOWN = 6;
export const RECENT_SIDEBAR = 3;

// A saved chat as JSON, at most this long. A resume chat with two builds is
// well under it; one past it is saved without its oldest messages.
export const CONVERSATION_MAX_CHARS = 900_000;
export const TITLE_MAX = 120;

export const TOOL_PAGES: Record<AccountChatTool, { label: string; href: string }> = {
  mos_translator: { label: "MOS Translator", href: "/app/tools/mos-translator" },
  jd_decoder: { label: "JD Decoder", href: "/app/tools/jd-decoder" },
  resume_targeter: { label: "Targeted Resume Builder", href: "/app/tools/resume-targeter" },
  interview_strategist: { label: "Interview Strategist", href: "/app/tools/interview-strategist" },
  fitrep_bullets: { label: "Master Resume Builder", href: "/app/tools/fitrep-bullets" },
  linkedin_builder: { label: "LinkedIn Profile Builder", href: "/app/tools/linkedin-builder" },
};

/** A ?c= value that can name a saved chat, else null. */
export const savedChat = (value: string | null | undefined): string | null =>
  value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value.toLowerCase() : null;

/** Where a saved chat opens. */
export const conversationHref = (tool: AccountChatTool, id: string) => `${TOOL_PAGES[tool].href}?c=${encodeURIComponent(id)}`;

export const SaveConversationSchema = z.object({
  id: z.string().uuid(),
  tool: z.enum(ACCOUNT_CHAT_TOOLS),
  title: z.string().max(400).default(""),
  // The job the chat is about (Phase 3c).
  jobId: z.string().uuid().optional().nullable(),
  chat: z.object({ v: z.literal(1), messages: z.array(z.unknown()).min(1), extra: z.unknown() }),
});
export type SaveConversation = z.infer<typeof SaveConversationSchema>;

// jobStatus: where the chat's job stands (Phase 3c), when it is about one.
export type ConversationSummary = { id: string; tool: AccountChatTool; title: string; updatedAt: string; jobStatus?: JobStatus | null };

/** The list's columns, with the chat's job status. */
export const SUMMARY_COLUMNS = "id, tool, title, updated_at, job:jobs(status)";
type SummaryRow = { id: string; tool: string; title: string; updated_at: string; job?: { status?: unknown } | { status?: unknown }[] | null };
/** A list row as the lists show it; null for a tool that is not kept. */
export function toSummary(row: SummaryRow): ConversationSummary | null {
  if (!isAccountChatTool(row.tool)) return null;
  const job = Array.isArray(row.job) ? row.job[0] : row.job;
  return { id: row.id, tool: row.tool, title: row.title, updatedAt: row.updated_at, jobStatus: isJobStatus(job?.status) ? job.status : null };
}

type Titled = { role: string; text?: string; action?: boolean; paste?: boolean };

/**
 * A chat's name in the lists: what the tool says (the job, the MOS), else the
 * member's first message. Actions drop their verb ("Translate: 0311" is "0311").
 */
export function conversationTitle(messages: readonly unknown[], given?: string | null): string {
  const clean = (text: string) => text.replace(/\s+/g, " ").trim();
  const named = clean(given ?? "");
  if (named) return named.slice(0, TITLE_MAX);
  for (const raw of messages) {
    const m = raw as Titled;
    if (m?.role !== "user" || typeof m.text !== "string" || m.paste) continue;
    const text = clean(m.text);
    if (!text) continue;
    const plain = m.action ? text.replace(/^(translate|decode|check my fit for|build a resume for|get ready for|build my master resume|build my linkedin profile for)\s*:?\s*/i, "") : text;
    return (plain || text).slice(0, TITLE_MAX);
  }
  return "Untitled chat";
}

/** The chat to save: its newest messages, within the size limit. */
export function fitForSaving<T>(messages: readonly T[], extra: unknown, max = CONVERSATION_MAX_CHARS): T[] {
  let kept = messages.slice();
  while (kept.length > 1 && JSON.stringify({ v: 1, messages: kept, extra }).length > max) kept = kept.slice(Math.ceil(kept.length / 4));
  return kept;
}

/** "2 hours ago", "yesterday", "Nov 3". */
export function whenUsed(iso: string, now = Date.now()): string {
  const ms = now - new Date(iso).getTime();
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

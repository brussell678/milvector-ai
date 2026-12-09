// "Your jobs" on the AI Tools page (docs/AI_TOOLS_PRD.md, Phase 4): each job
// the member is working on, newest activity first, opening its latest chat.

import { conversationHref, isAccountChatTool } from "@/lib/chat/conversations";
import { isJobStatus, jobName, type JobStatus } from "@/lib/jobs/status";

export const JOBS_LIST = 12;
export const JOB_COLUMNS = "id, title, company, status, last_seen_at";

type JobRow = { id: string; title: string | null; company: string | null; status: string; last_seen_at: string };
type ChatRow = { id: string; tool: string; job_id: string | null; updated_at: string };

export type JobListItem = { id: string; name: string; status: JobStatus; activeAt: string; href: string };

/**
 * The jobs as the list shows them. Last activity is the newer of the job's own
 * (a decode, a fit, a status) and its newest chat. A job opens its newest chat;
 * one with no chat left (deleted, or past 90 days) opens the Targeted Resume
 * Builder on the job. Closed jobs go last.
 */
export function jobList(jobs: JobRow[], chats: ChatRow[]): JobListItem[] {
  const newestChat = new Map<string, ChatRow>();
  for (const chat of chats) {
    if (!chat.job_id || !isAccountChatTool(chat.tool)) continue;
    const seen = newestChat.get(chat.job_id);
    if (!seen || chat.updated_at > seen.updated_at) newestChat.set(chat.job_id, chat);
  }
  const items = jobs.map((job): JobListItem => {
    const chat = newestChat.get(job.id);
    const activeAt = chat && chat.updated_at > job.last_seen_at ? chat.updated_at : job.last_seen_at;
    const href = chat && isAccountChatTool(chat.tool) ? conversationHref(chat.tool, chat.id) : `/app/tools/resume-targeter?job=${encodeURIComponent(job.id)}`;
    return { id: job.id, name: jobName(job), status: isJobStatus(job.status) ? job.status : "considering", activeAt, href };
  });
  const rank = (item: JobListItem) => (item.status === "closed" ? 1 : 0);
  return items.sort((a, b) => rank(a) - rank(b) || Date.parse(b.activeAt) - Date.parse(a.activeAt));
}

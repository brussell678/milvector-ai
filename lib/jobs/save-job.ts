import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isMissingTable } from "@/lib/db-errors";

// A job the member checked their fit for or decoded, kept on the account
// (migration 0050, docs/AI_TOOLS_PRD.md 3b). The same job is found again by
// its link, else its title and company, else the posting's text, so running a
// fit and then a decode on one posting keeps one row.

// A posting longer than this is kept cut short (the tools read at most 30,000).
export const POSTING_TEXT_MAX = 60_000;

export type JobFacts = { title?: string | null; company?: string | null; link?: string | null; posting: string };

const squash = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();

/** The link without what changes between visits to the same posting (tracking, the fragment). */
export function normalLink(link: string): string | null {
  try {
    const url = new URL(link.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    for (const name of [...url.searchParams.keys()]) if (/^(utm_|ref$|src$|source$|trk|gh_src$|lever-source)/i.test(name)) url.searchParams.delete(name);
    const path = url.pathname.replace(/\/+$/, "");
    const query = url.searchParams.toString();
    return `${url.hostname.toLowerCase().replace(/^www\./, "")}${path}${query ? `?${query}` : ""}`;
  } catch {
    return null;
  }
}

/** How this job is told apart from the member's other jobs. */
export function jobKey(job: JobFacts): string {
  const link = job.link ? normalLink(job.link) : null;
  if (link) return `link:${link}`;
  const title = squash(job.title ?? "");
  const company = squash(job.company ?? "");
  if (title && company) return `tc:${title}|${company}`;
  return `text:${crypto.createHash("sha256").update(squash(job.posting)).digest("hex").slice(0, 32)}`;
}

/**
 * Record the job, or mark it seen again. Never fails the run that called it:
 * before 0050 runs, or on any error, nothing is recorded. Returns the job's id.
 */
export async function saveJob(supabase: SupabaseClient, userId: string, job: JobFacts): Promise<string | null> {
  try {
    const job_key = jobKey(job);
    const title = job.title?.trim().slice(0, 200) || null;
    const company = job.company?.trim().slice(0, 200) || null;
    const link = job.link && normalLink(job.link) ? job.link.trim() : null;
    const now = new Date().toISOString();
    const posting_text = job.posting.trim().slice(0, POSTING_TEXT_MAX) || null;
    const { data: found, error: findError } = await supabase.from("jobs").select("id, title, company, link").eq("user_id", userId).eq("job_key", job_key).maybeSingle();
    if (findError) {
      if (!isMissingTable(findError)) console.error("[jobs] find failed:", findError.message);
      return null;
    }
    if (found) {
      // Fill in what an earlier run did not know; keep what it did. The
      // posting is the one just confirmed.
      await supabase
        .from("jobs")
        .update({ last_seen_at: now, title: found.title ?? title, company: found.company ?? company, link: found.link ?? link, posting_text })
        .eq("id", found.id)
        .eq("user_id", userId);
      return found.id as string;
    }
    const { data, error } = await supabase.from("jobs").insert({ user_id: userId, job_key, title, company, link, posting_text }).select("id").single();
    if (error) {
      // 23505: the same job saved by a run beside this one.
      if (error.code !== "23505" && !isMissingTable(error)) console.error("[jobs] insert failed:", error.message);
      return null;
    }
    return (data?.id as string) ?? null;
  } catch (error) {
    console.error("[jobs] save failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

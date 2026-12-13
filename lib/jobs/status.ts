// A job's status (docs/AI_TOOLS_PRD.md Q3, Phase 3c). It follows what the
// member does, because members stop updating a tracker once they are busy:
// a decode or fit check = considering, "Did you apply?" Yes = applied, the
// Interview Strategist on the job = interviewing. What MilVector sets by itself
// only moves a job forward; the member can set any status, including back.

export const JOB_STATUSES = ["considering", "applied", "interviewing", "offer", "closed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  considering: "Considering",
  applied: "Applied",
  interviewing: "Interviewing",
  offer: "Offer",
  closed: "Closed",
};

export const isJobStatus = (value: unknown): value is JobStatus => typeof value === "string" && (JOB_STATUSES as readonly string[]).includes(value);

/** What an automatic step leaves the status at: never further back than it was. */
export function forwardStatus(current: JobStatus, next: JobStatus): JobStatus {
  return JOB_STATUSES.indexOf(next) > JOB_STATUSES.indexOf(current) ? next : current;
}

/** "Program Manager at Acme" */
export function jobName(job: { title?: string | null; company?: string | null }): string {
  const title = (job.title ?? "").trim() || "This job";
  const company = (job.company ?? "").trim();
  return company ? `${title} at ${company}` : title;
}

// The My Plan task offered after the member says they applied (decision 11).
// Its title is the one in data/milvector_transition_tasks.json; a test keeps
// the two the same.
export const APPLIED_PLAN_TASK = "mv-0074";
export const APPLIED_PLAN_TASK_TITLE = "Send targeted resumes to companies";

/** The Interview Strategist, opened on this job with the resume built for it. */
export function interviewHref(jobId: string, resumeArtifactId?: string | null): string {
  const params = new URLSearchParams({ job: jobId });
  if (resumeArtifactId) params.set("resume", resumeArtifactId);
  return `/app/tools/interview-strategist?${params.toString()}`;
}

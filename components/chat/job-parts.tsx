"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Briefcase, Check } from "lucide-react";
import { APPLIED_PLAN_TASK_TITLE, isJobStatus, JOB_STATUS_LABEL, jobName, type JobStatus } from "@/lib/jobs/status";

// The job a chat is about (docs/AI_TOOLS_PRD.md 3c): its line at the top of
// the tool, and the "Did you apply?" card after the resume is downloaded.

export const JOB_CHANGED = "mv:job-changed";
export type Job = { id: string; title: string | null; company: string | null; link: string | null; posting_text: string | null; status: JobStatus; applied_on: string | null };

/** One of the member's jobs, or null (none, not theirs, or before 0050). */
export async function fetchJob(id: string): Promise<Job | null> {
  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { job?: Job };
    return data.job && isJobStatus(data.job.status) ? data.job : null;
  } catch {
    return null;
  }
}

/** Today in the member's own time zone, as the table keeps it. */
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function useJob(id: string | null): Job | null {
  const [job, setJob] = useState<Job | null>(null);
  useEffect(() => {
    if (!id) return;
    let live = true;
    const load = () => void fetchJob(id).then((j) => live && setJob(j));
    load();
    window.addEventListener(JOB_CHANGED, load);
    return () => {
      live = false;
      window.removeEventListener(JOB_CHANGED, load);
    };
  }, [id]);
  return id && job?.id === id ? job : null;
}

/** "Program Manager at Acme · Applied Dec 8", under the tool's header. */
export function JobLine({ jobId }: { jobId: string | null }) {
  const job = useJob(jobId);
  if (!job) return null;
  return (
    <p className="chat-job">
      <Briefcase size={14} strokeWidth={2} aria-hidden="true" />
      <span className="chat-job-name">{jobName(job)}</span>
      <span className="chat-job-status">
        {JOB_STATUS_LABEL[job.status]}
        {job.status === "applied" && job.applied_on ? ` ${shortDate(job.applied_on)}` : ""}
      </span>
    </p>
  );
}

type Step = "ask" | "saving" | "applied" | "plan-saving" | "planned" | "not-yet";

/**
 * After the resume is downloaded: "Did you apply?" One tap marks the job
 * Applied with today's date and offers to check off "Submit resume to
 * interested companies" on My Plan (decision 11). Each has Undo.
 */
export function ApplyCard({ jobId, onClose }: { jobId: string; onClose: () => void }) {
  const job = useJob(jobId);
  const [step, setStep] = useState<Step>("ask");
  const [planTask, setPlanTask] = useState<{ id: string; done: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setStatus(status: JobStatus): Promise<boolean> {
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, appliedOn: localDate() }) });
      const data = (await res.json().catch(() => ({}))) as { planTask?: { id: string; done: boolean } | null };
      if (!res.ok) return false;
      if (status === "applied") setPlanTask(data.planTask ?? null);
      window.dispatchEvent(new Event(JOB_CHANGED));
      return true;
    } catch {
      return false;
    }
  }

  async function setPlan(completed: boolean): Promise<boolean> {
    if (!planTask) return false;
    try {
      const res = await fetch("/api/transition-tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ taskId: planTask.id, completed }) });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function applied() {
    setError(null);
    setStep("saving");
    if (await setStatus("applied")) setStep("applied");
    else {
      setStep("ask");
      setError("That did not save. Check your connection and try again.");
    }
  }

  async function undoApplied() {
    setError(null);
    if (await setStatus("considering")) {
      setStep("ask");
      setPlanTask(null);
    } else setError("That did not undo. Try again.");
  }

  async function checkOff() {
    setError(null);
    setStep("plan-saving");
    if (await setPlan(true)) setStep("planned");
    else {
      setStep("applied");
      setError("My Plan did not update. Try again.");
    }
  }

  async function undoPlan() {
    setError(null);
    if (await setPlan(false)) setStep("applied");
    else setError("That did not undo. Try again.");
  }

  // Already past Applied when the card opened: nothing to ask.
  if (!job || (step === "ask" && job.status !== "considering")) return null;
  const name = jobName(job);

  return (
    <div className="apply-card" role="group" aria-label="Did you apply?">
      {step === "ask" || step === "saving" ? (
        <>
          <p className="font-semibold">Did you apply for {name}?</p>
          <p className="text-sm text-[var(--muted)]">Tell us once you send it, and the job moves to Applied with today&apos;s date.</p>
          <div className="apply-card-actions">
            <button type="button" className="btn btn-secondary !min-h-10 !px-4 text-sm" onClick={() => void applied()} disabled={step === "saving"}>
              <Check size={14} aria-hidden="true" />
              {step === "saving" ? "Saving" : "Yes, I applied"}
            </button>
            <button type="button" className="apply-card-quiet" onClick={() => setStep("not-yet")}>
              Not yet
            </button>
          </div>
        </>
      ) : step === "not-yet" ? (
        <div className="apply-card-row">
          <p className="text-sm text-[var(--muted)]">No problem. When you send it, tap Download again and we will ask.</p>
          <button type="button" className="apply-card-quiet" onClick={onClose}>
            Close
          </button>
        </div>
      ) : (
        <>
          <div className="apply-card-row">
            <p className="font-semibold">
              <Check size={15} aria-hidden="true" className="mr-1 inline text-[var(--accent)]" />
              {name} is marked Applied{job.applied_on ? `, ${shortDate(job.applied_on)}` : ""}.
            </p>
            <button type="button" className="apply-card-quiet" onClick={() => void undoApplied()}>
              Undo
            </button>
          </div>
          {planTask && !planTask.done && step !== "planned" ? (
            <div className="apply-card-row">
              <p className="text-sm text-[var(--muted)]">
                Check off <span className="font-semibold text-[var(--foreground)]">{APPLIED_PLAN_TASK_TITLE}</span> on My Plan?
              </p>
              <button type="button" className="btn btn-secondary !min-h-10 !px-4 text-sm" onClick={() => void checkOff()} disabled={step === "plan-saving"}>
                {step === "plan-saving" ? "Checking off" : "Check it off"}
              </button>
            </div>
          ) : null}
          {step === "planned" ? (
            <div className="apply-card-row">
              <p className="text-sm text-[var(--muted)]">
                Checked off on{" "}
                <Link href="/app/timeline" className="font-semibold underline">
                  My Plan
                </Link>
                .
              </p>
              <button type="button" className="apply-card-quiet" onClick={() => void undoPlan()}>
                Undo
              </button>
            </div>
          ) : null}
        </>
      )}
      {error ? (
        <p role="alert" className="text-sm text-[#c43d3d]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

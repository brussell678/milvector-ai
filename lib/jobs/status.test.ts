import { describe, expect, it } from "vitest";
import tasks from "@/data/milvector_transition_tasks.json";
import { APPLIED_PLAN_TASK, APPLIED_PLAN_TASK_TITLE, forwardStatus, interviewHref, isJobStatus, jobName, JOB_STATUSES } from "@/lib/jobs/status";

describe("job status", () => {
  it("matches the statuses the table allows", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("supabase/migrations/0050_jobs_and_conversations.sql", "utf8");
    expect(sql).toContain(`check (status in (${JOB_STATUSES.map((s) => `'${s}'`).join(", ")}))`);
  });

  it("moves only forward by itself", () => {
    expect(forwardStatus("considering", "applied")).toBe("applied");
    expect(forwardStatus("considering", "interviewing")).toBe("interviewing");
    expect(forwardStatus("interviewing", "applied")).toBe("interviewing");
    expect(forwardStatus("offer", "considering")).toBe("offer");
    expect(forwardStatus("applied", "applied")).toBe("applied");
  });

  it("knows its statuses", () => {
    expect(isJobStatus("applied")).toBe(true);
    expect(isJobStatus("hired")).toBe(false);
    expect(isJobStatus(null)).toBe(false);
  });

  it("names the job", () => {
    expect(jobName({ title: "Program Manager", company: "Acme" })).toBe("Program Manager at Acme");
    expect(jobName({ title: "Program Manager", company: " " })).toBe("Program Manager");
    expect(jobName({})).toBe("This job");
  });

  it("offers the real My Plan task, by the title My Plan shows", () => {
    const list = (tasks as unknown as { tasks: { external_id: string; title: string }[] }).tasks;
    expect(list.find((t) => t.external_id === APPLIED_PLAN_TASK)?.title).toBe(APPLIED_PLAN_TASK_TITLE);
  });

  it("opens the Interview Strategist on the job and its resume", () => {
    expect(interviewHref("job-1", "art-1")).toBe("/app/tools/interview-strategist?job=job-1&resume=art-1");
    expect(interviewHref("job-1", null)).toBe("/app/tools/interview-strategist?job=job-1");
  });
});

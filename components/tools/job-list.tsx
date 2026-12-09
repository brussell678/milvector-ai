"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { LIST_SHOWN, whenUsed } from "@/lib/chat/conversations";
import { JOB_STATUS_LABEL } from "@/lib/jobs/status";
import type { JobListItem } from "@/lib/jobs/list";

// "Your jobs" on the AI Tools page (docs/AI_TOOLS_PRD.md, Phase 4).
export function JobList({ jobs }: { jobs: JobListItem[] }) {
  const [all, setAll] = useState(false);
  if (!jobs.length) return null;
  const shown = all ? jobs : jobs.slice(0, LIST_SHOWN);
  return (
    <section id="your-jobs" className="tool-section scroll-mt-20" aria-labelledby="your-jobs-title">
      <div>
        <p className="tool-kicker">YOUR JOBS</p>
        <h2 id="your-jobs-title" className="section-title mt-1">
          Jobs you are going after
        </h2>
        <p className="section-description">Each job you decode or check your fit for. Tap one to pick up its chat.</p>
      </div>
      <ul className="saved-chats">
        {shown.map((job) => (
          <li key={job.id} className="saved-chat">
            <Link href={job.href} className="saved-chat-open saved-chat-open-solo">
              <span className="saved-chat-title">{job.name}</span>
              <span className="saved-chat-meta">
                <span className="chat-job-status">{JOB_STATUS_LABEL[job.status]}</span> {whenUsed(job.activeAt)}
              </span>
              <span className="saved-chat-continue" aria-hidden="true">
                Continue
                <ArrowRight size={14} strokeWidth={2.2} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {jobs.length > shown.length ? (
        <button type="button" className="list-more" onClick={() => setAll(true)}>
          Show all {jobs.length} jobs
        </button>
      ) : null}
    </section>
  );
}

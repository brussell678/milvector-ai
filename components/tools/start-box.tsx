"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Crosshair, ScanSearch } from "lucide-react";
import { leaveHandoff } from "@/components/chat/handoff";
import { routeEntry, type EntryRoute } from "@/lib/tools/route-entry";

// The box at the top of the AI Tools page (docs/AI_TOOLS_PRD.md, Phase 4):
// a job link or posting goes to the JD Decoder or the Targeted Resume Builder,
// a military job to the MOS Translator. The page decides, with no AI. The JD
// Decoder or resume builder is left out when its chat is not open to the
// member (its classic page cannot take the job); the MOS Translator's classic
// page takes ?mos= too.

type Props = { jd: boolean; resume: boolean; mos: boolean };

const UNCLEAR = "Paste the job's link or the whole posting, or type your MOS code or job title (0311, 11B, Logistics Officer).";

export function StartBox({ jd, resume, mos }: Props) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [route, setRoute] = useState<EntryRoute | null>(null);
  const [going, setGoing] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Shift+Enter makes the same line break; that one stays a new line.
  const shiftEnter = useRef(false);

  // A phone keyboard's Enter: the native beforeinput line break (React's
  // onBeforeInput does not report it).
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const onBeforeInput = (e: InputEvent) => {
      if (e.inputType !== "insertLineBreak" && e.inputType !== "insertParagraph") return;
      if (shiftEnter.current) return;
      e.preventDefault();
      input.form?.requestSubmit();
    };
    input.addEventListener("beforeinput", onBeforeInput);
    return () => input.removeEventListener("beforeinput", onBeforeInput);
  }, []);

  if (!jd && !resume && !mos) return null;

  function go(href: string) {
    setGoing(true);
    router.push(href);
  }

  function sendJob(tool: "jd_decoder" | "resume_targeter", job: Extract<EntryRoute, { kind: "job" }>) {
    leaveHandoff({ tool, link: job.link, posting: job.posting });
    go(tool === "jd_decoder" ? "/app/tools/jd-decoder" : "/app/tools/resume-targeter");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = routeEntry(text);
    if (next?.kind === "mos" && mos) return go(`/app/tools/mos-translator?mos=${encodeURIComponent(next.mos)}`);
    setRoute(next);
  }

  const job = route?.kind === "job" ? route : null;
  const jobTools = (jd ? 1 : 0) + (resume ? 1 : 0);
  const note = route?.kind === "unclear" || (route?.kind === "mos" && !mos) || (job && jobTools === 0) ? UNCLEAR : null;
  const label = jd || resume ? (mos ? "Paste a job link or posting, or type your MOS" : "Paste a job link or posting") : "Type your MOS code or job title";

  return (
    <section className="start-box" aria-labelledby="start-box-title">
      <form onSubmit={onSubmit} className="start-box-form">
        <label htmlFor="start-box-input" id="start-box-title" className="start-box-label">
          {label}
        </label>
        <div className="start-box-row">
          <textarea
            id="start-box-input"
            className="input start-box-input"
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setRoute(null);
            }}
            // Enter goes (Shift+Enter adds a line). A phone keyboard's Enter
            // can skip keydown; its line break is caught in the effect above.
            ref={inputRef}
            onKeyDown={(e) => {
              shiftEnter.current = e.key === "Enter" && e.shiftKey;
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}

            placeholder={jd || resume ? "https://... or 0311" : "0311, 11B, or Logistics Officer"}
            enterKeyHint="go"
            disabled={going}
          />
          <button type="submit" className="btn btn-primary start-box-go" disabled={going || !text.trim()} aria-label="Go">
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </form>
      {note ? (
        <p role="status" className="start-box-note">
          {note}
        </p>
      ) : null}
      {job && jobTools > 0 ? (
        <div role="group" aria-label="What to do with this job" className="start-box-choices">
          <p className="start-box-note">{job.link ? "A job link." : "A job posting."} What do you want to do with it?</p>
          {jd ? (
            <button type="button" className="start-box-choice" disabled={going} onClick={() => sendJob("jd_decoder", job)}>
              <ScanSearch size={18} aria-hidden="true" />
              <span>
                <span className="start-box-choice-title">See what it wants and how I fit</span>
                <span className="start-box-choice-line">JD Decoder</span>
              </span>
            </button>
          ) : null}
          {resume ? (
            <button type="button" className="start-box-choice" disabled={going} onClick={() => sendJob("resume_targeter", job)}>
              <Crosshair size={18} aria-hidden="true" />
              <span>
                <span className="start-box-choice-title">Build a resume for it</span>
                <span className="start-box-choice-line">Targeted Resume Builder</span>
              </span>
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

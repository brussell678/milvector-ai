"use client";

import { useRef, useState } from "react";
import { Check, ClipboardPaste, ImagePlus, X } from "lucide-react";
import { BotMessage } from "@/components/chat/bot-message";
import { readPostingFromScreenshots, type LoadedPosting } from "@/components/tools/job-link-field";
import { MAX_SHOTS } from "@/lib/jobs/screenshots";

// Getting the job in (docs/AI_TOOLS_PRD.md, Phase 3a). A card in the
// conversation, shared by the Targeted Resume Builder and the JD Decoder:
//   confirm: a link was read and looks off; here is what it gave. Is this the job?
//   rescue:  a link could not be read, or it was not the job. Paste it, or
//            add screenshots of it.
// No run is spent until the member says this is the job.

export type IntakeStart = { stage: "confirm"; posting: LoadedPosting; reasons: string[] } | { stage: "rescue"; lead: string };

type Props = {
  start: IntakeStart;
  /** The Targeted Resume Builder needs a job title; the JD Decoder reads its own. */
  askTitle?: boolean;
  /** Called once the member says this is the job. */
  onUse: (posting: LoadedPosting) => void;
  onClose: () => void;
  disabled?: boolean;
};

const PREVIEW_LINES = 6;
const MIN_PASTE = 100;

function words(text: string) {
  return text.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
}

/** The first lines worth reading: skips the title and company repeated at the top. */
function previewLines(posting: LoadedPosting) {
  const skip = new Set([posting.title, posting.company].filter(Boolean).map((s) => s!.toLowerCase()));
  return posting.text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !skip.has(l.toLowerCase()) && !/^location:/i.test(l))
    .slice(0, PREVIEW_LINES);
}

export function PostingIntake({ start, askTitle = false, onUse, onClose, disabled = false }: Props) {
  const [stage, setStage] = useState<"confirm" | "rescue">(start.stage);
  const [posting, setPosting] = useState<LoadedPosting | null>(start.stage === "confirm" ? start.posting : null);
  const [reasons, setReasons] = useState<string[]>(start.stage === "confirm" ? start.reasons : []);
  const [fromShots, setFromShots] = useState(false);
  const [lead, setLead] = useState(start.stage === "rescue" ? start.lead : "");
  const [way, setWay] = useState<"paste" | "shots" | null>(null);
  const [pasted, setPasted] = useState("");
  const [shots, setShots] = useState<File[]>([]);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState(start.stage === "confirm" ? (start.posting.title ?? "") : "");
  const [company, setCompany] = useState(start.stage === "confirm" ? (start.posting.company ?? "") : "");
  const picker = useRef<HTMLInputElement>(null);
  const busy = disabled || reading;

  function notIt() {
    setStage("rescue");
    setLead(fromShots ? "Then try other screenshots, or paste the posting." : "Then let's get the posting another way.");
    setPosting(null);
    setError(null);
  }

  function use(p: LoadedPosting) {
    if (askTitle && title.trim().length < 2) return setError("Add the job title, so the resume is aimed at it.");
    onUse({ ...p, title: title.trim() || p.title, company: company.trim() || p.company });
  }

  async function readShots() {
    setReading(true);
    setError(null);
    const read = await readPostingFromScreenshots(shots);
    setReading(false);
    if (!read.ok) return setError(read.error);
    setPosting(read.posting);
    setTitle(read.posting.title ?? "");
    setCompany(read.posting.company ?? "");
    setReasons([]);
    setFromShots(true);
    setStage("confirm");
  }

  function addShots(list: FileList | null) {
    if (!list) return;
    const images = [...list].filter((f) => f.type.startsWith("image/"));
    setShots((prev) => [...prev, ...images].slice(0, MAX_SHOTS));
    setError(images.length < list.length ? "Only pictures can be read. Use screenshots." : null);
  }

  const titleFields = askTitle && (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Job title</span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Company (optional)</span>
        <input className="input" value={company} onChange={(e) => setCompany(e.target.value)} disabled={busy} />
      </label>
    </div>
  );

  if (stage === "confirm" && posting) {
    const lines = previewLines(posting);
    return (
      <BotMessage>
        <p>
          {fromShots ? (
            "Here is what I read from your screenshots. Is this the job?"
          ) : (
            <>
              Here is what that link gave me, and something looks off. <span className="text-[var(--muted)]">{reasons.join(" ")}</span> Is this the job?
            </>
          )}
        </p>
        <div className="intake-preview">
          <p className="font-bold">{posting.title ?? "No job title found"}</p>
          {(posting.company || posting.location) && <p className="text-xs text-[var(--muted)]">{[posting.company, posting.location].filter(Boolean).join(" · ")}</p>}
          <ul className="!list-none !pl-0 mt-2 grid gap-1 text-sm">
            {lines.map((l, i) => (
              <li key={i} className="line-clamp-2">
                {l}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-[var(--muted)]">{words(posting.text).toLocaleString("en-US")} words in all</p>
        </div>
        {titleFields}
        {error && (
          <p className="tool-text-error text-sm font-semibold" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-primary !min-h-10 !px-3 !py-1 text-sm" onClick={() => use(posting)} disabled={busy}>
            <Check size={14} aria-hidden="true" />
            Yes, this is the job
          </button>
          <button type="button" className="btn btn-secondary !min-h-10 !px-3 !py-1 text-sm" onClick={notIt} disabled={busy}>
            That&apos;s not it
          </button>
        </div>
      </BotMessage>
    );
  }

  return (
    <BotMessage>
      <p>{lead}</p>
      <p className="text-[var(--muted)]">On LinkedIn or a job app, the quickest way is screenshots: scroll through the posting and take two to four, covering the duties and requirements.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="How to give me the posting">
        <button type="button" className="btn btn-secondary intake-way !min-h-10 !px-3 !py-1 text-sm" onClick={() => setWay("shots")} aria-pressed={way === "shots"} disabled={busy}>
          <ImagePlus size={14} aria-hidden="true" />
          Add screenshots
        </button>
        <button type="button" className="btn btn-secondary intake-way !min-h-10 !px-3 !py-1 text-sm" onClick={() => setWay("paste")} aria-pressed={way === "paste"} disabled={busy}>
          <ClipboardPaste size={14} aria-hidden="true" />
          Paste it
        </button>
      </div>

      {way === "shots" && (
        <div className="grid gap-2">
          <input
            ref={picker}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              addShots(e.target.files);
              e.target.value = "";
            }}
            aria-label="Choose screenshots of the posting"
          />
          {shots.length > 0 && (
            <ul className="!list-none !pl-0 flex flex-wrap gap-2">
              {shots.map((f, i) => (
                <li key={`${f.name}-${i}`} className="intake-shot">
                  <span className="min-w-0 truncate">Screenshot {i + 1}</span>
                  <button type="button" onClick={() => setShots((prev) => prev.filter((_, j) => j !== i))} aria-label={`Remove screenshot ${i + 1}`} disabled={busy}>
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {shots.length < MAX_SHOTS && (
              <button type="button" className="btn btn-secondary !min-h-10 !px-3 !py-1 text-sm" onClick={() => picker.current?.click()} disabled={busy}>
                {shots.length ? "Add another" : "Choose screenshots"}
              </button>
            )}
            {shots.length > 0 && (
              <button type="button" className="btn btn-primary !min-h-10 !px-3 !py-1 text-sm" onClick={() => void readShots()} disabled={busy}>
                {reading ? "Reading your screenshots..." : `Read ${shots.length === 1 ? "my screenshot" : `my ${shots.length} screenshots`}`}
              </button>
            )}
          </div>
          <p className="text-xs text-[var(--muted)]">Up to {MAX_SHOTS}. They are read once into text and not kept, and reading them is not one of today&apos;s runs.</p>
        </div>
      )}

      {way === "paste" && (
        <div className="grid gap-2">
          <label className="grid gap-1 text-sm">
            <span className="sr-only">The whole posting</span>
            <textarea className="input min-h-40 resize-y" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste the whole posting: duties, requirements, and qualifications." disabled={busy} />
          </label>
          {titleFields}
          <button
            type="button"
            className="btn btn-primary !min-h-10 w-fit !px-3 !py-1 text-sm"
            disabled={busy || pasted.trim().length < MIN_PASTE}
            onClick={() => use({ title: null, company: null, location: null, text: pasted.trim(), url: "" })}
          >
            Use this posting
          </button>
          {pasted.trim() && pasted.trim().length < MIN_PASTE && <p className="text-xs text-[var(--muted)]">Paste the full posting: at least {MIN_PASTE} characters.</p>}
        </div>
      )}

      {error && (
        <p className="tool-text-error text-sm font-semibold" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="w-fit text-xs font-semibold text-[var(--muted)] underline" onClick={onClose} disabled={busy}>
        Never mind
      </button>
    </BotMessage>
  );
}

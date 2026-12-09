"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ClipboardPaste, Copy, Mic, PanelRight, Play, Settings2, Volume2 } from "lucide-react";
import { AccountChatGate } from "@/components/chat/account-chat-gate";
import { BotMessage } from "@/components/chat/bot-message";
import { ChatKept, ContinueChat } from "@/components/chat/chat-kept";
import { ChatPage, type ChatStatus } from "@/components/chat/chat-page";
import { ChatShell } from "@/components/chat/chat-shell";
import { ChatText } from "@/components/chat/chat-text";
import { isWideNow, type ChatDoc } from "@/components/chat/doc-panel";
import { fetchJob, JobLine } from "@/components/chat/job-parts";
import { PostingIntake, type IntakeStart } from "@/components/chat/posting-intake";
import { CHAT_ERRORS, newId, readChat, useBrowserReady, useChatSession, type ChatMessage } from "@/components/chat/use-chat-session";
import { getRecognition, speak, speechOut, stopSpeaking, unlockSpeech, useVoices, useVoiceSettings, type Recognition } from "@/components/chat/voice";
import { JobLinkField, postingSummary, readPostingFromLink, type LoadedPosting } from "@/components/tools/job-link-field";
import { LoadingBlock } from "@/components/tools/loading-block";
import { MasterResumePicker, originLine } from "@/components/tools/master-resume-picker";
import {
  answeredCount,
  EMPTY_SETUP,
  EMPTY_STATE,
  END_MOCK,
  interviewContext,
  interviewName,
  interviewSuggestions,
  nextQuestion,
  readinessLine,
  replyMode,
  resumeLabel,
  SCORE_LABELS,
  setupProblem,
  SKIP_ONE,
  SKIP_REST,
  type Answer,
  type Attire,
  type Feedback,
  type InterviewJob,
  type InterviewSetup,
  type InterviewState,
  type InterviewStep,
  type Package,
  type Prepare,
  type Review,
  type Turn,
} from "@/lib/chat/interview";
import { interviewTranscript } from "@/lib/chat/interview-transcript";
import { rankVoices, VOICE_RATES, VOICE_SAMPLE, voiceLabel, chooseVoice, type VoiceSettings } from "@/lib/chat/voice";
import type { MasterOption } from "@/lib/master-resume";

// The Interview Strategist as a chat (docs/AI_TOOLS_PRD.md, Phase 6a). The
// member gives the job and the resume they applied with and taps Get Ready.
// The role read comes back as a card, then the tool asks its few questions
// one at a time, answered in the reply box (typed or spoken). The package
// (battle card, questions, day of) opens in the panel. The mock interview runs
// in the conversation, the interviewer's questions read aloud in a voice the
// member picks, then a debrief. Any other message is a follow-up question.

type Msg = ChatMessage<InterviewStep, InterviewJob>;
type Artifact = { id: string; title: string; artifact_type: string; created_at: string };

const TITLE = "Interview Strategist";
const LINE = "Walk into the interview already rehearsed.";
const CLASSIC = "/app/tools/interview-strategist?view=classic";
const RUN_STOPPED = "Stopped. If it had already started on our end, it may still count as one of today's runs.";

const ATTIRE: { value: Attire; label: string }[] = [
  { value: "all", label: "Show all options" },
  { value: "masculine", label: "Masculine presentation" },
  { value: "feminine", label: "Feminine presentation" },
  { value: "neutral", label: "Neutral presentation" },
];

function Bullets({ title, items }: { title: string; items?: (string | undefined)[] }) {
  const kept = (items ?? []).filter((item): item is string => !!item);
  if (!kept.length) return null;
  return (
    <section className="grid gap-1">
      <p className="font-semibold">{title}</p>
      <ul className="chat-list">
        {kept.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function Labeled({ title, text }: { title: string; text?: string }) {
  if (!text?.trim()) return null;
  return (
    <section className="grid gap-1">
      <p className="font-semibold">{title}</p>
      <p className="whitespace-pre-line">{text}</p>
    </section>
  );
}

const small = "btn btn-secondary !min-h-9 !px-3 !py-1 text-xs";
const smallPrimary = "btn btn-primary !min-h-9 !px-3 !py-1 text-xs";

// ─── The interviewer's voice ─────────────────────────────────────────

function VoicePanel({ settings, onChange }: { settings: VoiceSettings; onChange: (next: VoiceSettings) => void }) {
  const voices = useVoices();
  const ranked = useMemo(() => rankVoices(voices, typeof navigator === "undefined" ? "en-US" : navigator.language || "en-US"), [voices]);
  const chosen = chooseVoice(ranked, settings.voiceURI);
  if (!speechOut()) {
    return <p className="chat-voice text-sm text-[var(--muted)]">This browser cannot read aloud. You can still read each question and answer by typing or with the microphone.</p>;
  }
  return (
    <div className="chat-voice grid gap-3 text-sm" role="group" aria-label="The interviewer's voice">
      <label className="grid gap-1">
        <span className="font-semibold">Interviewer voice</span>
        {ranked.length ? (
          <select className="input" value={chosen?.voiceURI ?? ""} onChange={(e) => onChange({ ...settings, voiceURI: e.target.value || null })}>
            {ranked.slice(0, 15).map((v, i) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {voiceLabel(v)}
                {i === 0 ? " (best match)" : ""}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-[var(--muted)]">Loading this device&apos;s voices...</span>
        )}
      </label>
      <div className="grid gap-1">
        <span className="font-semibold">Speed</span>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Speed">
          {VOICE_RATES.map((r) => (
            <button key={r.rate} type="button" role="radio" aria-checked={settings.rate === r.rate} className={settings.rate === r.rate ? smallPrimary : small} onClick={() => onChange({ ...settings, rate: r.rate })}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={settings.autoRead} onChange={(e) => onChange({ ...settings, autoRead: e.target.checked })} />
        Read each question aloud
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={small} onClick={() => speak(VOICE_SAMPLE, settings)}>
          <Play size={13} aria-hidden="true" />
          Hear a sample
        </button>
        <span className="text-xs text-[var(--muted)]">Voices come from your phone or computer. Phones often have better ones to download in their settings.</span>
      </div>
    </div>
  );
}

// The microphone beside the send button: the browser turns speech into text
// on the device, and the words land in the reply box to check before sending.
function MicButton({ append }: { append: (text: string) => void }) {
  const [listening, setListening] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  useEffect(() => () => recognition.current?.stop(), []);
  function toggle() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Ctor = getRecognition();
    if (!Ctor) return;
    stopSpeaking();
    const r = new Ctor();
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (event) => {
      let heard = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) if (event.results[i].isFinal) heard += event.results[i][0].transcript;
      if (heard) append(heard);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recognition.current = r;
    r.start();
    setListening(true);
  }
  return (
    <button type="button" className="chat-mic" data-on={listening ? "true" : undefined} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Answer out loud"} title={listening ? "Stop listening" : "Answer out loud"} onClick={toggle}>
      <Mic size={18} aria-hidden="true" />
    </button>
  );
}

// ─── The panel ───────────────────────────────────────────────────────

function packageTabs(state: InterviewState, voice: VoiceSettings, answers: Answer[]) {
  const { prepare, pkg, review } = state;
  const tabs: { id: string; label: string; content: ReactNode }[] = [];
  if (pkg) {
    const card = pkg.battle_card ?? {};
    tabs.push(
      {
        id: "card",
        label: "Battle card",
        content: (
          <div className="chat-msg-body grid gap-4 text-sm">
            <Bullets title="Top 3 things the interviewer cares about" items={card.top_three_interviewer_priorities} />
            <Bullets title="Your strongest selling points" items={card.strongest_selling_points} />
            <Labeled title="Biggest risk" text={card.biggest_risk} />
            <Labeled title="How to handle it" text={card.risk_mitigation} />
            <Labeled title="Story to lead with" text={card.lead_story} />
            <Bullets title="Questions to ask them" items={card.questions_to_ask} />
            {pkg.elevator_pitch && (
              <section className="grid gap-2">
                <p className="font-semibold">Your two-minute pitch</p>
                <p className="whitespace-pre-line">{pkg.elevator_pitch}</p>
                <div className="flex flex-wrap gap-2">
                  {speechOut() && (
                    <button type="button" className={small} onClick={() => speak(pkg.elevator_pitch ?? "", voice)}>
                      <Volume2 size={13} aria-hidden="true" />
                      Hear it
                    </button>
                  )}
                  <button type="button" className={small} onClick={() => void navigator.clipboard?.writeText(pkg.elevator_pitch ?? "")}>
                    <Copy size={13} aria-hidden="true" />
                    Copy
                  </button>
                </div>
              </section>
            )}
          </div>
        ),
      },
      {
        id: "questions",
        label: "Questions",
        content: (
          <div className="chat-msg-body grid gap-3 text-sm">
            <p className="text-[var(--muted)]">Examples to prepare for, not predictions. Put the answers in your own words.</p>
            {(pkg.likely_questions ?? []).map((q, i) => (
              <details key={i} className="chat-fold">
                <summary>
                  {q.question}
                  {q.type === "difficult" ? (
                    <span className="tool-badge tool-badge-warn ml-1.5" style={{ fontSize: "0.6rem" }}>
                      Tough one
                    </span>
                  ) : null}
                </summary>
                <div className="grid gap-2 pt-2">
                  <Labeled title="Why they ask" text={q.why_they_ask} />
                  <Labeled title="Strong answer" text={q.strong_answer} />
                  <Labeled title="Experience to lean on" text={q.experience_to_lean_on} />
                </div>
              </details>
            ))}
            <Bullets title="Risk areas and how to handle them" items={(pkg.risk_areas ?? []).map((r) => `${r.concern}: ${r.how_to_handle}`)} />
          </div>
        ),
      },
      {
        id: "day",
        label: "Day of",
        content: (
          <div className="chat-msg-body grid gap-4 text-sm">
            <Labeled title="Likely style (estimate)" text={[pkg.interview_style?.format, pkg.interview_style?.tone, pkg.interview_style?.basis].filter(Boolean).join(" ")} />
            <Bullets title="Your first five minutes" items={pkg.first_five_minutes} />
            {!!pkg.attire?.length && (
              <section className="grid gap-1">
                <p className="font-semibold">What to wear, best choice first</p>
                <ol className="grid gap-1.5">
                  {pkg.attire.map((a, i) => (
                    <li key={i}>
                      <span className="font-semibold">{a.presentation}:</span> {a.outfit} <span className="text-[var(--muted)]">{a.why}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            <Bullets title="Look these up before you go" items={pkg.things_to_research} />
            <p className="text-xs text-[var(--muted)]">Company details here come only from the posting. Check the company&apos;s own site and recent news before the interview.</p>
          </div>
        ),
      },
    );
  }
  if (review) {
    tabs.push({
      id: "debrief",
      label: "Debrief",
      content: (
        <div className="chat-msg-body grid gap-4 text-sm">
          <div className="chat-scores">
            {Object.entries(SCORE_LABELS).map(([key, label]) => (
              <div key={key}>
                <p className="text-xl font-extrabold">{review.scores?.[key] ?? "?"}</p>
                <p className="text-[0.68rem] text-[var(--muted)]">{label}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-[var(--muted)]">Scores are out of 10 and reflect this practice only.</p>
          <Labeled title="Summary" text={review.summary} />
          <Bullets title="Top 3 improvements" items={review.top_three_improvements} />
          {(review.revised_answers ?? []).map((r, i) => (
            <section key={i} className="grid gap-1">
              <p className="font-semibold">{r.question}</p>
              <p>{r.revised_answer}</p>
            </section>
          ))}
        </div>
      ),
    });
  }
  if (prepare) {
    const r = prepare.role_analysis ?? {};
    tabs.push({
      id: "read",
      label: "Role read",
      content: (
        <div className="chat-msg-body grid gap-4 text-sm">
          <Bullets title="What the hiring manager cares about" items={r.what_the_hiring_manager_cares_about} />
          <Bullets title="Competencies they screen for" items={r.top_competencies} />
          <Labeled title="Likely format (estimate)" text={[r.likely_interview_format, r.likely_tone].filter(Boolean).join(" ")} />
          <Bullets title="Your strongest evidence" items={prepare.resume_read?.strongest_evidence} />
          <Bullets title="Where your resume is thin for this job" items={prepare.resume_read?.gaps_or_vague_areas} />
          {answers.some((a) => a.answer.trim()) && (
            <section className="grid gap-2">
              <p className="font-semibold">Your answers</p>
              {answers
                .filter((a) => a.answer.trim())
                .map((a) => (
                  <div key={a.id} className="grid gap-0.5">
                    <p className="text-[var(--muted)]">{a.question}</p>
                    <p>{a.answer}</p>
                  </div>
                ))}
            </section>
          )}
        </div>
      ),
    });
  }
  return tabs;
}

// ─── The page ────────────────────────────────────────────────────────

type Props = { userId: string; open: string | null; job: string | null; resume: string | null };

export function InterviewChat(props: Props) {
  const ready = useBrowserReady();
  const frame = (
    <ChatPage title={TITLE} line={LINE} classicHref={CLASSIC}>
      <section className="chat-inputs min-h-24" aria-hidden="true" />
    </ChatPage>
  );
  if (!ready) return frame;
  return <InterviewGate {...props} frame={frame} />;
}

// A job handed over (?job=, from the Targeted Resume Builder or the jobs list)
// that the chat on this device is not about opens a new chat; the old one stays on the account.
function InterviewGate(props: Props & { frame: ReactNode }) {
  const [startNew] = useState(() => {
    if (!props.job || props.open) return false;
    const local = readChat<InterviewStep, InterviewJob, InterviewState>("interview_strategist", props.userId);
    return !!local?.messages.length && local.extra?.setup?.jobId !== props.job;
  });
  return (
    <AccountChatGate key={props.open ?? ""} tool="interview_strategist" userId={props.userId} open={props.open} placeholder={props.frame} startNew={startNew}>
      <InterviewSession {...props} />
    </AccountChatGate>
  );
}

function InterviewSession({ userId, job, resume }: Props) {
  const [stored] = useState(() => readChat<InterviewStep, InterviewJob, InterviewState>("interview_strategist", userId));
  const [state, setState] = useState<InterviewState>(() => ({ ...EMPTY_STATE, ...(stored?.extra ?? {}), setup: { ...EMPTY_SETUP, ...(stored?.extra?.setup ?? {}) } }));
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);
  const update = (change: (prev: InterviewState) => InterviewState) => {
    const next = change(latest.current);
    latest.current = next;
    setState(next);
    return next;
  };

  const [voice, setVoice] = useVoiceSettings();
  const [voiceAt, setVoiceAt] = useState<string | null>(null);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [master, setMaster] = useState<MasterOption | null>(null);
  const [changingMaster, setChangingMaster] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [fromLink, setFromLink] = useState<LoadedPosting | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [intake, setIntake] = useState<{ id: number; start: IntakeStart } | null>(null);
  const [exporting, setExporting] = useState<"download" | "save" | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [handedJob, setHandedJob] = useState<string | null>(null);
  const [heard, setHeard] = useState<{ id: number; text: string } | null>(null);
  const [docOpen, setDocOpen] = useState(() => isWideNow() && !!stored?.extra?.pkg);
  const [docTab, setDocTab] = useState(() => (stored?.extra?.review ? "debrief" : "card"));

  const setup = state.setup;
  const chat = useChatSession<InterviewStep, InterviewJob, InterviewState>({
    tool: "interview_strategist",
    userId,
    initial: stored,
    extra: state,
    context: () => interviewContext(latest.current),
    title: () => (latest.current.prepare ? interviewName(latest.current.setup) : ""),
    jobOf: () => latest.current.setup.jobId,
  });
  const { messages, busy } = chat;
  const working = !!busy;

  useEffect(() => {
    fetch("/api/resume-artifacts")
      .then((r) => (r.ok ? r.json() : { artifacts: [] }))
      .then((data: { artifacts?: Artifact[] }) => setArtifacts(data.artifacts ?? []))
      .catch(() => {});
    return () => stopSpeaking();
  }, []);

  // ?job=<id>&resume=<artifact id>: the job and the resume built for it fill
  // in the setup, unless this chat has already started on a job.
  useEffect(() => {
    if (!job) return;
    let live = true;
    const url = new URL(window.location.href);
    url.searchParams.delete("job");
    url.searchParams.delete("resume");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    if (latest.current.prepare) return;
    void fetchJob(job).then((found) => {
      if (!live || !found || latest.current.prepare) return;
      setHandedJob(found.id);
      update((prev) => ({
        ...prev,
        setup: {
          ...prev.setup,
          title: found.title ?? prev.setup.title,
          company: found.company ?? prev.setup.company,
          posting: found.posting_text ?? prev.setup.posting,
          link: found.link ?? "",
          jobId: found.id,
          resume: resume && /^[0-9a-f-]{36}$/i.test(resume) ? `artifact:${resume}` : prev.setup.resume,
        },
      }));
    });
    return () => {
      live = false;
    };
    // Once, as the chat opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setSetup = (change: Partial<InterviewSetup>) => update((prev) => ({ ...prev, setup: { ...prev.setup, ...change } }));
  const notice = (text: string, tone: "info" | "error" = "error") => chat.push({ id: newId(), role: "assistant", kind: "notice", tone, text });
  const jobNow = (): InterviewJob => ({ title: latest.current.setup.title, company: latest.current.setup.company });

  function resumePayload(s: InterviewSetup) {
    if (s.resume === "paste") return { pastedResumeText: s.pasted };
    if (s.resume.startsWith("artifact:")) return { resumeArtifactId: s.resume.slice(9) };
    return {};
  }

  async function call<T>(body: Record<string, unknown>, signal: AbortSignal): Promise<{ ok: true; data: T } | { ok: false; error: string; stopped?: boolean }> {
    const s = latest.current.setup;
    try {
      const res = await fetch("/api/tools/interview-strategist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle: s.title.trim(), company: s.company.trim() || null, ...body }),
        signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: typeof data.error === "string" ? data.error : CHAT_ERRORS.friendly };
      return { ok: true, data: data as T };
    } catch {
      return signal.aborted ? { ok: false, error: RUN_STOPPED, stopped: true } : { ok: false, error: CHAT_ERRORS.offline };
    }
  }

  const fail = (result: { error: string; stopped?: boolean }) => chat.push({ id: newId(), role: "assistant", kind: "notice", tone: result.stopped ? "info" : "error", text: result.error });

  // ── Step 1: read the role ──
  async function getReady(given: LoadedPosting | null = null) {
    if (working) return;
    setIntake(null);
    setInputError(null);
    let s = latest.current.setup;
    if (given) s = setSetup({ posting: given.text, title: s.title.trim() || given.title || "", company: s.company.trim() || given.company || "" }).setup;
    const problem = setupProblem(s);
    if (problem) {
      setInputError(problem);
      return;
    }
    const signal = chat.begin();
    // A link and an empty box: read the posting first.
    if (!s.posting.trim()) {
      chat.setBusy({ kind: "run", label: "Reading the posting from your link" });
      const read = await readPostingFromLink(s.link);
      chat.setBusy(null);
      if (signal.aborted) return;
      if (!read.ok) return askForPosting({ stage: "rescue", lead: read.error });
      if (read.posting.check?.looksOff) return askForPosting({ stage: "confirm", posting: read.posting, reasons: read.posting.check.reasons });
      setFromLink(read.posting);
      s = setSetup({ posting: read.posting.text, title: s.title.trim() || read.posting.title || "", company: s.company.trim() || read.posting.company || "" }).setup;
      const again = setupProblem(s);
      if (again) {
        update((prev) => ({ ...prev, collapsed: false }));
        setInputError(again);
        return;
      }
    }

    chat.push({ id: newId(), role: "user", text: `Get ready for: ${interviewName(s)}`, action: true });
    setFocusKey((k) => k + 1);
    chat.setBusy({ kind: "run", label: "Reading the posting and your resume", detail: "Finding what this interview will turn on, and what a real interviewer would probe. Usually 20 to 60 seconds." });
    const result = await call<Prepare & { jobId?: string | null }>({ stage: "prepare", jobDescriptionText: s.posting, jobId: s.jobId, link: s.link.trim() || null, ...resumePayload(s) }, signal);
    chat.setBusy(null);
    if (!result.ok) return fail(result);
    const { jobId, ...prepare } = result.data;
    const next = update((prev) => ({ ...prev, setup: { ...prev.setup, jobId: jobId ?? prev.setup.jobId }, collapsed: true, prepare, answers: [], pkg: null, mock: null, review: null }));
    window.dispatchEvent(new Event("mv:job-changed"));
    const job = jobNow();
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "read", prepare }, inputs: job });
    const first = nextQuestion(prepare, []);
    if (first) {
      chat.push({
        id: newId(),
        role: "assistant",
        kind: "text",
        local: true,
        text: `A few questions first, so your package is built on your real stories, not guesses. Answer in a sentence or two, typed or out loud with the microphone. Skipping one is fine: it gets flagged as a risk instead.`,
      });
      chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "ask", ...first }, inputs: job });
    } else {
      await buildPackage(next.answers);
    }
  }

  function askForPosting(start: IntakeStart) {
    setIntake((prev) => ({ id: (prev?.id ?? 0) + 1, start }));
    setFocusKey((k) => k + 1);
  }

  // ── Step 2: the questions, one at a time ──
  function answerQuestion(text: string, skipped = false) {
    const q = nextQuestion(latest.current.prepare, latest.current.answers);
    if (!q) return;
    chat.push({ id: newId(), role: "user", text: skipped ? "Skip this one" : text, paste: !skipped, action: skipped });
    const next = update((prev) => ({ ...prev, answers: [...prev.answers, { id: q.id, question: q.question, answer: skipped ? "" : text }] }));
    const after = nextQuestion(next.prepare, next.answers);
    if (after) chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "ask", ...after }, inputs: jobNow() });
    else void buildPackage(next.answers);
  }

  function skipRest() {
    const prepare = latest.current.prepare;
    if (!prepare) return;
    chat.push({ id: newId(), role: "user", text: "Skip the rest", action: true });
    const done = new Set(latest.current.answers.map((a) => a.id));
    const rest = (prepare.clarifying_questions ?? []).filter((q) => !done.has(q.id)).map((q) => ({ id: q.id, question: q.question, answer: "" }));
    const next = update((prev) => ({ ...prev, answers: [...prev.answers, ...rest] }));
    void buildPackage(next.answers);
  }

  // ── Step 3: the package ──
  async function buildPackage(answers: Answer[]) {
    const s = latest.current.setup;
    const prepare = latest.current.prepare;
    if (!prepare) return;
    const signal = chat.begin();
    setFocusKey((k) => k + 1);
    chat.setBusy({ kind: "run", label: "Building your interview package", detail: "Your battle card, the likely questions with strong answers from your own stories, and the day of the interview. Usually 30 to 90 seconds." });
    const result = await call<{ package: Package }>(
      {
        stage: "package",
        jobDescriptionText: s.posting,
        ...resumePayload(s),
        roleAnalysis: prepare.role_analysis ?? {},
        answers: answers.map((a) => ({ question: a.question, answer: a.answer })),
        attirePreference: s.attire,
      },
      signal,
    );
    chat.setBusy(null);
    if (!result.ok) return fail(result);
    update((prev) => ({ ...prev, pkg: result.data.package, review: null }));
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "package", pkg: result.data.package }, inputs: jobNow() });
    setDocTab("card");
    if (isWideNow()) setDocOpen(true);
  }

  // ── Step 4: the mock interview ──
  function startMock() {
    if (working || !latest.current.pkg) return;
    // Phones speak only after a tap: this tap lets the first question be heard.
    if (voice.autoRead) unlockSpeech();
    update((prev) => ({ ...prev, mock: { transcript: [], done: false, total: 6 }, review: null }));
    chat.push({ id: newId(), role: "user", text: "Start the mock interview", action: true });
    chat.push({
      id: newId(),
      role: "assistant",
      kind: "text",
      local: true,
      text: "Your mock interview: six questions, about ten minutes. Answer as you would in the room, out loud with the microphone or typed. After each answer you get short feedback, and a debrief at the end.",
    });
    void mockTurn([]);
  }

  async function mockTurn(transcript: Turn[]) {
    const pkg = latest.current.pkg;
    if (!pkg) return;
    const signal = chat.begin();
    setFocusKey((k) => k + 1);
    chat.setBusy({ kind: "run", label: transcript.length === 0 ? "Your interviewer is getting ready" : "Your interviewer is listening" });
    const result = await call<{ feedback: Feedback | null; nextQuestion: string | null; done: boolean; questionNumber: number; totalQuestions: number }>({ stage: "mock_turn", briefing: pkg, transcript }, signal);
    chat.setBusy(null);
    if (!result.ok) return fail(result);
    const data = result.data;
    if (data.feedback && transcript.length > 0) chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "feedback", feedback: data.feedback }, inputs: jobNow() });
    if (data.nextQuestion) {
      const n = Math.min(data.questionNumber, data.totalQuestions);
      update((prev) => ({ ...prev, mock: { transcript: [...transcript, { role: "interviewer", text: data.nextQuestion as string }], done: false, total: data.totalQuestions } }));
      chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "interviewer", text: data.nextQuestion, n, total: data.totalQuestions }, inputs: jobNow() });
      if (voice.autoRead) speak(data.nextQuestion, voice);
    }
    if (data.done || !data.nextQuestion) {
      update((prev) => ({ ...prev, mock: { transcript, done: true, total: data.totalQuestions } }));
      await writeDebrief(transcript);
    }
  }

  function answerMock(text: string) {
    const mock = latest.current.mock;
    if (!mock) return;
    stopSpeaking();
    chat.push({ id: newId(), role: "user", text, paste: true });
    const transcript: Turn[] = [...mock.transcript, { role: "candidate", text }];
    update((prev) => ({ ...prev, mock: { ...mock, transcript } }));
    void mockTurn(transcript);
  }

  function endMock() {
    const mock = latest.current.mock;
    if (!mock || answeredCount(mock) < 1) return;
    stopSpeaking();
    chat.push({ id: newId(), role: "user", text: "End here", action: true });
    // The question left unanswered is dropped.
    const transcript = mock.transcript.at(-1)?.role === "interviewer" ? mock.transcript.slice(0, -1) : mock.transcript;
    update((prev) => ({ ...prev, mock: { ...mock, transcript, done: true } }));
    void writeDebrief(transcript);
  }

  async function writeDebrief(transcript: Turn[]) {
    const pkg = latest.current.pkg;
    if (!pkg || transcript.length < 2) return;
    const signal = chat.begin();
    setFocusKey((k) => k + 1);
    chat.setBusy({ kind: "run", label: "Writing your debrief", detail: "Scoring the practice and reworking the answers that need it. Usually 20 to 60 seconds." });
    const result = await call<{ review: Review }>({ stage: "mock_review", briefing: pkg, transcript }, signal);
    chat.setBusy(null);
    if (!result.ok) return fail(result);
    update((prev) => ({ ...prev, review: result.data.review }));
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "debrief", review: result.data.review }, inputs: jobNow() });
    setDocTab("debrief");
    if (isWideNow()) setDocOpen(true);
  }

  // ── The reply box ──
  const mode = replyMode(state);
  function onSend(text: string) {
    if (mode === "clarify") return answerQuestion(text);
    if (mode === "mock") return answerMock(text);
    void chat.ask(text);
  }
  function onSuggestion(s: string) {
    if (s === SKIP_ONE) return answerQuestion("", true);
    if (s === SKIP_REST) return skipRest();
    if (s === END_MOCK) return endMock();
    void chat.ask(s);
  }

  // What to do when a step failed or the page was reloaded part way.
  const lastQuestion = state.mock?.transcript.at(-1);
  const resume_: { label: string; run: () => void } | null = working
    ? null
    : state.prepare && !state.pkg && !nextQuestion(state.prepare, state.answers)
      ? { label: "Build my interview package", run: () => void buildPackage(latest.current.answers) }
      : state.mock && !state.mock.done && (lastQuestion?.role === "candidate" || state.mock.transcript.length === 0)
        ? { label: "Try again", run: () => void mockTurn(latest.current.mock?.transcript ?? []) }
        : state.mock?.done && !state.review && state.mock.transcript.length >= 2
          ? { label: "Write my debrief", run: () => void writeDebrief(latest.current.mock?.transcript ?? []) }
          : null;

  async function exportChat(modeOf: "download" | "save") {
    setExporting(modeOf);
    const result = await chat.exportChat(modeOf, interviewTranscript(messages, latest.current.prepare ? jobNow() : null));
    setExporting(null);
    if (!result.ok) notice(result.error);
    else if (modeOf === "save") chat.push({ id: newId(), role: "assistant", kind: "notice", tone: "success", text: `Saved to My Files as ${result.fileName}.`, href: "/app/documents", hrefLabel: "Open My Files" });
  }

  function clearPage() {
    stopSpeaking();
    update(() => EMPTY_STATE);
    setIntake(null);
    setDocOpen(false);
    setVoiceAt(null);
    setFromLink(null);
    setPasting(false);
    setInputError(null);
  }

  function newChat() {
    if (messages.length > 0 && !chat.onAccount && !window.confirm("Start a new chat? This one is cleared from this device. Download or save it first if you want to keep it.")) return;
    chat.reset();
    clearPage();
  }

  async function deleteThisChat() {
    const ok = await chat.remove();
    if (ok) clearPage();
    return ok;
  }

  function openPanel(tab: string) {
    setDocTab(tab);
    setDocOpen(true);
  }

  const name = interviewName(setup);
  const tabs = state.prepare ? packageTabs(state, voice, state.answers) : [];
  const doc: ChatDoc | null = tabs.length
    ? { open: docOpen, onOpenChange: setDocOpen, title: name, tab: tabs.some((t) => t.id === docTab) ? docTab : tabs[0].id, onTab: setDocTab, tabs }
    : null;
  const readiness = readinessLine(state.review);
  const status: ChatStatus | null = state.pkg
    ? {
        label: (
          <>
            <strong>{name}</strong>
            {readiness ? ` · Practice: ${readiness}` : " · Package ready"}
          </>
        ),
        action: "Open",
        onClick: () => openPanel(state.review ? "debrief" : "card"),
      }
    : null;

  const asked = messages.flatMap((m) => (m.role === "user" && !m.action && !m.paste ? [m.text] : []));
  const lastMsg = messages.at(-1);
  const suggestions =
    working || (lastMsg?.role === "assistant" && lastMsg.kind === "text" && !!lastMsg.error)
      ? []
      : interviewSuggestions({ mode, hasPackage: !!state.pkg, hasReview: !!state.review, answered: answeredCount(state.mock), asked });
  const canExport = messages.some((m) => m.role === "user" || (m.role === "assistant" && m.kind !== "notice"));
  const placeholder = mode === "clarify" ? "Your answer, in a sentence or two..." : mode === "mock" ? "Your answer, as you would say it..." : state.pkg ? "Ask about your interview..." : "Ask a question...";
  const canListen = getRecognition() !== null;
  const voiceButton = (id: string) =>
    speechOut() ? (
      <button type="button" className="text-xs font-semibold text-[var(--accent)] underline" aria-expanded={voiceAt === id} onClick={() => setVoiceAt(voiceAt === id ? null : id)}>
        <Settings2 size={12} className="mr-1 inline" aria-hidden="true" />
        Voice
      </button>
    ) : null;

  function card(m: Extract<Msg, { kind: "result" }>) {
    const step = m.result;
    switch (step.step) {
      case "read": {
        const cares = step.prepare.role_analysis?.what_the_hiring_manager_cares_about ?? [];
        const best = step.prepare.resume_read?.strongest_evidence?.[0];
        return (
          <BotMessage>
            <p className="text-base font-bold leading-snug">What this interview will turn on</p>
            {cares.length > 0 && (
              <ul>
                {cares.slice(0, 3).map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            )}
            {best && (
              <p className="text-sm">
                <span className="font-semibold">Your strongest evidence:</span> {best}
              </p>
            )}
            <div>
              <button type="button" className={small} onClick={() => openPanel("read")}>
                <PanelRight size={13} aria-hidden="true" />
                See the full read
              </button>
            </div>
          </BotMessage>
        );
      }
      case "ask":
        return (
          <BotMessage>
            <p className="chat-kicker">
              Question {step.n} of {step.total}
            </p>
            <p className="font-semibold">{step.question}</p>
            {step.why && <p className="text-sm text-[var(--muted)]">{step.why}</p>}
          </BotMessage>
        );
      case "package": {
        const card = step.pkg.battle_card ?? {};
        return (
          <BotMessage>
            <p className="text-base font-bold leading-snug">Your interview package is ready</p>
            {card.lead_story && (
              <p className="text-sm">
                <span className="font-semibold">Lead with:</span> {card.lead_story.length > 220 ? `${card.lead_story.slice(0, 220).trim()}...` : card.lead_story}
              </p>
            )}
            {card.biggest_risk && (
              <p className="text-sm">
                <span className="font-semibold">Biggest risk:</span> {card.biggest_risk}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={small} onClick={() => openPanel("card")}>
                <PanelRight size={13} aria-hidden="true" />
                Open the package
              </button>
              {!state.mock && (
                <button type="button" className={smallPrimary} disabled={working} onClick={startMock}>
                  Start the mock interview
                </button>
              )}
              {voiceButton(m.id)}
            </div>
          </BotMessage>
        );
      }
      case "interviewer":
        return (
          <BotMessage>
            <p className="chat-kicker">
              Interviewer · Question {step.n} of {step.total}
            </p>
            <p className="whitespace-pre-line">{step.text}</p>
            <div className="flex flex-wrap items-center gap-3">
              {speechOut() && (
                <button type="button" className="text-xs font-semibold text-[var(--accent)] underline" onClick={() => speak(step.text, voice)}>
                  <Volume2 size={12} className="mr-1 inline" aria-hidden="true" />
                  Hear it again
                </button>
              )}
              {voiceButton(m.id)}
            </div>
          </BotMessage>
        );
      case "feedback":
        return (
          <div className="chat-feedback text-sm">
            {step.feedback.what_worked && (
              <p>
                <span className="font-semibold">What worked:</span> {step.feedback.what_worked}
              </p>
            )}
            {step.feedback.what_to_fix && (
              <p>
                <span className="font-semibold">Fix:</span> {step.feedback.what_to_fix}
              </p>
            )}
            {step.feedback.stronger_version && (
              <details className="chat-fold">
                <summary>A stronger version</summary>
                <p className="pt-1.5 text-[var(--muted)]">{step.feedback.stronger_version}</p>
              </details>
            )}
          </div>
        );
      case "debrief": {
        const line = readinessLine(step.review);
        const top = step.review.top_three_improvements?.[0];
        return (
          <BotMessage>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-base font-bold leading-snug">Your debrief</p>
              {line && <span className="tool-badge tool-badge-success">{line}</span>}
            </div>
            {step.review.summary && <p>{step.review.summary}</p>}
            {top && (
              <p className="text-sm">
                <span className="font-semibold">Work on first:</span> {top}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={small} onClick={() => openPanel("debrief")}>
                <PanelRight size={13} aria-hidden="true" />
                See your scores and reworked answers
              </button>
              <button type="button" className={smallPrimary} disabled={working} onClick={startMock}>
                Run it again
              </button>
            </div>
          </BotMessage>
        );
      }
    }
  }

  const resumeChoice = setup.resume;
  return (
    <ChatPage
      title={TITLE}
      line={LINE}
      classicHref={CLASSIC}
      actions={{ canExport, exporting, onDownload: () => void exportChat("download"), onSave: () => void exportChat("save"), onNew: newChat }}
      status={status}
      doc={doc}
      notice={<JobLine jobId={setup.jobId} />}
    >
      {/* ── Inputs ─────────────────────────────────────────────── */}
      <section className="chat-inputs" aria-label="Your inputs">
        {state.collapsed && state.prepare ? (
          <div className="chat-inputs-summary">
            <p className="min-w-0 flex-1 truncate text-sm">
              <span className="font-semibold">Getting ready for:</span> <span className="text-[var(--muted)]">{name}</span>
            </p>
            <button type="button" className="btn btn-secondary !min-h-9 shrink-0 !px-3 !py-1 text-xs" onClick={() => update((prev) => ({ ...prev, collapsed: false }))}>
              Edit
            </button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void getReady();
            }}
          >
            {setup.jobId && handedJob === setup.jobId && !state.prepare ? (
              <div className="flex items-center gap-2 text-sm">
                <span className="shrink-0 font-medium">The job:</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
                <button type="button" className="btn btn-secondary !min-h-8 shrink-0 !px-2.5 !py-0.5 text-xs" onClick={() => setHandedJob(null)}>
                  Change
                </button>
              </div>
            ) : (
              <>
                <JobLinkField
                  value={setup.link}
                  onChange={(value) => {
                    setInputError(null);
                    setSetup({ link: value, jobId: null, posting: fromLink && setup.posting === fromLink.text ? "" : setup.posting });
                    setFromLink(null);
                  }}
                  disabled={working}
                  note={fromLink ? postingSummary(fromLink) : null}
                  error={null}
                  id="interview-chat-link"
                />
                {pasting || (setup.posting && !fromLink) ? (
                  <label className="block space-y-1">
                    <span className="text-sm font-medium">The whole posting{setup.link.trim() ? " (or leave empty to use the link)" : ""}</span>
                    <textarea className="input min-h-32 resize-y" value={setup.posting} onChange={(e) => setSetup({ posting: e.target.value, jobId: null })} placeholder="Paste the complete posting: title, duties, requirements, and qualifications." />
                  </label>
                ) : (
                  <button type="button" className="w-fit text-sm font-semibold text-[var(--accent)] underline" onClick={() => setPasting(true)}>
                    <ClipboardPaste size={14} className="mr-1 inline" aria-hidden="true" />
                    Or paste the whole posting
                  </button>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-sm font-medium">Job title</span>
                    <input className="input" value={setup.title} onChange={(e) => setSetup({ title: e.target.value })} placeholder={setup.link.trim() && !setup.posting ? "Read from the link if left empty" : "e.g. Operations Manager"} />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-sm font-medium">Company</span>
                    <input className="input" value={setup.company} onChange={(e) => setSetup({ company: e.target.value })} placeholder="e.g. Acme Logistics" />
                  </label>
                </div>
              </>
            )}

            <label className="block space-y-1">
              <span className="text-sm font-medium">The resume you applied with</span>
              <select className="input" value={resumeChoice} onChange={(e) => setSetup({ resume: e.target.value })}>
                <option value="master">My master resume</option>
                {artifacts.map((a) => (
                  <option key={a.id} value={`artifact:${a.id}`}>
                    {a.title} ({new Date(a.created_at).toLocaleDateString()})
                  </option>
                ))}
                {resumeChoice.startsWith("artifact:") && !artifacts.some((a) => `artifact:${a.id}` === resumeChoice) && <option value={resumeChoice}>The resume built for this job</option>}
                <option value="paste">Paste a resume</option>
              </select>
            </label>
            {resumeChoice === "master" && (
              <div className="grid gap-1">
                <div className="flex items-center gap-2 text-sm">
                  <span className="shrink-0 font-medium">Your master resume:</span>
                  <span className="min-w-0 flex-1 truncate font-semibold" title={master ? originLine(master) : undefined}>
                    {master ? master.name : "None chosen"}
                  </span>
                  <button type="button" className="btn btn-secondary !min-h-8 shrink-0 !px-2.5 !py-0.5 text-xs" onClick={() => setChangingMaster((v) => !v)} aria-expanded={changingMaster}>
                    {changingMaster ? "Done" : master ? "Change" : "Choose"}
                  </button>
                </div>
                <div hidden={!changingMaster}>
                  <MasterResumePicker onSelect={setMaster} purpose="The interview prep is built from this resume. Pick the resume you built for this job instead, if you made one." />
                </div>
              </div>
            )}
            {resumeChoice === "paste" && (
              <textarea className="input min-h-28 resize-y" value={setup.pasted} onChange={(e) => setSetup({ pasted: e.target.value })} placeholder="Paste the resume you applied with." />
            )}
            <label className="block space-y-1">
              <span className="text-sm font-medium">What to wear, suggestions for</span>
              <select className="input" value={setup.attire} onChange={(e) => setSetup({ attire: e.target.value as Attire })}>
                {ATTIRE.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            {inputError && <p className="tool-text-error text-sm font-medium">{inputError}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn btn-primary" type="submit" disabled={working}>
                {state.prepare ? "Start Over With This Job" : "Get Ready"}
              </button>
              {state.prepare && (
                <button type="button" className="btn btn-secondary" onClick={() => update((prev) => ({ ...prev, collapsed: true }))}>
                  Cancel
                </button>
              )}
              <span className="text-xs text-[var(--muted)]">Uses {resumeLabel(resumeChoice, artifacts, master?.name ?? null)}.</span>
            </div>
          </form>
        )}
      </section>

      {/* ── Chat ───────────────────────────────────────────────── */}
      <ChatShell
        title="Conversation"
        working={working}
        onStop={() => {
          stopSpeaking();
          chat.stop();
        }}
        onSend={onSend}
        suggestions={suggestions}
        onSuggestion={onSuggestion}
        placeholder={placeholder}
        focusKey={focusKey}
        startAtEnd={messages.length > 0}
        composerTool={canListen && mode !== "chat" ? <MicButton append={(text) => setHeard((prev) => ({ id: (prev?.id ?? 0) + 1, text }))} /> : undefined}
        insert={heard}
        footer={
          messages.length === 0 ? (
            <ContinueChat tool="interview_strategist" />
          ) : chat.onAccount && !working ? (
            <ChatKept savedAt={chat.accountSavedAt} onNew={newChat} onSaveCopy={() => void exportChat("save")} saving={exporting === "save"} onDelete={deleteThisChat} />
          ) : null
        }
      >
        <BotMessage>
          <p>
            Give me the job and the resume you applied with, and I get you ready: what this interview will turn on, a battle card and your two-minute pitch, the questions to expect with strong answers from your own stories, and a spoken mock interview with a debrief.
          </p>
          <p className="text-[var(--muted)]">Add the job above and tap <strong>Get Ready</strong>. Then ask me anything about the interview.</p>
        </BotMessage>

        {messages.map((m) => {
          let body: ReactNode;
          if (m.role === "user") {
            const long = m.text.length > 600;
            body = <p className="chat-msg-user">{long ? `${m.text.slice(0, 280).trim()}... (${m.text.length.toLocaleString("en-US")} characters)` : m.text}</p>;
          } else if (m.kind === "notice") {
            body = (
              <p className="chat-notice" data-tone={m.tone} role={m.tone === "error" ? "alert" : undefined}>
                {m.text}
                {m.href && (
                  <>
                    {" "}
                    <Link href={m.href} className="font-semibold underline">
                      {m.hrefLabel}
                    </Link>
                  </>
                )}
              </p>
            );
          } else if (m.kind === "result") {
            body = card(m);
          } else {
            body = (
              <BotMessage>
                {m.text ? (
                  <ChatText text={m.text} streaming={m.streaming} />
                ) : m.streaming ? (
                  <span className="chat-typing" aria-label="Writing">
                    <span />
                    <span />
                    <span />
                  </span>
                ) : null}
                {m.stopped && <p className="text-xs text-[var(--muted)]">Stopped.</p>}
                {m.error && (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="tool-text-error text-sm">{m.error}</p>
                    {m.question && (
                      <button type="button" className={small} disabled={working} onClick={() => void chat.ask(m.question!, m.id)}>
                        Try again
                      </button>
                    )}
                  </div>
                )}
              </BotMessage>
            );
          }
          return (
            <div key={m.id} className="contents">
              {body}
              {voiceAt === m.id && <VoicePanel settings={voice} onChange={setVoice} />}
            </div>
          );
        })}

        {intake && (
          <PostingIntake
            key={intake.id}
            start={intake.start}
            askTitle
            onUse={(p) => {
              if (p.url) setFromLink(p);
              void getReady(p);
            }}
            onClose={() => setIntake(null)}
            disabled={working}
          />
        )}

        {resume_ && (
          <div>
            <button type="button" className={smallPrimary} onClick={resume_.run}>
              {resume_.label}
            </button>
          </div>
        )}

        {busy?.kind === "run" && <LoadingBlock task={busy.label} detail={busy.detail} />}
      </ChatShell>
    </ChatPage>
  );
}

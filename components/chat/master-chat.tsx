"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Download, FileText, PanelRight, X } from "lucide-react";
import { AccountChatGate } from "@/components/chat/account-chat-gate";
import { BotMessage } from "@/components/chat/bot-message";
import { ChatKept, ContinueChat } from "@/components/chat/chat-kept";
import { ChatPage, type ChatStatus } from "@/components/chat/chat-page";
import { ChatShell } from "@/components/chat/chat-shell";
import { ChatText } from "@/components/chat/chat-text";
import { isWideNow, type ChatDoc } from "@/components/chat/doc-panel";
import { MicButton } from "@/components/chat/mic-button";
import { CHAT_ERRORS, newId, readChat, useBrowserReady, useChatSession, type ChatMessage } from "@/components/chat/use-chat-session";
import { getRecognition } from "@/components/chat/voice";
import { LoadingBlock } from "@/components/tools/loading-block";
import {
  buildQuestions,
  builtFromLine,
  EMPTY_MASTER,
  givenAnswers,
  hasRecords,
  masterContext,
  masterSuggestions,
  newAnswers,
  nextMasterQuestion,
  recordSummary,
  SKIP_ONE,
  SKIP_REST,
  type MasterBuild,
  type MasterRun,
  type MasterState,
  type MasterStep,
  type RecordRow,
  type RecordSummary,
} from "@/lib/chat/master";
import { masterTranscript } from "@/lib/chat/master-transcript";

// The Master Resume Builder as a chat (docs/AI_TOOLS_PRD.md, Phase 6b). The
// page shows which records it found and builds the draft from them. The
// draft opens in the panel with Download Word and "Use this draft as my
// master". The questions the records left open are asked one at a time in
// the reply box; one tap rebuilds the draft with the member's answers. Any
// other message is a follow-up question, which may suggest wording for the
// member's Word copy, built only from their records and answers.

type Msg = ChatMessage<MasterStep, MasterRun>;

const TITLE = "Master Resume Builder";
const LINE = "Build the master resume every other tool builds on.";
const CLASSIC = "/app/tools/fitrep-bullets?view=classic";
const LONG_RUN = "Two to four minutes. Keep this page open. If your phone locks or you leave, the draft still saves to My Files.";
const LOST = "If it finished on our end, the draft is in My Files.";

const small = "btn btn-secondary !min-h-9 !px-3 !py-1 text-xs";
const smallPrimary = "btn btn-primary !min-h-9 !px-3 !py-1 text-xs";

function RecordRows({ records }: { records: RecordSummary }) {
  const rows: { label: string; ready: boolean; detail: string }[] = [
    { label: "FITREPs and EVALs", ready: records.fitreps > 0, detail: records.fitreps > 0 ? `${records.fitreps} ready` : "None yet" },
    { label: "VMET", ready: records.vmet, detail: records.vmet ? "Ready" : "None yet" },
    { label: "JST", ready: records.jst, detail: records.jst ? "Ready" : "None yet" },
    { label: "Award write-ups", ready: records.awards > 0, detail: records.awards > 0 ? `${records.awards} ready` : "Optional" },
    { label: "LinkedIn profile", ready: records.linkedin > 0, detail: records.linkedin > 0 ? "Ready" : "Optional" },
  ];
  return (
    <ul className="chat-records" aria-label="Your records">
      {rows.map((r) => (
        <li key={r.label} data-ready={r.ready ? "true" : undefined}>
          {r.ready ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
          <span className="flex-1">{r.label}</span>
          <span className="text-xs text-[var(--muted)]">{r.detail}</span>
        </li>
      ))}
    </ul>
  );
}

type Props = { userId: string; open: string | null; role: string | null };

export function MasterChat(props: Props) {
  const ready = useBrowserReady();
  const frame = (
    <ChatPage title={TITLE} line={LINE} classicHref={CLASSIC}>
      <section className="chat-inputs min-h-24" aria-hidden="true" />
    </ChatPage>
  );
  if (!ready) return frame;
  return (
    <AccountChatGate key={props.open ?? ""} tool="fitrep_bullets" userId={props.userId} open={props.open} placeholder={frame}>
      <MasterSession {...props} />
    </AccountChatGate>
  );
}

function MasterSession({ userId, role }: Props) {
  const [stored] = useState(() => readChat<MasterStep, MasterRun, MasterState>("fitrep_bullets", userId));
  const [state, setState] = useState<MasterState>(() => ({ ...EMPTY_MASTER, ...(stored?.extra ?? {}), role: stored?.extra?.role || role || "" }));
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);
  const update = (change: (prev: MasterState) => MasterState) => {
    const next = change(latest.current);
    latest.current = next;
    setState(next);
    return next;
  };

  const [records, setRecords] = useState<RecordSummary | null>(null);
  const [recordsFailed, setRecordsFailed] = useState(false);
  const [choosing, setChoosing] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [exporting, setExporting] = useState<"download" | "save" | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [heard, setHeard] = useState<{ id: number; text: string } | null>(null);
  const [docOpen, setDocOpen] = useState(() => isWideNow() && !!stored?.extra?.build);
  const [docTab, setDocTab] = useState("draft");

  const chat = useChatSession<MasterStep, MasterRun, MasterState>({
    tool: "fitrep_bullets",
    userId,
    initial: stored,
    extra: state,
    context: () => masterContext(latest.current),
    title: () => (latest.current.build ? `Master resume${latest.current.role.trim() ? `, ${latest.current.role.trim()}` : ""}` : ""),
  });
  const { messages, busy } = chat;
  const working = !!busy;

  useEffect(() => {
    let live = true;
    fetch("/api/documents", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("documents"))))
      .then((data: { documents?: RecordRow[] }) => {
        if (live) setRecords(recordSummary(data.documents ?? []));
      })
      .catch(() => {
        if (live) setRecordsFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);

  // ── Build, or rebuild with the member's answers ──
  async function build(withAnswers: boolean) {
    if (working) return;
    const now = latest.current;
    const answers = withAnswers ? givenAnswers(now.answers) : [];
    chat.push({ id: newId(), role: "user", text: withAnswers ? `Rebuild my master resume with my ${answers.length === 1 ? "answer" : `${answers.length} answers`}` : "Build my master resume", action: true });
    setFocusKey((k) => k + 1);
    const signal = chat.begin();
    chat.setBusy({ kind: "run", label: withAnswers ? "Rebuilding your master resume with your answers" : "Building your master resume from your records", detail: LONG_RUN });
    let data: (MasterBuild & { error?: string }) | null = null;
    let failure: string | null = null;
    try {
      const res = await fetch("/api/tools/fitrep-bullets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "master_resume", targetRole: now.role.trim() || null, ...(answers.length ? { memberAnswers: answers.map((a) => ({ question: a.question, answer: a.answer })) } : {}) }),
        signal,
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) data = json as MasterBuild;
      else failure = typeof json.error === "string" ? json.error : CHAT_ERRORS.friendly;
    } catch {
      failure = signal.aborted ? `Stopped. ${LOST}` : `${CHAT_ERRORS.offline} ${LOST}`;
    }
    chat.setBusy(null);
    if (!data) {
      chat.push({ id: newId(), role: "assistant", kind: "notice", tone: signal.aborted ? "info" : "error", text: failure ?? CHAT_ERRORS.friendly, href: "/app/documents", hrefLabel: "Open My Files" });
      return;
    }
    const built: MasterBuild = {
      artifactId: data.artifactId,
      master_resume: data.master_resume,
      validation_questions: Array.isArray(data.validation_questions) ? data.validation_questions : [],
      career_timeline: Array.isArray(data.career_timeline) ? data.career_timeline : [],
      fitrepDocsDetected: data.fitrepDocsDetected,
      fitrepDocsIncluded: data.fitrepDocsIncluded,
      fitrepDocsTruncated: data.fitrepDocsTruncated,
      autosaveWarning: data.autosaveWarning ?? null,
    };
    const next = update((prev) => ({ ...prev, build: built, round: prev.round + 1, collapsed: true }));
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "built", build: built, round: next.round }, inputs: { role: next.role } });
    setDocTab("draft");
    if (isWideNow()) setDocOpen(true);
    const first = nextMasterQuestion(next);
    if (first) {
      chat.push({
        id: newId(),
        role: "assistant",
        kind: "text",
        local: true,
        text: `Your records leave ${first.total === 1 ? "one thing" : `${first.total} things`} unclear. Answer what you can in a sentence or two, typed or out loud. Then I can rebuild the draft with your answers. Skip anything you would rather fix in Word.`,
      });
      chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "ask", ...first }, inputs: { role: next.role } });
    } else {
      chat.push({ id: newId(), role: "assistant", kind: "text", local: true, text: "Your records answered everything the draft needed. Open it, polish it in Word in your own words, or ask me about any line." });
    }
  }

  // ── The questions, one at a time ──
  function answer(text: string, skipped = false) {
    const q = nextMasterQuestion(latest.current);
    if (!q) return;
    chat.push({ id: newId(), role: "user", text: skipped ? "Skip this one" : text, paste: !skipped, action: skipped });
    const next = update((prev) => ({ ...prev, answers: [...prev.answers, { id: q.id, question: q.question, answer: skipped ? "" : text }] }));
    afterAnswer(next);
  }

  function skipRest() {
    const now = latest.current;
    chat.push({ id: newId(), role: "user", text: "Skip the rest", action: true });
    const done = new Set(now.answers.map((a) => a.id));
    const rest = buildQuestions(now.build, now.round)
      .filter((q) => !done.has(q.id))
      .map((q) => ({ id: q.id, question: q.question, answer: "" }));
    afterAnswer(update((prev) => ({ ...prev, answers: [...prev.answers, ...rest] })));
  }

  function afterAnswer(next: MasterState) {
    const after = nextMasterQuestion(next);
    if (after) {
      chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "ask", ...after }, inputs: { role: next.role } });
      return;
    }
    const added = newAnswers(next).length;
    if (added > 0) chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "rebuild", answered: added }, inputs: { role: next.role } });
    else chat.push({ id: newId(), role: "assistant", kind: "text", local: true, text: "Nothing added this time. Polish the draft in Word, or ask me about any line." });
  }

  async function chooseAsMaster(artifactId: string) {
    setChoosing({ busy: true, error: null });
    const res = await fetch("/api/master-resume", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: `artifact:${artifactId}` }) }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) {
      update((prev) => ({ ...prev, chosen: artifactId }));
      setChoosing({ busy: false, error: null });
    } else {
      setChoosing({ busy: false, error: typeof json.error === "string" ? json.error : "That did not save. Try again." });
    }
  }

  const asking = !!nextMasterQuestion(state);
  function onSend(text: string) {
    if (asking) return answer(text);
    void chat.ask(text);
  }
  function onSuggestion(s: string) {
    if (s === SKIP_ONE) return answer("", true);
    if (s === SKIP_REST) return skipRest();
    void chat.ask(s);
  }

  async function exportChat(mode: "download" | "save") {
    setExporting(mode);
    const result = await chat.exportChat(mode, masterTranscript(messages));
    setExporting(null);
    if (!result.ok) chat.push({ id: newId(), role: "assistant", kind: "notice", tone: "error", text: result.error });
    else if (mode === "save") chat.push({ id: newId(), role: "assistant", kind: "notice", tone: "success", text: `Saved to My Files as ${result.fileName}.`, href: "/app/documents", hrefLabel: "Open My Files" });
  }

  function clearPage() {
    update((prev) => ({ ...EMPTY_MASTER, role: prev.role }));
    setDocOpen(false);
    setChoosing({ busy: false, error: null });
  }

  function newChat() {
    if (messages.length > 0 && !chat.onAccount && !window.confirm("Start a new chat? This one is cleared from this device. Your drafts stay in My Files.")) return;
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

  const current = state.build;
  const isChosen = !!current && state.chosen === current.artifactId;
  const draftActions = (artifactId: string, compact: boolean) => (
    <div className="flex flex-wrap items-center gap-2">
      <a className={compact ? small : "btn btn-secondary text-sm"} href={`/api/resume-artifacts/${artifactId}/download?format=docx`}>
        <Download size={13} aria-hidden="true" />
        Download Word
      </a>
      {current?.artifactId === artifactId &&
        (isChosen ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)]">
            <Check size={13} aria-hidden="true" />
            Your master resume for now
          </span>
        ) : (
          <button type="button" className={compact ? smallPrimary : "btn btn-primary text-sm"} disabled={choosing.busy} onClick={() => void chooseAsMaster(artifactId)}>
            {choosing.busy ? "Saving..." : "Use this draft as my master"}
          </button>
        ))}
      {current?.artifactId === artifactId && choosing.error && <span className="tool-text-error text-xs">{choosing.error}</span>}
    </div>
  );

  const answered = givenAnswers(state.answers);
  const doc: ChatDoc | null = current
    ? {
        open: docOpen,
        onOpenChange: setDocOpen,
        title: "Master resume draft",
        tab: docTab,
        onTab: setDocTab,
        action: draftActions(current.artifactId, false),
        tabs: [
          {
            id: "draft",
            label: "Draft",
            content: (
              <div className="grid gap-3 text-sm">
                {current.fitrepDocsTruncated && <p className="text-xs text-[var(--muted)]">Some older FITREPs and EVALs did not fit; the draft uses the most recent ones.</p>}
                <div className="chat-draft">{current.master_resume}</div>
                <p className="text-xs text-[var(--muted)]">A strong first draft, not a finished resume. Download it, make it yours in Word, upload it to My Files, and choose it as your master.</p>
              </div>
            ),
          },
          {
            id: "timeline",
            label: "Timeline",
            content: current.career_timeline.length ? (
              <ol className="grid gap-2 text-sm">
                {current.career_timeline.map((t, i) => (
                  <li key={i} className="grid gap-0.5">
                    <span className="font-semibold">{t.role_title}</span>
                    <span className="text-[var(--muted)]">
                      {[t.organization, t.date_range].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-[var(--muted)]">No timeline came back with this draft.</p>
            ),
          },
          ...(answered.length
            ? [
                {
                  id: "answers",
                  label: "Your answers",
                  content: (
                    <div className="grid gap-3 text-sm">
                      {answered.map((a) => (
                        <div key={a.id} className="grid gap-0.5">
                          <p className="text-[var(--muted)]">{a.question}</p>
                          <p>{a.answer}</p>
                        </div>
                      ))}
                    </div>
                  ),
                },
              ]
            : []),
        ],
      }
    : null;
  const status: ChatStatus | null = current
    ? {
        label: (
          <>
            <strong>Master resume draft</strong>
            {isChosen ? " · Your master for now" : " · Saved to My Files"}
          </>
        ),
        action: "Open",
        onClick: () => openPanel("draft"),
      }
    : null;

  const asked = messages.flatMap((m) => (m.role === "user" && !m.action && !m.paste ? [m.text] : []));
  const lastMsg = messages.at(-1);
  const suggestions = working || (lastMsg?.role === "assistant" && lastMsg.kind === "text" && !!lastMsg.error) ? [] : masterSuggestions({ asking, hasBuild: !!current, asked });
  const canExport = messages.some((m) => m.role === "user" || (m.role === "assistant" && m.kind !== "notice"));
  const canBuild = !!records && hasRecords(records);
  const rebuildable = !asking && newAnswers(state).length > 0;
  const lastRebuild = [...messages].reverse().find((m) => m.role === "assistant" && m.kind === "result" && m.result.step === "rebuild")?.id;

  function card(m: Extract<Msg, { kind: "result" }>): ReactNode {
    const step = m.result;
    if (step.step === "built") {
      return (
        <BotMessage>
          <p className="text-base font-bold leading-snug">{step.round > 1 ? "Your draft, rebuilt with your answers" : "Your master resume draft is ready"}</p>
          <p className="text-sm">{builtFromLine(step.build, records)} It is saved in My Files.</p>
          {step.build.autosaveWarning && <p className="text-sm text-[var(--muted)]">{step.build.autosaveWarning}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={small} onClick={() => openPanel("draft")}>
              <PanelRight size={13} aria-hidden="true" />
              Open the draft
            </button>
            {draftActions(step.build.artifactId, true)}
          </div>
        </BotMessage>
      );
    }
    if (step.step === "ask") {
      return (
        <BotMessage>
          <p className="chat-kicker">
            Question {step.n} of {step.total}
          </p>
          <p className="font-semibold">{step.question}</p>
        </BotMessage>
      );
    }
    return (
      <BotMessage>
        <p>
          Thanks. I can rebuild the draft with your {step.answered === 1 ? "answer" : `${step.answered} answers`} added to your records. It uses one of today&apos;s runs and takes two to four minutes; your first draft stays in My Files.
        </p>
        <div>
          <button type="button" className={smallPrimary} disabled={working || !rebuildable || m.id !== lastRebuild} onClick={() => void build(true)}>
            Rebuild with your answers
          </button>
        </div>
      </BotMessage>
    );
  }

  return (
    <ChatPage
      title={TITLE}
      line={LINE}
      classicHref={CLASSIC}
      actions={{ canExport, exporting, onDownload: () => void exportChat("download"), onSave: () => void exportChat("save"), onNew: newChat }}
      status={status}
      doc={doc}
    >
      {/* ── Inputs ─────────────────────────────────────────────── */}
      <section className="chat-inputs" aria-label="Your inputs">
        {state.collapsed && current ? (
          <div className="chat-inputs-summary">
            <p className="min-w-0 flex-1 truncate text-sm">
              <span className="font-semibold">Draft built</span>
              {state.role.trim() ? <span className="text-[var(--muted)]"> · aimed at {state.role.trim()}</span> : null}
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
              if (canBuild) void build(false);
            }}
          >
            <div className="grid gap-1.5">
              <p className="text-sm font-medium">Your records</p>
              {records ? <RecordRows records={records} /> : recordsFailed ? <p className="tool-text-error text-sm">Your records did not load. Refresh the page to try again.</p> : <p className="text-sm text-[var(--muted)]">Checking your records...</p>}
              <p className="text-xs text-[var(--muted)]">
                The more records, the stronger the draft.{" "}
                <Link href="/app/documents" className="font-semibold underline">
                  Add records in My Files
                </Link>
              </p>
            </div>
            <label className="block space-y-1">
              <span className="text-sm font-medium">A role you are aiming at (optional)</span>
              <input className="input" value={state.role} onChange={(e) => update((prev) => ({ ...prev, role: e.target.value }))} placeholder="e.g. Operations Manager" maxLength={200} />
            </label>
            {records && !canBuild && <p className="tool-text-error text-sm font-medium">Upload at least one record in My Files first: a FITREP or EVAL, your VMET, or your JST.</p>}
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn btn-primary" type="submit" disabled={working || !canBuild}>
                <FileText size={14} aria-hidden="true" />
                {current ? "Build a New Draft" : "Build My Master Resume"}
              </button>
              {current && (
                <button type="button" className="btn btn-secondary" onClick={() => update((prev) => ({ ...prev, collapsed: true }))}>
                  Cancel
                </button>
              )}
              <span className="text-xs text-[var(--muted)]">Takes two to four minutes.</span>
            </div>
          </form>
        )}
      </section>

      {/* ── Chat ───────────────────────────────────────────────── */}
      <ChatShell
        title="Conversation"
        working={working}
        onStop={chat.stop}
        onSend={onSend}
        suggestions={suggestions}
        onSuggestion={onSuggestion}
        placeholder={asking ? "Your answer, in a sentence or two..." : current ? "Ask about your draft..." : "Ask a question..."}
        focusKey={focusKey}
        startAtEnd={messages.length > 0}
        composerTool={asking && getRecognition() ? <MicButton append={(text) => setHeard((prev) => ({ id: (prev?.id ?? 0) + 1, text }))} /> : undefined}
        insert={heard}
        footer={
          messages.length === 0 ? (
            <ContinueChat tool="fitrep_bullets" />
          ) : chat.onAccount && !working ? (
            <ChatKept savedAt={chat.accountSavedAt} onNew={newChat} onSaveCopy={() => void exportChat("save")} saving={exporting === "save"} onDelete={deleteThisChat} />
          ) : null
        }
      >
        <BotMessage>
          <p>
            I turn your military records into one master resume: every billet, your strongest accomplishments in civilian words, and your training and credentials. It is the base every other MilVector resume tool builds from.
          </p>
          <p className="text-[var(--muted)]">
            Check your records above and tap <strong>Build My Master Resume</strong>. Already have a master resume? Upload it in My Files and skip this.
          </p>
        </BotMessage>

        {messages.map((m) => {
          if (m.role === "user") {
            return (
              <p key={m.id} className="chat-msg-user">
                {m.text}
              </p>
            );
          }
          if (m.kind === "notice") {
            return (
              <p key={m.id} className="chat-notice" data-tone={m.tone} role={m.tone === "error" ? "alert" : undefined}>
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
          }
          if (m.kind === "result") return <div key={m.id} className="contents">{card(m)}</div>;
          return (
            <BotMessage key={m.id}>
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
        })}

        {busy?.kind === "run" && <LoadingBlock task={busy.label} detail={busy.detail} />}
      </ChatShell>
    </ChatPage>
  );
}

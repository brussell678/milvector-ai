"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, Download, FileText, PanelRight, Pencil, Sparkles } from "lucide-react";
import { AccountChatGate } from "@/components/chat/account-chat-gate";
import { BotMessage } from "@/components/chat/bot-message";
import { ChatKept, ContinueChat } from "@/components/chat/chat-kept";
import { ChatPage, type ChatStatus } from "@/components/chat/chat-page";
import { ChatShell } from "@/components/chat/chat-shell";
import { ChatText } from "@/components/chat/chat-text";
import { isWideNow, type ChatDoc } from "@/components/chat/doc-panel";
import { CHAT_ERRORS, newId, readChat, useBrowserReady, useChatSession, type ChatMessage } from "@/components/chat/use-chat-session";
import { LoadingBlock } from "@/components/tools/loading-block";
import { MasterResumePicker } from "@/components/tools/master-resume-picker";
import {
  EMPTY_LINKEDIN,
  bannerDownloadHref,
  bannerFileName,
  imageFresh,
  industriesFor,
  linkedinContext,
  linkedinSuggestions,
  normalizeAnalysis,
  normalizeBanner,
  normalizeCareer,
  normalizeProfile,
  normalizeScore,
  otherRoles,
  PASTE_MIN,
  profileText,
  splitLines,
  stateFromVersion,
  targetFor,
  targetReady,
  TONES,
  versionName,
  type LinkedinExperience,
  type LinkedinProfile,
  type LinkedinRun,
  type LinkedinState,
  type LinkedinStep,
  type SavedVersion,
} from "@/lib/chat/linkedin";
import { linkedinTranscript } from "@/lib/chat/linkedin-transcript";

// The LinkedIn Profile Builder as a chat (docs/AI_TOOLS_PRD.md, Phase 6c).
// The member's master resume (or a pasted one) is read for strengths and
// career matches; a tap aims the profile at a role, and the profile is built
// into the panel, where every part can be copied and edited (edits save to the
// version). The chat offers a score, a banner (a prompt, then an image), and
// saving to My Files. Any other message is a follow-up question, which may
// suggest wording built only from the member's own profile and resume.

type Msg = ChatMessage<LinkedinStep, LinkedinRun>;
type Source = { kind: "artifact" | "document"; id: string } | null;
type Session = LinkedinState & { source: Source };

const TITLE = "LinkedIn Profile Builder";
const LINE = "Build your whole LinkedIn profile from your master resume.";
const CLASSIC = "/app/tools/linkedin-builder?view=classic";
const API = "/api/tools/linkedin-builder";
const ONE_RUN = "Uses one of today's runs.";

const small = "btn btn-secondary !min-h-9 !px-3 !py-1 text-xs";
const smallPrimary = "btn btn-primary !min-h-9 !px-3 !py-1 text-xs";

// A textarea that grows with its text, so the panel stays the one scroll region.
function grow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + 2}px`;
}

function GrowArea(props: { value: string; onChange: (v: string) => void; label: string; autoFocus?: boolean; placeholder?: string; minRows?: number }) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => grow(ref.current), [props.value]);
  return (
    <textarea
      ref={ref}
      className="input chat-grow"
      aria-label={props.label}
      rows={props.minRows ?? 2}
      value={props.value}
      autoFocus={props.autoFocus}
      placeholder={props.placeholder}
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
    window.setTimeout(() => setState("idle"), 1600);
  }
  return (
    <button type="button" className={small} onClick={() => void copy()} disabled={!text.trim()}>
      {state === "done" ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
      {state === "done" ? "Copied" : state === "failed" ? "Copy failed" : label}
    </button>
  );
}

const count = (text: string, limit?: number) => (limit ? <span className={`text-xs ${text.length > limit ? "tool-text-error" : "text-[var(--muted)]"}`}>{`${text.length.toLocaleString()} of ${limit.toLocaleString()}`}</span> : null);

/** One piece of text with Copy and Edit. */
function EditText({ value, onSave, label, limit }: { value: string; onSave: (v: string) => void; label: string; limit?: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft !== null) {
    return (
      <div className="chat-edit" data-editing="true">
        <GrowArea value={draft} onChange={setDraft} label={label} autoFocus />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={smallPrimary}
            disabled={!draft.trim()}
            onClick={() => {
              onSave(draft.trim());
              setDraft(null);
            }}
          >
            Save
          </button>
          <button type="button" className={small} onClick={() => setDraft(null)}>
            Cancel
          </button>
          {count(draft, limit)}
        </div>
      </div>
    );
  }
  return (
    <div className="chat-edit">
      <p className="chat-edit-text">{value}</p>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={value} />
        <button type="button" className={small} onClick={() => setDraft(value)} aria-label={`Edit ${label}`}>
          <Pencil size={13} aria-hidden="true" />
          Edit
        </button>
        {count(value, limit)}
      </div>
    </div>
  );
}

/** A list, one item a line when edited. */
function EditList({ items, onSave, label, copyAs = "lines", chips = false }: { items: string[]; onSave: (v: string[]) => void; label: string; copyAs?: "lines" | "comma"; chips?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft !== null) {
    return (
      <div className="chat-edit" data-editing="true">
        <GrowArea value={draft} onChange={setDraft} label={label} autoFocus minRows={3} />
        <p className="text-xs text-[var(--muted)]">One a line.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={smallPrimary}
            onClick={() => {
              onSave(splitLines(draft));
              setDraft(null);
            }}
          >
            Save
          </button>
          <button type="button" className={small} onClick={() => setDraft(null)}>
            Cancel
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="chat-edit">
      {items.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">None yet.</p>
      ) : chips ? (
        <ul className="chat-tags">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      ) : (
        <ul className="chat-list text-sm">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={copyAs === "comma" ? items.join(", ") : items.map((i) => `- ${i}`).join("\n")} />
        <button type="button" className={small} onClick={() => setDraft(items.join("\n"))} aria-label={`Edit ${label}`}>
          <Pencil size={13} aria-hidden="true" />
          Edit
        </button>
      </div>
    </div>
  );
}

/** An Experience entry: its title and its bullets. */
function EditEntry({ entry, onSave }: { entry: LinkedinExperience; onSave: (v: LinkedinExperience) => void }) {
  const [draft, setDraft] = useState<{ title: string; bullets: string } | null>(null);
  if (draft !== null) {
    return (
      <div className="chat-edit" data-editing="true">
        <input className="input" aria-label="Role title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        <GrowArea value={draft.bullets} onChange={(bullets) => setDraft({ ...draft, bullets })} label={`Bullets for ${entry.title}`} minRows={4} />
        <p className="text-xs text-[var(--muted)]">One bullet a line.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={smallPrimary}
            onClick={() => {
              onSave({ title: draft.title.trim(), bullets: splitLines(draft.bullets) });
              setDraft(null);
            }}
          >
            Save
          </button>
          <button type="button" className={small} onClick={() => setDraft(null)}>
            Cancel
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="chat-edit">
      <p className="font-semibold">{entry.title}</p>
      <ul className="chat-list text-sm">
        {entry.bullets.map((b, i) => (
          <li key={i}>{b}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={entry.bullets.map((b) => `- ${b}`).join("\n")} />
        <button type="button" className={small} onClick={() => setDraft({ title: entry.title, bullets: entry.bullets.join("\n") })} aria-label={`Edit ${entry.title}`}>
          <Pencil size={13} aria-hidden="true" />
          Edit
        </button>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h3 className="chat-kicker">{title}</h3>
      {children}
    </section>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <Group title={title}>
      <ul className="chat-list text-sm">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </Group>
  );
}

type Props = { userId: string; open: string | null };

export function LinkedinChat(props: Props) {
  const ready = useBrowserReady();
  const frame = (
    <ChatPage title={TITLE} line={LINE} classicHref={CLASSIC}>
      <section className="chat-inputs min-h-24" aria-hidden="true" />
    </ChatPage>
  );
  if (!ready) return frame;
  return (
    <AccountChatGate key={props.open ?? ""} tool="linkedin_builder" userId={props.userId} open={props.open} placeholder={frame}>
      <LinkedinSession {...props} />
    </AccountChatGate>
  );
}

function LinkedinSession({ userId }: Props) {
  const [stored] = useState(() => readChat<LinkedinStep, LinkedinRun, Session>("linkedin_builder", userId));
  const [state, setState] = useState<Session>(() => ({ ...EMPTY_LINKEDIN, source: null, ...(stored?.extra ?? {}) }));
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);
  const update = (change: (prev: Session) => Session) => {
    const next = change(latest.current);
    latest.current = next;
    setState(next);
    return next;
  };

  const [versions, setVersions] = useState<SavedVersion[]>([]);
  const [exporting, setExporting] = useState<"download" | "save" | null>(null);
  const [saving, setSaving] = useState<"files" | null>(null);
  const [editSave, setEditSave] = useState<"saving" | "saved" | "failed" | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [docOpen, setDocOpen] = useState(() => isWideNow() && !!(stored?.extra?.profile || stored?.extra?.analysis));
  const [docTab, setDocTab] = useState(() => (stored?.extra?.profile ? "headline" : "read"));

  const chat = useChatSession<LinkedinStep, LinkedinRun, Session>({
    tool: "linkedin_builder",
    userId,
    initial: stored,
    extra: state,
    context: () => linkedinContext(latest.current),
    title: () => {
      const s = latest.current;
      const role = (s.built ?? s.target)?.role.trim();
      return s.profile || s.analysis ? `LinkedIn profile${role ? `, ${role}` : ""}` : "";
    },
  });
  const { messages, busy } = chat;
  const working = !!busy;

  // The saved versions; a banner link older than 50 minutes is signed again from them.
  useEffect(() => {
    let live = true;
    fetch(API, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("versions"))))
      .then((data: { profiles?: SavedVersion[] }) => {
        if (!live) return;
        const list = data.profiles ?? [];
        setVersions(list);
        const now = latest.current;
        if (now.image && !imageFresh(now.image) && now.profileId) {
          const url = list.find((v) => v.id === now.profileId)?.bannerImageUrl;
          if (url) update((prev) => ({ ...prev, image: { url, at: Date.now() } }));
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
    // Once, on open.
  }, []);

  function sourcePayload(s: Session) {
    if (s.usePaste) return { pastedResumeText: s.pasted.trim() };
    return s.source?.kind === "artifact" ? { masterResumeArtifactId: s.source.id } : s.source?.kind === "document" ? { masterResumeDocumentId: s.source.id } : {};
  }

  async function post(body: Record<string, unknown>, signal?: AbortSignal): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
    try {
      const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
      const json = await res.json().catch(() => ({}));
      if (res.ok) return { ok: true, data: json };
      return { ok: false, error: typeof json.error === "string" ? json.error : CHAT_ERRORS.friendly };
    } catch {
      return { ok: false, error: signal?.aborted ? "Stopped." : CHAT_ERRORS.offline };
    }
  }

  const fail = (error: string, aborted: boolean) => chat.push({ id: newId(), role: "assistant", kind: "notice", tone: aborted ? "info" : "error", text: error });
  const inputs = (): LinkedinRun => ({ role: (latest.current.built ?? latest.current.target)?.role ?? "" });

  // ── Read the resume: the analysis, then the career matches ──
  async function readResume() {
    if (working) return;
    const now = latest.current;
    chat.push({ id: newId(), role: "user", text: "Read my resume", action: true });
    setFocusKey((k) => k + 1);
    const signal = chat.begin();
    chat.setBusy({ kind: "run", label: "Reading your resume", detail: "About a minute: first what it shows, then the roles it fits." });
    const first = await post({ workflowStage: "resume_analysis", ...sourcePayload(now) }, signal);
    if (!first.ok) {
      chat.setBusy(null);
      return fail(first.error, signal.aborted);
    }
    const analysis = normalizeAnalysis(first.data);
    chat.setBusy({ kind: "run", label: "Matching you to civilian roles", detail: "Usually 15 to 20 seconds." });
    const second = await post({ workflowStage: "career_suggestions", ...sourcePayload(now), analysisContext: analysis, locationPref: now.location.trim() || undefined }, signal);
    chat.setBusy(null);
    if (!second.ok) {
      update((prev) => ({ ...prev, analysis }));
      return fail(`${second.error} Your read is in the panel; tap Read My Resume to try the matches again.`, signal.aborted);
    }
    const career = normalizeCareer(second.data);
    const next = update((prev) => ({ ...prev, analysis, career, target: null, built: null, profileId: null, profile: null, score: null, banner: null, image: null, documentId: null, collapsed: true }));
    chat.push({
      id: newId(),
      role: "assistant",
      kind: "result",
      result: { step: "matches", summary: analysis.positioning_summary, roles: career.suggested_roles, seniority: career.recommended_seniority, location: career.location_strategy },
      inputs: { role: "" },
    });
    setDocTab("read");
    if (isWideNow()) setDocOpen(true);
    if (!career.suggested_roles.length) {
      chat.push({ id: newId(), role: "assistant", kind: "text", local: true, text: "No roles came back this time. Ask me what your resume fits, or read it again." });
    }
    return next;
  }

  // ── Aim at a role, then build ──
  function pickRole(role: string) {
    if (working) return;
    chat.push({ id: newId(), role: "user", text: `Aim at ${role}`, action: true });
    update((prev) => ({ ...prev, target: targetFor(role, prev.career) }));
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "target", role }, inputs: { role } });
    if (!isWideNow()) setDocOpen(false);
  }

  async function build() {
    const now = latest.current;
    if (working || !targetReady(now.target) || !now.target) return;
    const t = { role: now.target.role.trim(), industry: now.target.industry.trim(), also: now.target.also };
    chat.push({ id: newId(), role: "user", text: `Build my LinkedIn profile for ${t.role}`, action: true });
    setFocusKey((k) => k + 1);
    const signal = chat.begin();
    chat.setBusy({ kind: "run", label: "Building your LinkedIn profile", detail: "Usually 30 to 60 seconds. It saves as a version you can open again." });
    const res = await post(
      {
        workflowStage: "generate_profile",
        ...sourcePayload(now),
        analysisContext: { analysis: now.analysis, careerSuggestions: now.career },
        targetRole: t.role,
        industry: t.industry,
        secondaryRoles: t.also,
        locationPref: now.location.trim() || undefined,
        versionLabel: `${t.role}, ${t.industry}`.slice(0, 120),
      },
      signal,
    );
    chat.setBusy(null);
    if (!res.ok) return fail(res.error, signal.aborted);
    const profile = normalizeProfile(res.data);
    const profileId = typeof res.data.profileId === "string" ? res.data.profileId : null;
    update((prev) => ({ ...prev, target: t, built: t, profile, profileId, score: null, banner: null, image: null, documentId: null }));
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "built", role: t.role, industry: t.industry }, inputs: { role: t.role } });
    setDocTab("headline");
    if (isWideNow()) setDocOpen(true);
    void refreshVersions();
  }

  async function refreshVersions() {
    const res = await fetch(API, { cache: "no-store" }).catch(() => null);
    const json = res?.ok ? await res.json().catch(() => ({})) : null;
    if (json?.profiles) setVersions(json.profiles as SavedVersion[]);
  }

  function openVersion(v: SavedVersion) {
    if (working) return;
    const next = stateFromVersion(v, latest.current);
    if (!next) return;
    chat.push({ id: newId(), role: "user", text: `Open my saved profile: ${versionName(v)}`, action: true });
    update((prev) => ({ ...next, source: prev.source }));
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "built", role: next.built?.role ?? "", industry: next.built?.industry ?? "", loaded: true }, inputs: { role: next.built?.role ?? "" } });
    setDocTab("headline");
    if (isWideNow()) setDocOpen(true);
  }

  // ── Score, banner, image ──
  async function score() {
    const now = latest.current;
    if (working || !now.profile || !now.built) return;
    chat.push({ id: newId(), role: "user", text: "Score my profile", action: true });
    const signal = chat.begin();
    chat.setBusy({ kind: "run", label: "Scoring your profile", detail: "Usually 15 to 25 seconds." });
    const res = await post({ workflowStage: "score_profile", profileId: now.profileId ?? undefined, profileJson: now.profile, targetRole: now.built.role, industry: now.built.industry }, signal);
    chat.setBusy(null);
    if (!res.ok) return fail(res.error, signal.aborted);
    const s = normalizeScore(res.data);
    update((prev) => ({ ...prev, score: s }));
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "scored", overall: s.overall_score, readiness: s.recruiter_readiness, priorities: s.improvement_priorities.slice(0, 3) }, inputs: inputs() });
    setDocTab("score");
    if (isWideNow()) setDocOpen(true);
  }

  async function bannerPrompt() {
    const now = latest.current;
    if (working || !now.built) return;
    chat.push({ id: newId(), role: "user", text: `Write a banner prompt (${now.tone.toLowerCase()})`, action: true });
    const signal = chat.begin();
    chat.setBusy({ kind: "run", label: "Writing your banner prompt", detail: "Usually 10 to 20 seconds." });
    const res = await post({ workflowStage: "banner_prompt", profileId: now.profileId ?? undefined, targetRole: now.built.role, industry: now.built.industry, tone: now.tone }, signal);
    chat.setBusy(null);
    if (!res.ok) return fail(res.error, signal.aborted);
    const b = normalizeBanner(res.data);
    update((prev) => ({ ...prev, banner: b, image: null }));
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "banner", prompt: b.banner_prompt }, inputs: inputs() });
    setDocTab("banner");
    if (isWideNow()) setDocOpen(true);
  }

  async function bannerImage() {
    const now = latest.current;
    if (working || !now.built || !now.banner || now.banner.banner_prompt.trim().length < 20) return;
    chat.push({ id: newId(), role: "user", text: "Make the banner image", action: true });
    const signal = chat.begin();
    chat.setBusy({ kind: "run", label: "Making your banner", detail: "Usually 20 to 40 seconds. It comes back at LinkedIn's size, 1584 by 396." });
    const res = await post({ workflowStage: "banner_image", profileId: now.profileId ?? undefined, bannerPrompt: now.banner.banner_prompt, targetRole: now.built.role, industry: now.built.industry }, signal);
    chat.setBusy(null);
    if (!res.ok) return fail(res.error, signal.aborted);
    const url = typeof res.data.imageUrl === "string" ? res.data.imageUrl : null;
    if (!url) return fail(CHAT_ERRORS.friendly, false);
    update((prev) => ({ ...prev, image: { url, at: Date.now() } }));
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { step: "image", prompt: now.banner.banner_prompt }, inputs: inputs() });
    setDocTab("banner");
    if (isWideNow()) setDocOpen(true);
  }

  // ── Saving ──
  async function saveToFiles() {
    const now = latest.current;
    if (!now.profile || !now.built || saving) return;
    setSaving("files");
    const res = await post({
      workflowStage: "save_document",
      profileJson: now.profile,
      analysisContext: { profileScore: now.score ?? {}, bannerOutput: now.banner ?? {} },
      targetRole: now.built.role,
      industry: now.built.industry,
      locationPref: now.location.trim() || undefined,
      versionLabel: `${now.built.role}, ${now.built.industry}`.slice(0, 120),
    });
    setSaving(null);
    if (!res.ok) return fail(res.error, false);
    const documentId = typeof res.data.documentId === "string" ? res.data.documentId : null;
    update((prev) => ({ ...prev, documentId }));
    chat.push({ id: newId(), role: "assistant", kind: "notice", tone: "success", text: `Saved to My Files as ${String(res.data.filename ?? "your LinkedIn profile")}.`, href: "/app/documents", hrefLabel: "Open My Files" });
  }

  // An edit: kept in the chat at once, and saved to the version.
  async function edit(change: (p: LinkedinProfile) => LinkedinProfile) {
    const next = update((prev) => (prev.profile ? { ...prev, profile: change(prev.profile), documentId: null } : prev));
    if (!next.profileId || !next.profile) return;
    setEditSave("saving");
    const res = await post({ workflowStage: "update_profile", profileId: next.profileId, profileJson: next.profile });
    setEditSave(res.ok ? "saved" : "failed");
  }
  const editAt = <K extends "headlines" | "about_versions">(key: K, i: number) => (v: string) => void edit((p) => ({ ...p, [key]: p[key].map((x, j) => (j === i ? v : x)) }));
  const editNet = (key: keyof LinkedinProfile["networking_guidance"]) => (v: string[]) => void edit((p) => ({ ...p, networking_guidance: { ...p.networking_guidance, [key]: v } }));

  function onSend(text: string) {
    void chat.ask(text);
  }

  async function exportChat(mode: "download" | "save") {
    setExporting(mode);
    const result = await chat.exportChat(mode, linkedinTranscript(messages, latest.current));
    setExporting(null);
    if (!result.ok) chat.push({ id: newId(), role: "assistant", kind: "notice", tone: "error", text: result.error });
    else if (mode === "save") chat.push({ id: newId(), role: "assistant", kind: "notice", tone: "success", text: `Saved to My Files as ${result.fileName}.`, href: "/app/documents", hrefLabel: "Open My Files" });
  }

  function clearPage() {
    update((prev) => ({ ...EMPTY_LINKEDIN, source: prev.source, location: prev.location, usePaste: prev.usePaste, pasted: prev.pasted, tone: prev.tone }));
    setDocOpen(false);
    setEditSave(null);
  }

  function newChat() {
    if (messages.length > 0 && !chat.onAccount && !window.confirm("Start a new chat? This one is cleared from this device. Your profile versions stay saved.")) return;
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

  const { analysis, career, profile, built, target } = state;
  const canRead = state.usePaste ? state.pasted.trim().length >= PASTE_MIN : !!state.source;
  const lastOf = (step: LinkedinStep["step"]) => [...messages].reverse().find((m) => m.role === "assistant" && m.kind === "result" && m.result.step === step)?.id;
  const lastMatches = lastOf("matches");
  const lastTarget = lastOf("target");
  const lastBuilt = lastOf("built");
  const lastBanner = lastOf("banner");

  // ── The panel ──
  const savedLine = editSave === "saving" ? "Saving your edit..." : editSave === "saved" ? "Edits saved" : editSave === "failed" ? "Your last edit did not save to the version; it is kept in this chat." : null;
  const panelAction = profile ? (
    <div className="flex flex-wrap items-center gap-2">
      <CopyButton text={profileText(profile)} label="Copy all" />
      {state.documentId ? (
        <Link className={small} href="/app/documents">
          <Check size={13} aria-hidden="true" />
          In My Files
        </Link>
      ) : (
        <button type="button" className={smallPrimary} disabled={!!saving} onClick={() => void saveToFiles()}>
          {saving ? "Saving..." : "Save profile to My Files"}
        </button>
      )}
      {savedLine && <span className={`text-xs ${editSave === "failed" ? "tool-text-error" : "text-[var(--muted)]"}`}>{savedLine}</span>}
    </div>
  ) : undefined;

  const readTab = analysis
    ? {
        id: "read",
        label: "Your read",
        content: (
          <div className="grid gap-4 text-sm">
            {analysis.positioning_summary && <p>{analysis.positioning_summary}</p>}
            <Points title="Strengths" items={analysis.strengths} />
            <Points title="Functional areas" items={analysis.functional_areas} />
            <Points title="Leadership scope" items={analysis.leadership_scope} />
            <Points title="Role families" items={analysis.role_families} />
            <Points title="Civilian wording" items={analysis.civilian_translation_notes} />
            {career && (
              <>
                <Group title="Roles you fit">
                  <ul className="grid gap-2">
                    {career.suggested_roles.map((r) => (
                      <li key={r.title} className="chat-card !gap-1.5">
                        <p className="font-semibold">{r.title}</p>
                        {r.why_fit && <p className="text-[var(--muted)]">{r.why_fit}</p>}
                        <p className="text-xs text-[var(--muted)]">{[r.target_industries.join(", "), r.seniority].filter(Boolean).join(" · ")}</p>
                        <div>
                          <button type="button" className={small} disabled={working} onClick={() => pickRole(r.title)}>
                            Aim my profile here
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </Group>
                {career.recommended_seniority && <p className="text-[var(--muted)]">Level to aim at: {career.recommended_seniority}</p>}
                {career.location_strategy && <p className="text-[var(--muted)]">{career.location_strategy}</p>}
                <Points title="How to position yourself" items={career.positioning_advice} />
              </>
            )}
          </div>
        ),
      }
    : null;

  const profileTabs = profile
    ? [
        {
          id: "headline",
          label: "Headline",
          content: (
            <div className="grid gap-3 text-sm">
              <p className="text-xs text-[var(--muted)]">Pick one. LinkedIn allows 220 characters.</p>
              {profile.headlines.map((h, i) => (
                <EditText key={i} value={h} label={`headline ${i + 1}`} limit={220} onSave={editAt("headlines", i)} />
              ))}
            </div>
          ),
        },
        {
          id: "about",
          label: "About",
          content: (
            <div className="grid gap-4 text-sm">
              <p className="text-xs text-[var(--muted)]">Pick the version that sounds like you. LinkedIn allows 2,600 characters.</p>
              {profile.about_versions.map((a, i) => (
                <Group key={i} title={`Version ${i + 1}`}>
                  <EditText value={a} label={`About version ${i + 1}`} limit={2600} onSave={editAt("about_versions", i)} />
                </Group>
              ))}
            </div>
          ),
        },
        {
          id: "experience",
          label: "Experience",
          content: (
            <div className="grid gap-4 text-sm">
              {profile.experience.length === 0 && <p className="text-[var(--muted)]">No Experience entries came back.</p>}
              {profile.experience.map((e, i) => (
                <EditEntry key={i} entry={e} onSave={(v) => void edit((p) => ({ ...p, experience: p.experience.map((x, j) => (j === i ? v : x)) }))} />
              ))}
            </div>
          ),
        },
        {
          id: "skills",
          label: "Skills",
          content: (
            <div className="grid gap-3 text-sm">
              <p className="text-xs text-[var(--muted)]">Most important first. Add your top skills to LinkedIn in this order.</p>
              <EditList items={profile.skills} label="skills" copyAs="comma" chips onSave={(v) => void edit((p) => ({ ...p, skills: v }))} />
            </div>
          ),
        },
        {
          id: "network",
          label: "Networking",
          content: (
            <div className="grid gap-4 text-sm">
              <Group title="People to connect with">
                <EditList items={profile.networking_guidance.connection_targets} label="people to connect with" onSave={editNet("connection_targets")} />
              </Group>
              {profile.networking_guidance.outreach_messages.map((m, i) => (
                <Group key={i} title={`Outreach message ${i + 1}`}>
                  <EditText value={m} label={`outreach message ${i + 1}`} onSave={(v) => void edit((p) => ({ ...p, networking_guidance: { ...p.networking_guidance, outreach_messages: p.networking_guidance.outreach_messages.map((x, j) => (j === i ? v : x)) } }))} />
                </Group>
              ))}
              <Group title="Your first weeks">
                <EditList items={profile.networking_guidance.activation_plan} label="your first weeks" onSave={editNet("activation_plan")} />
              </Group>
            </div>
          ),
        },
      ]
    : [];

  const scoreTab = state.score
    ? {
        id: "score",
        label: "Score",
        content: (
          <div className="grid gap-4 text-sm">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold">{state.score.overall_score}</span>
              <span className="text-[var(--muted)]">of 100</span>
            </div>
            {state.score.recruiter_readiness && <p>{state.score.recruiter_readiness}</p>}
            <Points title="What works" items={state.score.strengths} />
            <Points title="Fix first" items={state.score.improvement_priorities} />
            {state.score.section_scores.map((s) => {
              const pct = Math.round((s.score / s.max_score) * 100);
              return (
                <section key={s.section} className="chat-card !gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold capitalize">{s.section}</p>
                    <span className="text-xs font-semibold">
                      {s.score} of {s.max_score}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--line)]" aria-hidden="true">
                    <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                  </div>
                  {s.rationale && <p className="text-[var(--muted)]">{s.rationale}</p>}
                  {s.actions.length > 0 && (
                    <ul className="chat-list">
                      {s.actions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
            <p className="text-xs text-[var(--muted)]">This score is for the profile as it was when scored. After edits, score it again from the chat.</p>
          </div>
        ),
      }
    : null;

  const toneChips = (
    <div className="chat-pick" role="group" aria-label="Banner tone">
      {TONES.map((t) => (
        <button key={t} type="button" aria-pressed={state.tone.toLowerCase() === t.toLowerCase()} onClick={() => update((prev) => ({ ...prev, tone: t }))}>
          {t}
        </button>
      ))}
    </div>
  );

  const bannerTab = state.banner
    ? {
        id: "banner",
        label: "Banner",
        content: (
          <div className="grid gap-4 text-sm">
            {state.image && (
              <Group title="Your banner">
                <Image alt="Your LinkedIn banner" className="w-full rounded-xl border border-[var(--line)]" height={396} width={1584} src={state.image.url} unoptimized />
                <div className="flex flex-wrap items-center gap-2">
                  <a className={smallPrimary} href={bannerDownloadHref(state.image.url)} download={bannerFileName(state.image.url)}>
                    <Download size={13} aria-hidden="true" />
                    Download banner
                  </a>
                  <a className={small} href={state.image.url} target="_blank" rel="noopener noreferrer">
                    Open full size
                  </a>
                </div>
                <p className="text-xs text-[var(--muted)]">On LinkedIn, tap the camera on your profile&apos;s background and upload this file.</p>
              </Group>
            )}
            <Group title="Banner prompt">
              <EditText value={state.banner.banner_prompt} label="banner prompt" onSave={(v) => update((prev) => ({ ...prev, banner: prev.banner ? { ...prev.banner, banner_prompt: v } : prev.banner }))} />
              <p className="text-xs text-[var(--muted)]">Paste it into any image tool, or make the image here.</p>
              <div>
                <button type="button" className={smallPrimary} disabled={working || state.banner.banner_prompt.trim().length < 20} onClick={() => void bannerImage()}>
                  <Sparkles size={13} aria-hidden="true" />
                  {state.image ? "Make a new image" : "Make the image"}
                </button>
              </div>
              <p className="text-xs text-[var(--muted)]">{ONE_RUN}</p>
            </Group>
            <Group title="A different feel">
              {toneChips}
              <div>
                <button type="button" className={small} disabled={working} onClick={() => void bannerPrompt()}>
                  Write a new prompt
                </button>
              </div>
            </Group>
            <Points title="Style" items={state.banner.style_notes} />
            <Points title="What it shows" items={state.banner.visual_focus} />
          </div>
        ),
      }
    : null;

  const tabs = [...profileTabs, ...(scoreTab ? [scoreTab] : []), ...(bannerTab ? [bannerTab] : []), ...(readTab ? [readTab] : [])];
  const doc: ChatDoc | null = tabs.length
    ? {
        open: docOpen,
        onOpenChange: setDocOpen,
        title: profile ? "Your LinkedIn profile" : "Your career matches",
        tab: tabs.some((t) => t.id === docTab) ? docTab : tabs[0].id,
        onTab: setDocTab,
        action: panelAction,
        tabs,
      }
    : null;

  const status: ChatStatus | null = profile
    ? {
        label: (
          <>
            <strong>LinkedIn profile</strong>
            {built?.role ? ` · ${built.role}` : ""}
          </>
        ),
        action: "Open",
        onClick: () => openPanel("headline"),
      }
    : analysis
      ? { label: <strong>Your career matches</strong>, action: "Open", onClick: () => openPanel("read") }
      : null;

  const asked = messages.flatMap((m) => (m.role === "user" && !m.action ? [m.text] : []));
  const lastMsg = messages.at(-1);
  const suggestions = working || (lastMsg?.role === "assistant" && lastMsg.kind === "text" && !!lastMsg.error) ? [] : linkedinSuggestions({ hasMatches: !!career, hasProfile: !!profile, asked });
  const canExport = messages.some((m) => m.role === "user" || (m.role === "assistant" && m.kind !== "notice"));
  const savedList = versions.filter((v) => v.id !== state.profileId);

  function card(m: Extract<Msg, { kind: "result" }>): ReactNode {
    const step = m.result;
    if (step.step === "matches") {
      const live = m.id === lastMatches;
      const top = step.roles.slice(0, 3);
      const rest = step.roles.slice(3);
      const role = (r: (typeof step.roles)[number]) => (
        <li key={r.title} className="chat-card !gap-1.5">
          <p className="font-semibold">{r.title}</p>
          {r.why_fit && <p className="text-sm text-[var(--muted)]">{r.why_fit}</p>}
          {live && (
            <div>
              <button type="button" className={small} disabled={working} onClick={() => pickRole(r.title)}>
                Aim my profile here
              </button>
            </div>
          )}
        </li>
      );
      return (
        <BotMessage>
          <p className="chat-kicker">Your career matches</p>
          {step.summary && <p className="text-sm">{step.summary}</p>}
          {step.seniority && <p className="text-xs text-[var(--muted)]">Level to aim at: {step.seniority}</p>}
          {top.length > 0 && <ul className="!list-none !gap-2 !pl-0">{top.map(role)}</ul>}
          {rest.length > 0 && (
            <details className="chat-fold">
              <summary>
                {rest.length} more {rest.length === 1 ? "role" : "roles"}
              </summary>
              <ul className="grid list-none gap-2 pt-2">{rest.map(role)}</ul>
            </details>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={small} onClick={() => openPanel("read")}>
              <PanelRight size={13} aria-hidden="true" />
              Open the full read
            </button>
          </div>
          {live && <p className="text-sm text-[var(--muted)]">Tap the role your profile should aim at. You can change the title before it builds.</p>}
        </BotMessage>
      );
    }
    if (step.step === "target") {
      const live = m.id === lastTarget && !!target;
      if (!live || !target) {
        return (
          <BotMessage>
            <p className="text-sm">Aiming at {step.role}.</p>
          </BotMessage>
        );
      }
      const industries = industriesFor(step.role, career);
      const others = otherRoles(target.role, career);
      const setTarget = (change: Partial<typeof target>) => update((prev) => (prev.target ? { ...prev, target: { ...prev.target, ...change } } : prev));
      return (
        <BotMessage>
          <p className="font-semibold">Aim your profile</p>
          <label className="grid gap-1">
            <span className="text-sm font-medium">Role</span>
            <input className="input" value={target.role} maxLength={200} onChange={(e) => setTarget({ role: e.target.value })} />
          </label>
          <div className="grid gap-1">
            <label className="text-sm font-medium" htmlFor={`industry-${m.id}`}>
              Industry
            </label>
            {industries.length > 0 && (
              <div className="chat-pick" role="group" aria-label="Industries">
                {industries.map((name) => (
                  <button key={name} type="button" aria-pressed={target.industry === name} onClick={() => setTarget({ industry: name })}>
                    {name}
                  </button>
                ))}
              </div>
            )}
            <input id={`industry-${m.id}`} className="input" value={target.industry} maxLength={200} placeholder="Or type one" onChange={(e) => setTarget({ industry: e.target.value })} />
          </div>
          {others.length > 0 && (
            <div className="grid gap-1">
              <span className="text-sm font-medium">Also open to (optional)</span>
              <div className="chat-pick" role="group" aria-label="Also open to">
                {others.map((name) => {
                  const on = target.also.includes(name);
                  return (
                    <button key={name} type="button" aria-pressed={on} disabled={!on && target.also.length >= 3} onClick={() => setTarget({ also: on ? target.also.filter((x) => x !== name) : [...target.also, name] })}>
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={smallPrimary} disabled={working || !targetReady(target)} onClick={() => void build()}>
              Build my LinkedIn profile
            </button>
            <span className="text-xs text-[var(--muted)]">30 to 60 seconds. {ONE_RUN}</span>
          </div>
        </BotMessage>
      );
    }
    if (step.step === "built") {
      const live = m.id === lastBuilt && !!profile;
      return (
        <BotMessage>
          <p className="text-base font-bold leading-snug">{step.loaded ? "Your saved profile is open" : "Your LinkedIn profile is ready"}</p>
          <p className="text-sm">
            Aimed at {step.role}
            {step.industry ? `, in ${step.industry}` : ""}. Every part is in the panel: copy it into LinkedIn, or tap Edit to change it first. It is saved as a version you can open again.
          </p>
          {live && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={small} onClick={() => openPanel("headline")}>
                  <PanelRight size={13} aria-hidden="true" />
                  Open the profile
                </button>
                <button type="button" className={state.banner ? small : smallPrimary} disabled={working} onClick={() => void bannerPrompt()}>
                  <Sparkles size={13} aria-hidden="true" />
                  {state.banner ? "Make a new banner" : "Next: make a banner"}
                </button>
                <button type="button" className={small} disabled={working} onClick={() => void score()}>
                  Score it
                </button>
                {!state.documentId && (
                  <button type="button" className={small} disabled={!!saving} onClick={() => void saveToFiles()}>
                    Save profile to My Files
                  </button>
                )}
              </div>
              {!state.banner && <p className="text-xs text-[var(--muted)]">Two more steps if you want them: a banner image for the top of your profile, and a score with what to fix first.</p>}
            </>
          )}
        </BotMessage>
      );
    }
    if (step.step === "scored") {
      return (
        <BotMessage>
          <p className="chat-kicker">Profile score</p>
          <p className="text-base font-bold">{step.overall} of 100</p>
          {step.readiness && <p className="text-sm">{step.readiness}</p>}
          {step.priorities.length > 0 && (
            <>
              <p className="text-sm font-semibold">Fix first</p>
              <ul className="chat-list text-sm">
                {step.priorities.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </>
          )}
          <div>
            <button type="button" className={small} onClick={() => openPanel("score")}>
              <PanelRight size={13} aria-hidden="true" />
              Open the score
            </button>
          </div>
        </BotMessage>
      );
    }
    if (step.step === "banner") {
      const live = m.id === lastBanner && !!state.banner && !state.image;
      return (
        <BotMessage>
          <p className="chat-kicker">Banner prompt</p>
          <p className="chat-clamp text-sm">{step.prompt}</p>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton text={step.prompt} label="Copy the prompt" />
            {live && (
              <button type="button" className={smallPrimary} disabled={working} onClick={() => void bannerImage()}>
                <Sparkles size={13} aria-hidden="true" />
                Make the image
              </button>
            )}
            <button type="button" className={small} onClick={() => openPanel("banner")}>
              <PanelRight size={13} aria-hidden="true" />
              Open
            </button>
          </div>
          {live && <p className="text-xs text-[var(--muted)]">The image takes 20 to 40 seconds. {ONE_RUN} Want a different feel? Pick a tone in the panel.</p>}
        </BotMessage>
      );
    }
    return (
      <BotMessage>
        <p className="font-semibold">Your banner is ready</p>
        {state.image && step.prompt === state.banner?.banner_prompt && <Image alt="Your LinkedIn banner" className="w-full rounded-lg border border-[var(--line)]" height={396} width={1584} src={state.image.url} unoptimized />}
        <p className="text-sm text-[var(--muted)]">Download it, then on LinkedIn tap the camera on your profile&apos;s background and upload the file.</p>
        <div className="flex flex-wrap items-center gap-2">
          {state.image && step.prompt === state.banner?.banner_prompt && (
            <a className={smallPrimary} href={bannerDownloadHref(state.image.url)} download={bannerFileName(state.image.url)}>
              <Download size={13} aria-hidden="true" />
              Download banner
            </a>
          )}
          <button type="button" className={small} onClick={() => openPanel("banner")}>
            <PanelRight size={13} aria-hidden="true" />
            Open the banner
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
        {state.collapsed && analysis ? (
          <div className="chat-inputs-summary">
            <p className="min-w-0 flex-1 truncate text-sm">
              <span className="font-semibold">Resume read</span>
              {built?.role ? <span className="text-[var(--muted)]"> · aimed at {built.role}</span> : null}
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
              if (canRead) void readResume();
            }}
          >
            {state.usePaste ? (
              <div className="grid gap-1.5">
                <GrowArea value={state.pasted} onChange={(pasted) => update((prev) => ({ ...prev, pasted }))} label="Your resume" placeholder="Paste your whole resume here..." minRows={5} />
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                  <span>Used for this chat only, in place of your master.</span>
                  <button type="button" className="font-semibold underline" onClick={() => update((prev) => ({ ...prev, usePaste: false }))}>
                    Use my master resume instead
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-1.5">
                <MasterResumePicker onSelect={(option) => update((prev) => ({ ...prev, source: option ? { kind: option.kind, id: option.id } : null }))} purpose="Your LinkedIn profile is written from this resume." />
                <button type="button" className="w-fit text-xs font-semibold underline" onClick={() => update((prev) => ({ ...prev, usePaste: true }))}>
                  Paste a resume instead
                </button>
              </div>
            )}
            <label className="block space-y-1">
              <span className="text-sm font-medium">
                Where you want to work <span className="font-normal text-[var(--muted)]">(optional)</span>
              </span>
              <input className="input" value={state.location} maxLength={200} onChange={(e) => update((prev) => ({ ...prev, location: e.target.value }))} placeholder="Remote, DC area, East Coast..." />
            </label>
            {state.usePaste && state.pasted.trim().length > 0 && !canRead && <p className="tool-text-error text-sm">Paste the whole resume; that is too short to read.</p>}
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn btn-primary" type="submit" disabled={working || !canRead}>
                <FileText size={14} aria-hidden="true" />
                {analysis ? "Read My Resume Again" : "Read My Resume"}
              </button>
              {analysis && (
                <button type="button" className="btn btn-secondary" onClick={() => update((prev) => ({ ...prev, collapsed: true }))}>
                  Cancel
                </button>
              )}
              <span className="text-xs text-[var(--muted)]">About a minute.</span>
            </div>
            {!profile && savedList.length > 0 && (
              <details className="chat-fold text-sm">
                <summary>Or open a profile you built before ({savedList.length})</summary>
                <ul className="grid gap-1.5 pt-2">
                  {savedList.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{versionName(v)}</span>
                        <span className="text-xs text-[var(--muted)]">{new Date(v.createdAt).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}</span>
                      </span>
                      <button type="button" className={`${small} shrink-0`} disabled={working} onClick={() => openVersion(v)}>
                        Open
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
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
        onSuggestion={(s) => void chat.ask(s)}
        placeholder={profile ? "Ask about your profile..." : career ? "Ask about your matches..." : "Ask a question..."}
        focusKey={focusKey}
        startAtEnd={messages.length > 0}
        footer={
          messages.length === 0 ? (
            <ContinueChat tool="linkedin_builder" />
          ) : chat.onAccount && !working ? (
            <ChatKept savedAt={chat.accountSavedAt} onNew={newChat} onSaveCopy={() => void exportChat("save")} saving={exporting === "save"} onDelete={deleteThisChat} />
          ) : null
        }
      >
        <BotMessage>
          <p>I build your whole LinkedIn profile from your resume: headlines, an About section, your experience in civilian words, skills, and who to reach out to. Then I can score it and make you a banner.</p>
          <p className="text-[var(--muted)]">
            Choose your resume above and tap <strong>Read My Resume</strong>. I will suggest roles you fit; you pick the one to aim at.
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

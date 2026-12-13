"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { UploadWarning } from "@/components/upload-warning";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useStoredValueAtLoad } from "@/lib/use-stored-value";

// Vercel caps a serverless request body at ~4.5MB, so the file is uploaded
// directly to Supabase Storage from the browser and only its path is posted.
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

type FeedbackRow = {
  id: string;
  created_at: string;
  feedback_type: "bug" | "suggestion" | "general" | "tool_request";
  message: string;
  suggested_tool: string | null;
  status: "new" | "reviewing" | "resolved" | "archived";
  admin_response: string | null;
  admin_response_updated_at: string | null;
};

type FeedbackProfile = {
  full_name: string;
  branch: string;
  mos: string;
  professional_email: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value)
  );
}

const TYPE_CONFIG = {
  general: { label: "General", icon: "💬" },
  bug: { label: "Bug report", icon: "🐛" },
  suggestion: { label: "Suggestion", icon: "💡" },
  tool_request: { label: "Tool request", icon: "🔧" },
} as const;

const STATUS_LABELS: Record<FeedbackRow["status"], string> = {
  new: "New",
  reviewing: "In review",
  resolved: "Resolved",
  archived: "Archived",
};

const LAST_VIEWED_KEY = "milvector_support_last_viewed";

function TicketCard({ item, isNew }: { item: FeedbackRow; isNew: boolean }) {
  const type = TYPE_CONFIG[item.feedback_type] ?? { label: item.feedback_type, icon: "📝" };
  const isOpen = item.status === "new" || item.status === "reviewing";
  const hasResponse = !!item.admin_response;

  // Determine if the admin response is unread (newer than last-viewed timestamp)
  // lastViewed is the value from when the page loaded, so a reply stays marked
  // NEW for this visit even after the page records the new last-viewed time.
  const lastViewed = useStoredValueAtLoad(LAST_VIEWED_KEY);
  const responseIsUnread =
    hasResponse &&
    !!item.admin_response_updated_at &&
    lastViewed !== undefined &&
    (!lastViewed || new Date(item.admin_response_updated_at) > new Date(lastViewed));

  return (
    <article
      className="rounded-lg border bg-[var(--panel)] p-4 transition-colors"
      style={{
        borderColor: isOpen
          ? "color-mix(in oklab, var(--warn) 30%, var(--line) 70%)"
          : "var(--line)",
        borderLeft: isOpen ? "3px solid color-mix(in oklab, var(--warn) 60%, transparent 40%)" : undefined,
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-base" aria-hidden="true">{type.icon}</span>
          <div>
            <p className="text-sm font-semibold">{type.label}</p>
            <p className="text-xs text-[var(--muted)]">{formatDate(item.created_at)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isNew && (
            <span className="rounded-full bg-[var(--btn-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--btn-fg)]">
              NEW
            </span>
          )}
          <span className="ticket-badge" data-status={item.status}>
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: "currentColor" }}
              aria-hidden="true"
            />
            {STATUS_LABELS[item.status]}
          </span>
        </div>
      </div>

      <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--muted)]">{item.message}</p>
      {item.suggested_tool ? (
        <p className="mt-2 text-xs text-[var(--muted)]">
          Suggested tool: <span className="font-medium text-[var(--foreground)]">{item.suggested_tool}</span>
        </p>
      ) : null}

      {hasResponse ? (
        <div className={`ticket-reply mt-4 ${responseIsUnread ? "ticket-reply-new" : ""}`}>
          <div className="mb-2 flex items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
              MilVector team
            </p>
            {responseIsUnread && (
              <span className="rounded-full bg-[var(--btn-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--btn-fg)]">
                NEW
              </span>
            )}
          </div>
          <p className="whitespace-pre-wrap text-sm text-[var(--foreground)]">{item.admin_response}</p>
          {item.admin_response_updated_at ? (
            <p className="mt-2 text-xs text-[var(--muted)]">
              {formatDate(item.admin_response_updated_at)}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="mt-4 text-xs text-[var(--muted)]">
          Waiting for a reply. We read every case.
        </p>
      )}
    </article>
  );
}

export function FeedbackForm({ initialMessage = "" }: { initialMessage?: string }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    branch: "",
    mos: "",
    feedback_type: "general",
    suggested_tool: "",
    message: initialMessage,
  });
  const [submitStatus, setSubmitStatus] = useState<string>("");
  const [submitKind, setSubmitKind] = useState<"success" | "error" | "">("");
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<FeedbackRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const viewedAtRef = useRef<string | null>(null);
  // Signed in with a saved profile, the contact fields are already known:
  // one line says who the reply goes to, and Change opens the fields.
  const [fromProfile, setFromProfile] = useState(false);
  const [editDetails, setEditDetails] = useState(false);

  async function loadHistory() {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/feedback", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setLoadingHistory(false); return; }
      setHistory((data.feedback ?? []) as FeedbackRow[]);
    } catch {
      // keep page usable if history fails
    } finally {
      setLoadingHistory(false);
    }
  }

  useEffect(() => {
    // Fetch on mount; loadHistory sets its loading flag first by design.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadHistory();
    // Record the current timestamp so new responses can be detected as "unread"
    const now = new Date().toISOString();
    viewedAtRef.current = now;
    // Update last-viewed after a short delay so items loaded right now show as unread
    const timer = setTimeout(() => localStorage.setItem(LAST_VIEWED_KEY, now), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    async function loadProfileDefaults() {
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.profile) return;
        const profile = data.profile as Partial<FeedbackProfile>;
        if (profile.full_name || profile.professional_email) setFromProfile(true);
        setForm((c) => ({
          ...c,
          name: c.name || profile.full_name || "",
          email: c.email || profile.professional_email || "",
          branch: c.branch || profile.branch || "",
          mos: c.mos || profile.mos || "",
        }));
      } catch {
        // leave form usable even if profile fails
      }
    }
    void loadProfileDefaults();
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    setSaving(true);
    setSubmitStatus("");
    setSubmitKind("");

    try {
      const formData = new FormData(formElement);

      // Move the file off the request body: upload it to storage directly and
      // send only its path, so we never hit Vercel's 4.5MB function payload cap.
      const file = formData.get("attachment");
      formData.delete("attachment");
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_ATTACHMENT_BYTES) {
          setSubmitStatus("Attachment is too large (max 10MB). Please attach a smaller file.");
          setSubmitKind("error");
          return;
        }
        setSubmitStatus("Uploading attachment…");
        const safeName = file.name.replace(/[^\w.\- ]+/g, "_");
        const path = `${crypto.randomUUID()}/${safeName}`;
        const { error: uploadError } = await supabaseBrowser()
          .storage.from("feedback-attachments")
          .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
        if (uploadError) {
          setSubmitStatus(`Attachment upload failed: ${uploadError.message}`);
          setSubmitKind("error");
          return;
        }
        formData.append("attachment_path", path);
        formData.append("attachment_name", safeName);
        formData.append("attachment_type", file.type || "");
      }

      const res = await fetch("/api/feedback", { method: "POST", body: formData });
      const rawText = await res.text();
      let data: { error?: unknown } = {};
      if (rawText) { try { data = JSON.parse(rawText) as { error?: unknown }; } catch { data = { error: rawText }; } }

      if (!res.ok) {
        setSubmitStatus(typeof data.error === "string" ? data.error : "Feedback submission failed.");
        setSubmitKind("error");
        return;
      }

      setSubmitStatus(`Your case is in. We read every case, and any reply shows below${form.email ? " and comes to your email" : ""}.`);
      setSubmitKind("success");
      formElement.reset();
      setForm((c) => ({ ...c, feedback_type: "general", suggested_tool: "", message: "" }));
      await loadHistory();
    } catch (error) {
      setSubmitStatus(error instanceof Error && error.message ? error.message : "Feedback submission failed.");
      setSubmitKind("error");
    } finally {
      setSaving(false);
    }
  }

  const openCases = history.filter((h) => h.status === "new" || h.status === "reviewing");
  const closedCases = history.filter((h) => h.status === "resolved" || h.status === "archived");

  return (
    <div className="space-y-6">

      {/* ── Submission Form ───────────────────────────────────────── */}
      <section className="section-card">
        <div className="mb-4">
          <h2 className="text-lg font-bold">Open a support case</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Report a problem, suggest something, or ask a question. Your case and any reply stay below.
          </p>
        </div>

        <form className="grid gap-3 md:grid-cols-2" onSubmit={onSubmit}>
          {fromProfile && !editDetails ? (
            <p className="text-sm text-[var(--muted)] md:col-span-2">
              We&apos;ll reply to {form.name || "you"}
              {form.email ? <> at <span className="font-medium text-[var(--foreground)]">{form.email}</span></> : null}.{" "}
              <button type="button" className="mv-quiet" onClick={() => setEditDetails(true)}>
                Change
              </button>
              <input type="hidden" name="name" value={form.name} />
              <input type="hidden" name="email" value={form.email} />
              <input type="hidden" name="branch" value={form.branch} />
              <input type="hidden" name="mos" value={form.mos} />
            </p>
          ) : (
            <>
              <label className="space-y-1">
                <span className="text-sm font-medium">Name <span className="font-normal text-[var(--muted)]">(optional)</span></span>
                <input name="name" className="input" autoComplete="name" value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} />
              </label>
              <label className="space-y-1">
                <span className="text-sm font-medium">Email for the reply <span className="font-normal text-[var(--muted)]">(optional)</span></span>
                <input name="email" type="email" className="input" autoComplete="email" value={form.email} onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))} />
              </label>
              <label className="space-y-1">
                <span className="text-sm font-medium">Branch <span className="font-normal text-[var(--muted)]">(optional)</span></span>
                <input name="branch" className="input" value={form.branch} onChange={(e) => setForm((c) => ({ ...c, branch: e.target.value }))} />
              </label>
              <label className="space-y-1">
                <span className="text-sm font-medium">MOS or rate <span className="font-normal text-[var(--muted)]">(optional)</span></span>
                <input name="mos" className="input" value={form.mos} onChange={(e) => setForm((c) => ({ ...c, mos: e.target.value }))} />
              </label>
            </>
          )}

          {/* Type selector */}
          <div className="md:col-span-2">
            <p className="mb-2 text-sm font-medium">What kind of case?</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.entries(TYPE_CONFIG) as [string, { label: string; icon: string }][]).map(([value, cfg]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border p-3 transition-colors"
                  style={{
                    borderColor: form.feedback_type === value
                      ? "var(--accent)"
                      : "var(--line)",
                    background: form.feedback_type === value
                      ? "var(--accent-soft)"
                      : "var(--surface)",
                  }}
                >
                  <input
                    type="radio"
                    name="feedback_type"
                    value={value}
                    className="sr-only"
                    checked={form.feedback_type === value}
                    onChange={() => setForm((c) => ({ ...c, feedback_type: value }))}
                  />
                  <span aria-hidden="true">{cfg.icon}</span>
                  <span className="text-sm font-medium">{cfg.label}</span>
                </label>
              ))}
            </div>
          </div>

          {form.feedback_type === "tool_request" && (
            <label className="space-y-1 md:col-span-2">
              <span className="text-sm font-medium">What tool would you like to see?</span>
              <input
                name="suggested_tool"
                className="input"
                value={form.suggested_tool}
                onChange={(e) => setForm((c) => ({ ...c, suggested_tool: e.target.value }))}
              />
            </label>
          )}

          <label className="space-y-1 md:col-span-2">
            <span className="text-sm font-medium">What happened?</span>
            <textarea
              name="message"
              className="input min-h-28"
              placeholder="What you were trying to do, what happened instead, and what would have helped."
              required
              minLength={10}
              value={form.message}
              onChange={(e) => setForm((c) => ({ ...c, message: e.target.value }))}
            />
          </label>

          <label className="space-y-1 md:col-span-2">
            <span className="text-sm font-medium">Screenshot or attachment (optional)</span>
            <input
              name="attachment"
              type="file"
              className="input"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt,.md,image/png,image/jpeg,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
            />
            <p className="text-xs text-[var(--muted)]">
              Screenshots and supporting files make issues easier to reproduce.
            </p>
          </label>

          <div className="md:col-span-2">
            <UploadWarning />
          </div>

          <div className="md:col-span-2">
            <button className="btn btn-primary w-full sm:w-auto" type="submit" disabled={saving}>
              {saving ? "Sending..." : "Send your case"}
            </button>
          </div>

          {submitStatus ? (
            <div
              className={`md:col-span-2 rounded-md border p-3 text-sm ${
                submitKind === "error"
                  ? "border-red-400/30 bg-red-400/5 text-red-400"
                  : "border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]"
              }`}
            >
              {submitStatus}
            </div>
          ) : null}
        </form>
      </section>

      {/* ── Case History ──────────────────────────────────────────── */}
      <section className="section-card">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Your cases</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Each case and our reply.</p>
          </div>
          <button
            className="mv-quiet"
            type="button"
            onClick={() => void loadHistory()}
            disabled={loadingHistory}
          >
            {loadingHistory ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {loadingHistory && (
          <p className="text-sm text-[var(--muted)]">Loading your support cases...</p>
        )}

        {!loadingHistory && history.length === 0 && (
          <div className="rounded-lg border border-dashed border-[var(--line)] p-8 text-center">
            <p className="text-sm font-medium text-[var(--muted)]">No support cases yet</p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              When you open a case it shows here. We read every case.
            </p>
          </div>
        )}

        {!loadingHistory && openCases.length > 0 && (
          <div className="space-y-3">
            <p className="tool-kicker">Open cases</p>
            {openCases.map((item) => (
              <TicketCard key={item.id} item={item} isNew={false} />
            ))}
          </div>
        )}

        {!loadingHistory && closedCases.length > 0 && (
          <details className={openCases.length > 0 ? "mt-4" : ""}>
            <summary className="mv-summary text-[var(--muted)]">
              <span className="flex items-center gap-2 text-sm font-medium text-[var(--muted)]">
                <span className="tool-kicker">Closed cases</span>
                <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-xs">
                  {closedCases.length}
                </span>
              </span>
            </summary>
            <div className="mt-3 space-y-3">
              {closedCases.map((item) => (
                <TicketCard key={item.id} item={item} isNew={false} />
              ))}
            </div>
          </details>
        )}
      </section>
    </div>
  );
}

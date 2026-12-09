"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FilePlus2, RotateCcw, Trash2 } from "lucide-react";
import { conversationHref, whenUsed, type AccountChatTool, type ConversationSummary } from "@/lib/chat/conversations";
import { CHATS_CHANGED } from "@/components/chat/account-chats";

// Saved chats inside a tool (docs/AI_TOOLS_PRD.md 3b).

/** The current minute, so "just now" becomes "2 min ago" on its own. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * The end of a chat saved on the account: when it last saved, and what to do
 * next, right where the conversation stops. The chat saves itself, so there is
 * no Save button; "Save a copy to My Files" is the Word file, a different thing.
 */
export function ChatKept({ savedAt, onNew, onSaveCopy, saving, onDelete }: { savedAt: number | null; onNew: () => void; onSaveCopy: () => void; saving: boolean; onDelete: () => Promise<boolean> }) {
  const now = useNow();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm("Delete this chat? It is removed from your account and this device, and cannot be brought back.")) return;
    setDeleting(true);
    setError(null);
    const ok = await onDelete();
    setDeleting(false);
    if (!ok) setError("That chat was not deleted. Check your connection and try again.");
  }

  return (
    <div className="chat-kept">
      <p className="chat-kept-status" aria-live="polite">
        {savedAt ? `Saved to your account ${whenUsed(new Date(savedAt).toISOString(), now)}.` : "Saving to your account..."}
      </p>
      <div className="chat-kept-actions">
        <button type="button" className="chat-kept-action" onClick={onNew}>
          <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
          New chat
        </button>
        <button type="button" className="chat-kept-action" onClick={onSaveCopy} disabled={saving} title="Save this chat to My Files as a Word file">
          <FilePlus2 size={14} strokeWidth={2} aria-hidden="true" />
          {saving ? "Saving a copy" : "Save a copy to My Files"}
        </button>
        <button type="button" className="chat-kept-action chat-kept-delete" onClick={() => void remove()} disabled={deleting}>
          <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
          {deleting ? "Deleting" : "Delete this chat"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="chat-kept-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * On a blank tool: the member's latest saved chat for this tool, to continue,
 * and the way to all of them. Nothing shows before migration 0050 runs, or
 * when there is no saved chat.
 */
export function ContinueChat({ tool }: { tool: AccountChatTool }) {
  const now = useNow();
  const [latest, setLatest] = useState<ConversationSummary | null>(null);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/conversations?tool=${tool}&limit=1`, { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as { conversations?: ConversationSummary[] };
        if (live && res.ok) setLatest(data.conversations?.[0] ?? null);
      } catch {
        // Nothing to offer, and nothing lost.
      }
    };
    void load();
    window.addEventListener(CHATS_CHANGED, load);
    return () => {
      live = false;
      window.removeEventListener(CHATS_CHANGED, load);
    };
  }, [tool]);

  if (!latest) return null;
  return (
    <div className="chat-continue">
      <Link href={conversationHref(latest.tool, latest.id)} className="chat-continue-open">
        <span className="chat-continue-label">Continue</span>
        <span className="chat-continue-title">{latest.title || "Your last chat"}</span>
        <span className="chat-continue-meta">{whenUsed(latest.updatedAt, now)}</span>
        <ArrowRight size={16} strokeWidth={2} aria-hidden="true" className="chat-continue-arrow" />
      </Link>
      <Link href="/app/tools#saved-chats" className="chat-continue-all">
        See all your chats
      </Link>
    </div>
  );
}

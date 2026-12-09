"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Trash2 } from "lucide-react";
import { CHATS_CHANGED, deleteChat } from "@/components/chat/account-chats";
import { JOB_STATUS_LABEL } from "@/lib/jobs/status";
import { conversationHref, LIST_SHOWN, RECENT_SIDEBAR, TOOL_PAGES, whenUsed, type ConversationSummary } from "@/lib/chat/conversations";

// Saved chats (docs/AI_TOOLS_PRD.md 3b): the list on the AI Tools page, with
// delete, and the newest three under the tools in the desktop sidebar.

/** "Pick up where you left off" on the AI Tools page. */
export function SavedChatList({ userId, initial }: { userId: string; initial: ConversationSummary[] }) {
  const [chats, setChats] = useState(initial);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  async function remove(chat: ConversationSummary) {
    if (!window.confirm(`Delete "${chat.title}"? It is removed from your account and this device, and cannot be brought back.`)) return;
    setDeleting(chat.id);
    setError(null);
    const ok = await deleteChat(chat.tool, userId, chat.id);
    setDeleting(null);
    if (ok) setChats((prev) => prev.filter((c) => c.id !== chat.id));
    else setError("That chat was not deleted. Check your connection and try again.");
  }

  if (!chats.length) return null;
  const shown = all ? chats : chats.slice(0, LIST_SHOWN);
  return (
    <section id="saved-chats" className="tool-section scroll-mt-20" aria-labelledby="saved-chats-title">
      <div>
        <p className="tool-kicker">YOUR CHATS</p>
        <h2 id="saved-chats-title" className="section-title mt-1">
          Pick up where you left off
        </h2>
        <p className="section-description">Chats not tied to one job. Each is kept on your account for 90 days after you last use it, on any device you sign in on.</p>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-[#c43d3d]">
          {error}
        </p>
      ) : null}
      <ul className="saved-chats">
        {shown.map((chat) => (
          <li key={chat.id} className="saved-chat">
            <Link href={conversationHref(chat.tool, chat.id)} className="saved-chat-open">
              <span className="saved-chat-title">{chat.title}</span>
              <span className="saved-chat-meta">
                {TOOL_PAGES[chat.tool].label} · {whenUsed(chat.updatedAt)}
                {chat.jobStatus ? ` · ${JOB_STATUS_LABEL[chat.jobStatus]}` : ""}
              </span>
              <span className="saved-chat-continue" aria-hidden="true">
                Continue
                <ArrowRight size={14} strokeWidth={2.2} />
              </span>
            </Link>
            <button type="button" className="saved-chat-delete" aria-label={`Delete ${chat.title}`} title="Delete" disabled={deleting === chat.id} onClick={() => void remove(chat)}>
              <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {chats.length > shown.length ? (
        <button type="button" className="list-more" onClick={() => setAll(true)}>
          Show all {chats.length} chats
        </button>
      ) : null}
    </section>
  );
}

/** The newest saved chats, under the tools in the desktop sidebar. */
export function SidebarRecentChats() {
  const pathname = usePathname();
  const [chats, setChats] = useState<ConversationSummary[]>([]);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const load = async () => {
      try {
        const res = await fetch(`/api/conversations?limit=${RECENT_SIDEBAR}`, { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as { conversations?: ConversationSummary[] };
        if (live && res.ok) setChats(data.conversations ?? []);
      } catch {
        // The sidebar keeps what it had.
      }
    };
    // A chat saved or deleted: look again, once things settle.
    const changed = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void load(), 400);
    };
    void load();
    window.addEventListener(CHATS_CHANGED, changed);
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
      window.removeEventListener(CHATS_CHANGED, changed);
    };
  }, [pathname]);

  if (!chats.length) return null;
  return (
    <div className="ws-recent">
      <p className="ws-recent-label" id="ws-recent-label">
        Recent chats
      </p>
      <ul aria-labelledby="ws-recent-label" className="ws-tools-list">
        {chats.map((chat) => (
          <li key={chat.id}>
            <Link href={conversationHref(chat.tool, chat.id)} className="ws-tool-link ws-recent-link" title={`${chat.title} (${TOOL_PAGES[chat.tool].label})`}>
              <span className="truncate">{chat.title}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/app/tools#your-work" className="ws-tool-link ws-tool-all">
        All jobs and chats
      </Link>
    </div>
  );
}

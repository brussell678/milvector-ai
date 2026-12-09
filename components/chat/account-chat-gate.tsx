"use client";

import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { chooseStartingChat } from "@/components/chat/account-chats";
import { handoffWaiting } from "@/components/chat/handoff";
import type { AccountChatTool } from "@/lib/chat/conversations";

// Holds a chat tool back until it knows which chat to open (a saved chat named
// by ?c=, the newest from the account, or a new one for a job handed over
// from the AI Tools page), then shows it. Until then the
// page's empty frame shows. The ?c= leaves the address once the chat is open,
// so a reload or New chat does not bring it back.
// startNew: the page itself asks for a new chat (the Interview Strategist
// opened on a job the chat on this device is not about).
export function AccountChatGate({ tool, userId, open, placeholder, children, startNew = false }: { tool: AccountChatTool; userId: string; open: string | null; placeholder: ReactNode; children: ReactNode; startNew?: boolean }) {
  const [state, setState] = useState<{ ready: boolean; note: string | null }>({ ready: false, note: null });

  useEffect(() => {
    let live = true;
    void chooseStartingChat(tool, userId, open, startNew || handoffWaiting(tool)).then(({ note }) => {
      if (!live) return;
      setState({ ready: true, note });
      if (open) {
        const url = new URL(window.location.href);
        url.searchParams.delete("c");
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      }
    });
    return () => {
      live = false;
    };
  }, [tool, userId, open, startNew]);

  if (!state.ready) return <>{placeholder}</>;
  return (
    <>
      {children}
      {state.note ? (
        <div role="status" className="chat-gate-note">
          <p>{state.note}</p>
          <button type="button" aria-label="Dismiss" title="Dismiss" onClick={() => setState((prev) => ({ ...prev, note: null }))}>
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  );
}

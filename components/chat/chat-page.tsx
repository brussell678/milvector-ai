"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ChevronLeft, Download, FilePlus2, LayoutGrid, RotateCcw, Rows3 } from "lucide-react";
import { DocAside, DocOverlay, useWide, type ChatDoc } from "@/components/chat/doc-panel";
import { Sheet } from "@/components/ui/sheet";
import { PHONE_TAB_IDS, navItem } from "@/lib/nav";

// The page every chat tool sits in (docs/AI_TOOLS_PRD.md, Phase 1). The
// conversation is the page: nothing scrolls inside it. On a phone the
// workspace top bar and tabs step aside (globals.css, "Chat page") for this
// page's own bar: Back to AI Tools, the tool's name, and a menu with the
// chat's actions and the main destinations. On a computer it opens with a
// plain header, and the chat's actions are quiet buttons beside it. What the
// tool builds opens in the document panel (components/chat/doc-panel.tsx).

export type ChatActions = {
  canExport: boolean;
  // false: no Save to My Files (the VA and SBP chats, D9 and D10).
  canSave?: boolean;
  exporting: "download" | "save" | null;
  onDownload: () => void;
  onSave: () => void;
  onNew: () => void;
};

/** Where the work stands, pinned under the bar: "Resume ready · 13 of 13 checked". */
export type ChatStatus = { label: ReactNode; action: string; onClick: () => void };

type Props = {
  /** The tool's name, as the AI Tools page lists it. */
  title: string;
  /** One line under the title on a computer. */
  line: string;
  /** Today's page for the tool, until Phase 7 retires it. */
  classicHref?: string;
  /** Absent while the page is waiting for the browser. */
  actions?: ChatActions;
  status?: ChatStatus | null;
  /** Shown right under the header, such as the Decide notice. */
  notice?: ReactNode;
  /** What the tool has built, beside or over the conversation. */
  doc?: ChatDoc | null;
  children: ReactNode;
};

const ALL_TOOLS_HREF = "/app/tools";

export function ChatPage({ title, line, classicHref, actions, status, notice, doc, children }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wide = useWide();
  const busy = !actions || !actions.canExport || !!actions.exporting;

  function run(fn: () => void) {
    setMenuOpen(false);
    fn();
  }

  return (
    <main className="page-shell chat-page" data-doc={doc && wide && doc.open ? "open" : undefined}>
      {/* Phone: this page's own bar. */}
      <div className="chat-topbar">
        <Link href={ALL_TOOLS_HREF} className="chat-topbar-button" aria-label="Back to AI Tools">
          <ChevronLeft size={22} strokeWidth={2.2} aria-hidden="true" />
        </Link>
        <p className="chat-topbar-title">{title}</p>
        <button type="button" className="chat-topbar-button" aria-label="Menu" aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
          <LayoutGrid size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {/* Computer: a plain header, the chat's actions beside it. */}
      <header className="ws-page-header chat-head">
        <div className="min-w-0">
          <h1 className="ws-page-title">{title}</h1>
          <p className="ws-page-line">{line}</p>
        </div>
        <div className="ws-page-actions">
          {actions && (
            <>
              <button type="button" className="ws-page-action chat-head-action" onClick={actions.onDownload} disabled={busy} title="Download this chat as a Word file">
                <Download size={16} aria-hidden="true" />
                {actions.exporting === "download" ? "Preparing" : "Download"}
              </button>
              {actions.canSave !== false && (
                <button type="button" className="ws-page-action chat-head-action" onClick={actions.onSave} disabled={busy} title="Save this chat to My Files as a Word file">
                  <FilePlus2 size={16} aria-hidden="true" />
                  {actions.exporting === "save" ? "Saving" : "Save to My Files"}
                </button>
              )}
              <button type="button" className="ws-page-action chat-head-action" onClick={actions.onNew}>
                <RotateCcw size={16} aria-hidden="true" />
                New chat
              </button>
            </>
          )}
          {classicHref && (
            <Link href={classicHref} className="ws-page-action chat-head-action">
              <Rows3 size={16} aria-hidden="true" />
              Classic view
            </Link>
          )}
        </div>
      </header>

      <div className="chat-split">
        <div className="chat-col">
          {status && (
            <button type="button" className="chat-status" onClick={status.onClick}>
              <span className="min-w-0 flex-1 truncate text-left">{status.label}</span>
              <span className="chat-status-action">{status.action}</span>
            </button>
          )}

          {notice}
          {children}
        </div>
        {doc && wide && <DocAside doc={doc} />}
      </div>
      {doc && !wide && <DocOverlay doc={doc} />}

      <Sheet open={menuOpen} onOpenChange={setMenuOpen} title={title}>
        <div className="grid gap-0.5">
          {actions && (
            <>
              <button type="button" className="ws-sheet-link w-full" onClick={() => run(actions.onDownload)} disabled={busy}>
                <Download size={20} strokeWidth={2} aria-hidden="true" />
                {actions.exporting === "download" ? "Preparing the Word file" : "Download this chat"}
              </button>
              {actions.canSave !== false && (
                <button type="button" className="ws-sheet-link w-full" onClick={() => run(actions.onSave)} disabled={busy}>
                  <FilePlus2 size={20} strokeWidth={2} aria-hidden="true" />
                  {actions.exporting === "save" ? "Saving" : "Save this chat to My Files"}
                </button>
              )}
              <button type="button" className="ws-sheet-link w-full" onClick={() => run(actions.onNew)}>
                <RotateCcw size={20} strokeWidth={2} aria-hidden="true" />
                New chat
              </button>
            </>
          )}
          {classicHref && (
            <Link href={classicHref} className="ws-sheet-link" onClick={() => setMenuOpen(false)}>
              <Rows3 size={20} strokeWidth={2} aria-hidden="true" />
              Classic view
            </Link>
          )}
        </div>
        {/* The tabs are out of the way inside a tool, so the places they go are here. */}
        <nav aria-label="Workspace" className="chat-menu-places">
          {PHONE_TAB_IDS.map(navItem).map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.id} href={item.href} className="chat-menu-place" onClick={() => setMenuOpen(false)}>
                <Icon size={22} strokeWidth={2} aria-hidden="true" className={item.id === "tools" ? "text-[var(--accent)]" : undefined} />
                {item.id === "tools" ? "All tools" : (item.shortLabel ?? item.label)}
              </Link>
            );
          })}
        </nav>
      </Sheet>
    </main>
  );
}

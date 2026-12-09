"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Tabs } from "@base-ui/react/tabs";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { ChevronLeft, X } from "lucide-react";

// What a chat tool builds, beside the conversation (docs/AI_TOOLS_PRD.md,
// Phase 2). On a wide screen it is a panel on the right, and the conversation
// moves left to make room (globals.css, "Document panel"). Narrower, it opens
// over the conversation: full screen on a phone, a sheet from the right on a
// tablet. There, the phone's Back button closes it rather than leaving the tool.

/** Wide enough, beside the 248px sidebar, for the conversation and the resume side by side. */
export const WIDE_QUERY = "(min-width: 1200px)";

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useWide(): boolean {
  return useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE_QUERY).matches, () => false);
}

export const isWideNow = () => typeof window !== "undefined" && window.matchMedia(WIDE_QUERY).matches;

export type ChatDoc = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Your resume for Program Manager, Burtch Works". */
  title: string;
  tabs: { id: string; label: string; content: ReactNode }[];
  tab: string;
  onTab: (id: string) => void;
  /** The one action: Download, or why it is locked. Beside the tabs when wide, pinned at the bottom when not. */
  action?: ReactNode;
};

function DocTabs({ doc }: { doc: ChatDoc }) {
  return (
    <Tabs.Root value={doc.tab} onValueChange={(value) => doc.onTab(String(value))} className="chat-doc-tabs-root">
      <Tabs.List className="chat-doc-tabs" aria-label="What is in the panel">
        {doc.tabs.map((t) => (
          <Tabs.Tab key={t.id} value={t.id} className="chat-doc-tab">
            {t.label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {doc.tabs.map((t) => (
        <Tabs.Panel key={t.id} value={t.id} className="chat-doc-body">
          {t.content}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}

/** The panel beside the conversation on a wide screen. */
export function DocAside({ doc }: { doc: ChatDoc }) {
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence initial={false}>
        {doc.open && (
          <motion.aside
            key="doc"
            className="chat-doc"
            aria-label={doc.title}
            initial={{ opacity: 0, x: 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 32 }}
            transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
          >
            <div className="chat-doc-head">
              <p className="chat-doc-title">{doc.title}</p>
              {doc.action}
              <button type="button" className="chat-topbar-button" onClick={() => doc.onOpenChange(false)} aria-label="Hide the panel">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <DocTabs doc={doc} />
          </motion.aside>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

/** The panel over the conversation: full screen on a phone, a sheet on a tablet. */
export function DocOverlay({ doc }: { doc: ChatDoc }) {
  const { open, onOpenChange } = doc;
  const pushed = useRef(false);

  // An entry in the browser's history while it is open, so Back closes it.
  // Next's own history state is kept, so its router does not see a stranger.
  useEffect(() => {
    if (!open) return;
    window.history.pushState({ ...(window.history.state ?? {}), mvDoc: true }, "");
    pushed.current = true;
    const onPop = () => {
      pushed.current = false;
      onOpenChange(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open, onOpenChange]);

  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    }
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <Dialog.Portal>
        <Dialog.Backdrop className="chat-doc-backdrop" />
        <Dialog.Popup className="chat-doc-overlay">
          <div className="chat-doc-head">
            <button type="button" className="chat-topbar-button" onClick={close} aria-label="Back to the conversation">
              <ChevronLeft size={22} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <Dialog.Title className="chat-doc-title">{doc.title}</Dialog.Title>
          </div>
          <DocTabs doc={doc} />
          {doc.action && <div className="chat-doc-foot">{doc.action}</div>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

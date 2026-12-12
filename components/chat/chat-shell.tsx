"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Square } from "lucide-react";
import { keyboardInset } from "@/lib/chat/keyboard";

// The conversation every chat tool uses (docs/AI_TOOLS_PRD.md, Phase 1). The
// thread is part of the page, so the page is the only thing that scrolls; the
// reply box sticks to the bottom of the screen with the suggestion chips just
// above it. The page follows new text while the member is at the bottom, and
// offers "Jump to latest" when they scroll up. The chat's Download, Save and
// New chat live on the page (components/chat/chat-page.tsx).

type Props = {
  /** Names the conversation for screen readers. */
  title: string;
  children: ReactNode;
  suggestions?: string[];
  onSuggestion?: (text: string) => void;
  onSend: (text: string) => void;
  // Something is working: the send button becomes Stop.
  working: boolean;
  onStop: () => void;
  placeholder: string;
  // Changes when a run starts, to bring the latest into view.
  focusKey?: number;
  // A conversation already under way opens at its latest message; a new one opens at the top.
  startAtEnd?: boolean;
  // After the last message: where the chat is kept, and Delete (saved chats, Phase 3b).
  footer?: ReactNode;
  // Beside the send button, such as a microphone (the Interview Strategist,
  // Phase 6a), and words it adds to the box: each new id is added once.
  composerTool?: ReactNode;
  insert?: { id: number; text: string } | null;
};

const NEAR_BOTTOM_PX = 120;
// The reply box grows with its text up to this height, then scrolls.
const COMPOSER_MAX_PX = 144;

/**
 * Size the reply box to its text. A line is 22.4px, so the measured height
 * rounds and the box can "overflow" by under a pixel: the scroll bar stays
 * hidden until the text is really taller than the box can grow.
 */
function fitComposer(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  const needed = el.scrollHeight;
  el.style.height = `${Math.min(needed + 1, COMPOSER_MAX_PX)}px`;
  el.style.overflowY = needed > COMPOSER_MAX_PX ? "auto" : "hidden";
}

function pageBottom() {
  const el = document.scrollingElement ?? document.documentElement;
  return el.scrollHeight - window.scrollY - window.innerHeight;
}

export function ChatShell(props: Props) {
  const inner = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const atBottom = useRef(false);
  const [showJump, setShowJump] = useState(false);
  const [draft, setDraft] = useState("");

  const toBottom = useCallback((smooth = false) => {
    const el = document.scrollingElement ?? document.documentElement;
    window.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  // A conversation under way opens at its latest message.
  const startAtEnd = !!props.startAtEnd;
  useEffect(() => {
    if (!startAtEnd) return;
    atBottom.current = true;
    toBottom();
  }, [startAtEnd, toBottom]);

  // Follow the conversation as it grows, unless the member scrolled up to read.
  useEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    // The first measurement is the page arriving, not the conversation growing.
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      if (atBottom.current) toBottom();
      else if (pageBottom() > NEAR_BOTTOM_PX) setShowJump(true);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [toBottom]);

  // Only the member scrolling up stops the page following new text. A smooth
  // scroll to the bottom passes through the middle of the page on its way
  // down, and must not be read as the member leaving the bottom.
  useEffect(() => {
    let lastY = window.scrollY;
    function onScroll() {
      if (pageBottom() < NEAR_BOTTOM_PX) {
        atBottom.current = true;
        setShowJump(false);
      } else if (window.scrollY < lastY - 2) {
        atBottom.current = false;
      }
      lastY = window.scrollY;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // A phone keyboard covers the page without resizing it (Android Chrome, and
  // iOS Safari), so a reply box stuck to the bottom of the page would sit
  // under it. While someone is typing, lift the box by however much of the
  // page the keyboard covers (--chat-kb, read by .chat-dock). Pinch zoom also
  // shrinks the visible area, so nothing moves unless a field has focus.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let last = 0;
    const update = () => {
      const typing = document.activeElement instanceof HTMLElement && document.activeElement.matches("input, textarea, select, [contenteditable]");
      const kb = keyboardInset({ innerHeight: window.innerHeight, visualHeight: vv.height, visualOffsetTop: vv.offsetTop, typing });
      if (kb === last) return;
      root.style.setProperty("--chat-kb", `${kb}px`);
      // The keyboard just opened: keep the latest message in view above it.
      if (kb > 0 && last === 0 && atBottom.current) requestAnimationFrame(() => toBottom());
      last = kb;
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("focusin", update);
    window.addEventListener("focusout", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("focusin", update);
      window.removeEventListener("focusout", update);
      root.style.removeProperty("--chat-kb");
    };
  }, [toBottom]);

  useEffect(() => {
    if (!props.focusKey) return;
    atBottom.current = true;
    toBottom(true);
  }, [props.focusKey, toBottom]);

  function grow() {
    if (input.current) fitComposer(input.current);
  }

  // Words from the microphone go into the box, to check before sending.
  const [inserted, setInserted] = useState(0);
  const insert = props.insert;
  if (insert && insert.id !== inserted) {
    setInserted(insert.id);
    const words = insert.text.trim();
    if (words) setDraft((prev) => `${prev} ${words}`.replace(/\s+/g, " ").trimStart());
  }
  useEffect(() => {
    if (input.current) fitComposer(input.current);
  }, [inserted]);

  function send() {
    const text = draft.trim();
    if (!text || props.working) return;
    props.onSend(text);
    setDraft("");
    atBottom.current = true;
    requestAnimationFrame(() => {
      grow();
      toBottom(true);
    });
  }

  return (
    <section className="chat-box" aria-label={props.title}>
      <div className="chat-thread" role="log" aria-live="polite" aria-busy={props.working}>
        <div ref={inner} className="chat-thread-inner">
          {props.children}
          {props.footer}
        </div>
      </div>

      <div className="chat-dock">
        {showJump && (
          <button
            type="button"
            className="chat-jump"
            onClick={() => {
              atBottom.current = true;
              setShowJump(false);
              toBottom(true);
            }}
          >
            <ArrowDown size={14} className="mr-1 inline" aria-hidden="true" />
            Jump to latest
          </button>
        )}
        {props.suggestions && props.suggestions.length > 0 && !props.working && (
          <div className="chat-chips" role="group" aria-label="Suggested questions">
            {props.suggestions.map((s) => (
              <button key={s} type="button" className="chat-chip" title={s} onClick={() => props.onSuggestion?.(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          className="chat-composer"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <label htmlFor="chat-input" className="sr-only">
            Your message
          </label>
          <textarea
            id="chat-input"
            ref={input}
            rows={1}
            value={draft}
            enterKeyHint="send"
            placeholder={props.placeholder}
            maxLength={2000}
            onChange={(e) => {
              setDraft(e.target.value);
              grow();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          {!props.working ? props.composerTool : null}
          {props.working ? (
            <button type="button" className="chat-send" data-stop="true" onClick={props.onStop} aria-label="Stop">
              <Square size={14} fill="currentColor" aria-hidden="true" />
            </button>
          ) : (
            <button type="submit" className="chat-send" disabled={!draft.trim()} aria-label="Send">
              <ArrowUp size={18} aria-hidden="true" />
            </button>
          )}
        </form>
      </div>
    </section>
  );
}

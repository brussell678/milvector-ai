"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { readEvents, type ChatEvent } from "@/lib/chat/stream";
import { CHAT_TURN_CHARS, CHAT_TURNS_SENT, type ChatToolId } from "@/lib/chat/tools";
import type { Transcript } from "@/lib/chat/transcript";
import { conversationTitle, fitForSaving, isAccountChatTool } from "@/lib/chat/conversations";
import { announceChatsChanged, deleteChat, markNewChat, newConversationId, uploadChat } from "@/components/chat/account-chats";

// One chat's state, shared by every chat tool: the messages, what is working
// right now, the follow-up stream, and the copy kept in the member's browser
// (D3a: a refresh or a locked phone does not lose the chat; New chat clears
// it). The MOS, JD and resume chats are also saved to the member's account
// (docs/AI_TOOLS_PRD.md 3b): New chat starts another and keeps the old one.

export type ChatMessage<Result, Run> =
  // action: a run the member started ("Translate: 0311"). paste: text never
  // sent to the model as a turn (a whole posting pasted into the reply box,
  // or a VA condition's description, which goes only to its analysis).
  | { id: string; role: "user"; text: string; action?: boolean; paste?: boolean }
  // local: written by the page, not the model (an offer to run the tool), so
  // it is not sent to the model or written into the transcript.
  | { id: string; role: "assistant"; kind: "text"; text: string; streaming?: boolean; stopped?: boolean; error?: string; question?: string; suggestions?: string[]; run?: Run | null; local?: boolean }
  | { id: string; role: "assistant"; kind: "result"; result: Result; inputs: Run }
  // crisis: the Veterans Crisis Line card (the VA chat, docs/CHAT_TOOLS_PLAN.md 4.5).
  | { id: string; role: "assistant"; kind: "notice"; text: string; tone: "info" | "error" | "success" | "crisis"; href?: string; hrefLabel?: string };

export type Busy = { kind: "run" | "reply"; label: string; detail?: string } | null;

// savedAt: when the chat last changed. cid: its id on the account. synced: the
// account has had it at least once, so its absence there means it was deleted.
// accountAt: when the account last took a copy.
export type StoredChat<Result, Run, Extra> = { v: 1; savedAt: number; messages: ChatMessage<Result, Run>[]; extra: Extra; cid?: string; synced?: boolean; title?: string; accountAt?: number };

const DAY_MS = 24 * 60 * 60 * 1000;
// How long the chat sits unchanged before it is sent to the account.
const SAVE_AFTER_MS = 1500;
const KEEP_MESSAGES = 120;
const FRIENDLY = "Something went wrong on our end. Your chat is still here. Try again in a few seconds.";
const OFFLINE = "That didn't go through. Check your connection and try again.";

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const storageKey = (tool: ChatToolId, userId: string) => `mv.chat.v1.${tool}.${userId}`;

// "local": kept in the browser (7 days unless a tool says otherwise).
// "session": kept only in the open tab, gone when it closes (the VA chat by
// default, D9). A chat lives in one of them at a time.
export type ChatStorage = "local" | "session";
const storeFor = (storage: ChatStorage) => (storage === "session" ? window.sessionStorage : window.localStorage);
const otherStore = (storage: ChatStorage) => (storage === "session" ? window.localStorage : window.sessionStorage);

/**
 * The chat this member left on this device, if any and under 7 days old. Read
 * only in the browser, when the chat's state is first created; an answer cut
 * off by a reload is kept as stopped.
 */
export function readChat<Result, Run, Extra>(tool: ChatToolId, userId: string, storage: ChatStorage = "local", keepDays = 7): StoredChat<Result, Run, Extra> | null {
  try {
    const raw = storeFor(storage).getItem(storageKey(tool, userId));
    if (!raw) return null;
    const value = JSON.parse(raw) as StoredChat<Result, Run, Extra>;
    if (value?.v !== 1 || !Array.isArray(value.messages) || Date.now() - value.savedAt > keepDays * DAY_MS) return null;
    return {
      ...value,
      messages: value.messages.map((m) => (m.role === "assistant" && m.kind === "text" && m.streaming ? { ...m, streaming: false, stopped: true } : m)),
    };
  } catch {
    return null;
  }
}

/** Put a chat in this device's long-term store, or remove it (null). */
export function writeChat(tool: ChatToolId, userId: string, chat: StoredChat<unknown, unknown, unknown> | null) {
  try {
    if (chat) window.localStorage.setItem(storageKey(tool, userId), JSON.stringify(chat));
    else window.localStorage.removeItem(storageKey(tool, userId));
  } catch {
    // Private browsing or a full store.
  }
}

const subscribeNever = () => () => {};
/** False on the server and while the page hydrates, then true: the chat renders from browser storage only then. */
export function useBrowserReady(): boolean {
  return useSyncExternalStore(subscribeNever, () => true, () => false);
}

export function useChatSession<Result, Run, Extra>(args: {
  tool: ChatToolId;
  userId: string;
  // What readChat returned when the page opened.
  initial: StoredChat<Result, Run, Extra> | null;
  // The member's inputs and latest result, sent with each follow-up.
  context: () => unknown;
  // Tool state kept with the messages (the inputs, for one).
  extra: Extra;
  storage?: ChatStorage;
  // The chat's name in the saved-chat lists (the job, the MOS); otherwise the
  // member's first message.
  title?: (messages: ChatMessage<Result, Run>[]) => string;
  // The job the chat is about, if any (Phase 3c).
  jobOf?: (messages: ChatMessage<Result, Run>[]) => string | null;
}) {
  const storage = args.storage ?? "local";
  const key = storageKey(args.tool, args.userId);
  const tool = args.tool;
  const account = storage === "local" && isAccountChatTool(tool);
  const [messages, setMessages] = useState<ChatMessage<Result, Run>[]>(() => args.initial?.messages ?? []);
  // The chat's id on the account, and whether the account has had it.
  const [cid, setCid] = useState<string>(() => args.initial?.cid ?? newConversationId());
  const synced = useRef(!!args.initial?.synced);
  // What was last written, so opening a chat does not count as using it.
  const written = useRef<string | null>(args.initial ? JSON.stringify({ messages: args.initial.messages.slice(-KEEP_MESSAGES), extra: args.initial.extra }) : null);
  const savedAt = useRef(args.initial?.savedAt ?? Date.now());
  // Sending to the account: off for good once it says it is not set up (0050).
  const accountOff = useRef(!account);
  // Whether New chat keeps this chat (on the account): known once a save answers.
  const [onAccount, setOnAccount] = useState(account && !!args.initial?.synced);
  // When the account last took a copy, for "Saved to your account just now".
  const [accountSavedAt, setAccountSavedAt] = useState<number | null>(() => (account && args.initial?.synced ? (args.initial.accountAt ?? args.initial.savedAt) : null));
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; send: (keepalive?: boolean) => void } | null>(null);
  // A save on its way, so a delete waits for it and is not undone by it.
  const inflight = useRef<Promise<unknown> | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const controller = useRef<AbortController | null>(null);
  const latest = useRef(messages);
  useEffect(() => {
    latest.current = messages;
  }, [messages]);

  // Kept in one place only: switching where it lives moves it, and turning
  // off "keep on this device" removes the long-term copy.
  const naming = useRef(args.title);
  const jobbing = useRef(args.jobOf);
  useEffect(() => {
    naming.current = args.title;
    jobbing.current = args.jobOf;
  });
  useEffect(() => {
    const title = naming.current?.(messages) ?? "";
    const jobId = jobbing.current?.(messages) ?? null;
    const kept = messages.slice(-KEEP_MESSAGES);
    const content = JSON.stringify({ messages: kept, extra: args.extra });
    const changed = content !== written.current;
    written.current = content;
    if (changed) savedAt.current = Date.now();
    try {
      otherStore(storage).removeItem(key);
      if (messages.length === 0) storeFor(storage).removeItem(key);
      else storeFor(storage).setItem(key, JSON.stringify({ v: 1, savedAt: savedAt.current, messages: kept, extra: args.extra, cid, synced: synced.current, title, accountAt: accountSavedAt ?? undefined }));
    } catch {
      // Private browsing or a full store: the chat still works, it just is not kept.
    }
    if (!changed || accountOff.current || messages.length === 0 || !isAccountChatTool(tool)) return;
    // A moment after the chat stops changing (an answer still streaming keeps
    // changing it), the account gets a copy. Leaving the page sends it at once.
    const id = cid;
    const send = (keepalive?: boolean) => {
      pending.current = null;
      const chat = { v: 1 as const, messages: fitForSaving(kept, args.extra), extra: args.extra };
      const upload = uploadChat({ id, tool, title: conversationTitle(chat.messages, title), jobId, chat, keepalive });
      inflight.current = upload;
      void upload.then((sent) => {
        if (sent === "unavailable") {
          accountOff.current = true;
          setOnAccount(false);
        }
        if (sent !== "ok") return;
        setOnAccount(true);
        setAccountSavedAt(Date.now());
        synced.current = true;
        try {
          const now = storeFor(storage).getItem(key);
          const value = now ? (JSON.parse(now) as StoredChat<Result, Run, Extra>) : null;
          if (value?.cid === id) storeFor(storage).setItem(key, JSON.stringify({ ...value, synced: true, accountAt: Date.now() }));
        } catch {
          // The flag only saves a request next time.
        }
        announceChatsChanged();
      });
    };
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = { timer: setTimeout(() => send(), SAVE_AFTER_MS), send };
  }, [key, messages, args.extra, storage, cid, tool, accountSavedAt]);

  // A copy not yet sent goes when the page is hidden or left.
  useEffect(() => {
    if (!account) return;
    const flush = () => {
      const next = pending.current;
      if (!next) return;
      clearTimeout(next.timer);
      next.send(true);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [account]);

  const push = useCallback((message: ChatMessage<Result, Run>) => setMessages((prev) => [...prev, message]), []);
  const patch = useCallback(
    (id: string, change: Partial<ChatMessage<Result, Run>>) => setMessages((prev) => prev.map((m) => (m.id === id ? ({ ...m, ...change } as ChatMessage<Result, Run>) : m))),
    [],
  );

  /** A fresh signal for the next run or answer; Stop aborts it. */
  const begin = useCallback(() => {
    controller.current?.abort();
    controller.current = new AbortController();
    return controller.current.signal;
  }, []);
  const stop = useCallback(() => controller.current?.abort(), []);

  // New chat: the old one stays on the account; this one gets a new id.
  // discard: drop a save not yet sent (the chat is being deleted).
  const reset = useCallback((discard = false) => {
    controller.current?.abort();
    const next = pending.current;
    if (next) {
      clearTimeout(next.timer);
      pending.current = null;
      if (!discard) next.send();
    }
    setBusy(null);
    setMessages([]);
    synced.current = false;
    setAccountSavedAt(null);
    setCid(newConversationId());
    if (isAccountChatTool(tool)) markNewChat(tool, args.userId);
  }, [tool, args.userId]);

  /** Delete this chat from the account and this device, then start a new one. False: it was not deleted. */
  const remove = useCallback(async (): Promise<boolean> => {
    if (!isAccountChatTool(tool)) return false;
    const next = pending.current;
    if (next) clearTimeout(next.timer);
    pending.current = null;
    await inflight.current?.catch(() => null);
    const ok = await deleteChat(tool, args.userId, cid);
    if (ok) reset(true);
    return ok;
  }, [tool, args.userId, cid, reset]);

  /**
   * Ask a follow-up question; the answer streams into a new message. between:
   * a message to show right after the question, before the answer (the VA
   * chat's crisis card, so it follows the words that called for it).
   */
  const ask = useCallback(
    async (question: string, retryOf?: string, between?: ChatMessage<Result, Run>) => {
      const text = question.trim();
      if (!text || busy) return;
      // A retry resends the question that failed, so the history stops before it.
      const at = retryOf ? latest.current.findIndex((m) => m.id === retryOf) : -1;
      const history = at >= 0 ? latest.current.slice(0, Math.max(0, at - 1)) : latest.current;
      const turns = history
        .flatMap((m): { role: "user" | "assistant"; content: string }[] => {
          if (m.role === "user") return m.paste ? [] : [{ role: "user" as const, content: m.text.slice(0, CHAT_TURN_CHARS) }];
          if (m.kind === "text" && !m.error && !m.streaming && !m.local && m.text.trim()) return [{ role: "assistant" as const, content: m.text.slice(0, CHAT_TURN_CHARS) }];
          return [];
        })
        .slice(-CHAT_TURNS_SENT);
      const answerId = newId();
      if (retryOf) setMessages((prev) => prev.filter((m) => m.id !== retryOf));
      else push({ id: newId(), role: "user", text });
      if (between) push(between);
      push({ id: answerId, role: "assistant", kind: "text", text: "", streaming: true, question: text });
      setBusy({ kind: "reply", label: "Writing an answer" });
      const signal = begin();
      let answer = "";
      let finished = false;
      try {
        const res = await fetch(`/api/chat/${args.tool}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, turns, context: args.context() }),
          signal,
        });
        if (!res.ok || !res.body || !(res.headers.get("content-type") ?? "").includes("text/event-stream")) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          patch(answerId, { streaming: false, error: typeof data.error === "string" ? data.error : FRIENDLY });
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const handle = (event: ChatEvent) => {
          if (event.type === "delta") {
            answer += event.text;
            patch(answerId, { text: answer });
          } else if (event.type === "done") {
            finished = true;
            patch(answerId, { streaming: false, suggestions: event.suggestions, run: (event.run as Run | null) ?? null });
          } else if (event.type === "error") {
            finished = true;
            patch(answerId, { streaming: false, error: event.error });
          }
        };
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const { events, rest } = readEvents(buffer);
          buffer = rest;
          events.forEach(handle);
        }
        readEvents(buffer + "\n\n").events.forEach(handle);
        if (!finished) patch(answerId, answer ? { streaming: false, stopped: true } : { streaming: false, error: FRIENDLY });
      } catch {
        if (signal.aborted) patch(answerId, { streaming: false, stopped: true });
        else patch(answerId, { streaming: false, error: OFFLINE });
      } finally {
        setBusy(null);
      }
    },
    [args, busy, begin, patch, push],
  );

  /** Download the chat as a Word file, or save it to My Files. */
  const exportChat = useCallback(async (mode: "download" | "save", transcript: Transcript): Promise<{ ok: true; fileName?: string } | { ok: false; error: string }> => {
    try {
      const res = await fetch("/api/chat/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool: args.tool, mode, savedOn: new Date().toLocaleDateString("en-CA"), ...transcript }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        return { ok: false, error: typeof data.error === "string" ? data.error : FRIENDLY };
      }
      if (mode === "save") {
        const data = (await res.json()) as { fileName?: string };
        return { ok: true, fileName: data.fileName };
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "milvector_chat.docx";
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      return { ok: true, fileName: name };
    } catch {
      return { ok: false, error: OFFLINE };
    }
  }, [args.tool]);

  return { messages, setMessages, push, patch, busy, setBusy, begin, stop, reset, remove, ask, exportChat, onAccount, accountSavedAt };
}

export const CHAT_ERRORS = { friendly: FRIENDLY, offline: OFFLINE };

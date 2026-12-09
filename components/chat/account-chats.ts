"use client";

import { readChat, writeChat, type StoredChat } from "@/components/chat/use-chat-session";
import { conversationTitle, type AccountChatTool, type ConversationSummary } from "@/lib/chat/conversations";

// Chats kept on the member's account (docs/AI_TOOLS_PRD.md 3b), from the
// browser's side. The browser copy is the one the page works from; the
// account copy is what another device, or this one later, picks up.
// Before migration 0050 runs, every call answers "not available" and the
// browser copy is all there is, as before.

export const CHATS_CHANGED = "mv:chats-changed";
const WAIT_MS = 4000;
const DAY_MS = 24 * 60 * 60 * 1000;
// A chat from the account opens by itself only if it was used this recently;
// older ones open from the lists.
const OPENS_BY_ITSELF_DAYS = 7;

export const newConversationId = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16));

// When New chat was last tapped on this device: a chat on the account from
// before then does not open by itself (the member chose to start over).
const newChatKey = (tool: AccountChatTool, userId: string) => `mv.chat.new.${tool}.${userId}`;
export function markNewChat(tool: AccountChatTool, userId: string) {
  try {
    window.localStorage.setItem(newChatKey(tool, userId), String(Date.now()));
  } catch {
    // Private browsing: the newest chat may open next time, which is harmless.
  }
}
function newChatAt(tool: AccountChatTool, userId: string): number {
  try {
    return Number(window.localStorage.getItem(newChatKey(tool, userId))) || 0;
  } catch {
    return 0;
  }
}

export const announceChatsChanged = () => window.dispatchEvent(new Event(CHATS_CHANGED));

type Saved = { id: string; tool: AccountChatTool; title: string; chat: { v: 1; messages: unknown[]; extra: unknown }; updatedAt: string };
type Answer<T> = { available: false } | { available: true; found: false } | { available: true; found: true; value: T } | { failed: true };

async function getJson<T>(url: string, pick: (data: Record<string, unknown>) => T | null): Promise<Answer<T>> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(WAIT_MS) });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (data.available === false) return { available: false };
    if (res.status === 404) return { available: true, found: false };
    if (!res.ok) return { failed: true };
    const value = pick(data);
    return value === null ? { available: true, found: false } : { available: true, found: true, value };
  } catch {
    return { failed: true };
  }
}

const fetchSaved = (id: string) => getJson<Saved>(`/api/conversations/${encodeURIComponent(id)}`, (data) => (data.conversation as Saved | undefined) ?? null);
const fetchNewest = (tool: AccountChatTool) =>
  getJson<ConversationSummary>(`/api/conversations?tool=${tool}&limit=1`, (data) => ((data.conversations as ConversationSummary[] | undefined) ?? [])[0] ?? null);

/** Save a chat to the account. "unavailable" until 0050 runs. */
export async function uploadChat(args: { id: string; tool: AccountChatTool; title: string; jobId?: string | null; chat: { v: 1; messages: unknown[]; extra: unknown }; keepalive?: boolean }): Promise<"ok" | "unavailable" | "failed"> {
  try {
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: args.id, tool: args.tool, title: args.title, jobId: args.jobId ?? null, chat: args.chat }),
      keepalive: args.keepalive,
    });
    const data = (await res.json().catch(() => ({}))) as { available?: boolean; ok?: boolean };
    if (data.available === false) return "unavailable";
    return res.ok && data.ok ? "ok" : "failed";
  } catch {
    return "failed";
  }
}

/** Delete a saved chat, and this device's copy of it. */
export async function deleteChat(tool: AccountChatTool, userId: string, id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) return false;
    const local = readChat(tool, userId);
    if (local?.cid === id) writeChat(tool, userId, null);
    announceChatsChanged();
    return true;
  } catch {
    return false;
  }
}

// Taken from the account now, so this device counts it from now: an older
// chat opened from the list is not dropped by the 7-day rule for this device.
function asStored<Result, Run, Extra>(saved: Saved): StoredChat<Result, Run, Extra> {
  return { v: 1, savedAt: Math.max(Date.now(), new Date(saved.updatedAt).getTime()), messages: saved.chat.messages as StoredChat<Result, Run, Extra>["messages"], extra: saved.chat.extra as Extra, cid: saved.id, synced: true, accountAt: new Date(saved.updatedAt).getTime() };
}

export type StartingChat = { note: string | null };

/**
 * Decide which chat the tool opens with, and leave it in this device's store
 * for the page to read:
 * - ?c=id: that saved chat.
 * - A chat on this device never sent to the account: it stays, and is sent.
 * - Otherwise the newest of this device's chat and the account's (used in the
 *   last 7 days); a chat deleted on another device or past 90 days is dropped.
 * - startNew (a job handed over from the AI Tools page): a new chat, once this
 *   device's chat is safe on the account. If it cannot be sent, it stays and
 *   the job is added to it, so nothing is lost.
 * Any failure, or no answer within a few seconds, keeps this device's chat.
 */
export async function chooseStartingChat(tool: AccountChatTool, userId: string, open: string | null, startNew = false): Promise<StartingChat> {
  const local = readChat(tool, userId);
  const keep = (chat: StoredChat<unknown, unknown, unknown> | null) => writeChat(tool, userId, chat);

  if (startNew && !open) {
    if (local?.messages.length && !local.synced) {
      const cid = local.cid ?? newConversationId();
      const sent = await uploadChat({ id: cid, tool, title: conversationTitle(local.messages, local.title), chat: { v: 1, messages: local.messages, extra: local.extra } });
      if (sent !== "ok") {
        keep({ ...local, cid });
        return { note: null };
      }
      announceChatsChanged();
    }
    keep(null);
    markNewChat(tool, userId);
    return { note: null };
  }

  if (open) {
    if (local?.cid === open) return { note: null };
    const asked = await fetchSaved(open);
    if ("available" in asked && asked.available && asked.found) {
      keep(asStored(asked.value));
      return { note: null };
    }
    if ("available" in asked && asked.available && !asked.found) return { note: "That chat is not on your account anymore. It was deleted, or it was more than 90 days old." };
    if ("failed" in asked) return { note: "That chat did not load. Check your connection and try again." };
    return { note: null };
  }

  // Not yet on the account: send it now (the one-time upload after 0050 runs).
  if (local && local.messages.length && !local.synced) {
    const cid = local.cid ?? newConversationId();
    const sent = await uploadChat({ id: cid, tool, title: conversationTitle(local.messages, local.title), chat: { v: 1, messages: local.messages, extra: local.extra } });
    keep({ ...local, cid, synced: sent === "ok", ...(sent === "ok" ? { accountAt: Date.now() } : {}) });
    if (sent === "ok") announceChatsChanged();
    return { note: null };
  }

  const newest = await fetchNewest(tool);
  if (!("available" in newest) || !newest.available) return { note: null };
  const startedOver = newChatAt(tool, userId);
  const fresh = (iso: string) => {
    const at = new Date(iso).getTime();
    return Date.now() - at < OPENS_BY_ITSELF_DAYS * DAY_MS && at > startedOver;
  };
  const openNewest = async () => {
    if (!newest.found || !fresh(newest.value.updatedAt)) return false;
    const got = await fetchSaved(newest.value.id);
    if (!("available" in got) || !got.available || !got.found) return false;
    keep(asStored(got.value));
    return true;
  };

  if (!local?.cid) {
    if (!local) await openNewest();
    return { note: null };
  }
  // Another chat used more recently, here or on another device.
  if (newest.found && newest.value.id !== local.cid && new Date(newest.value.updatedAt).getTime() > local.savedAt) {
    if (await openNewest()) return { note: null };
  }
  const mine = await fetchSaved(local.cid);
  if ("available" in mine && mine.available && !mine.found) {
    // Deleted on another device, or past 90 days.
    keep(null);
    await openNewest();
    return { note: null };
  }
  if ("available" in mine && mine.available && mine.found && new Date(mine.value.updatedAt).getTime() > local.savedAt + 1000) keep(asStored(mine.value));
  return { note: null };
}

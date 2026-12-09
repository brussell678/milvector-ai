import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseStartingChat, markNewChat } from "@/components/chat/account-chats";
import { readChat } from "@/components/chat/use-chat-session";

// Which chat a tool opens with (Phase 3b), against a fake account and a fake
// browser store. The page then reads whatever this leaves in the store.

const USER = "user-1";
const KEY = `mv.chat.v1.jd_decoder.${USER}`;
const HOUR = 60 * 60 * 1000;
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type Row = { id: string; title: string; updatedAt: string; messages: unknown[] };
let store: Map<string, string>;
let account: Map<string, Row> | null; // null: migration 0050 has not run
let offline: boolean;
let posts: { id: string }[];

const msg = (text: string) => ({ id: text, role: "user", text });
const local = () => {
  const raw = store.get(KEY);
  return raw ? (JSON.parse(raw) as { cid?: string; synced?: boolean; messages: { text: string }[] }) : null;
};
const putLocal = (value: Record<string, unknown>) => store.set(KEY, JSON.stringify({ v: 1, extra: {}, ...value }));
const putAccount = (row: Row) => account!.set(row.id, row);
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  store = new Map();
  account = new Map();
  offline = false;
  posts = [];
  const fakeStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  vi.stubGlobal("window", { localStorage: fakeStorage, sessionStorage: fakeStorage, dispatchEvent: () => true });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      if (offline) throw new TypeError("offline");
      if (!account) return json({ available: false });
      const url = new URL(input, "http://127.0.0.1");
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { id: string; title: string; chat: { messages: unknown[] } };
        posts.push({ id: body.id });
        account.set(body.id, { id: body.id, title: body.title, updatedAt: new Date().toISOString(), messages: body.chat.messages });
        return json({ available: true, ok: true });
      }
      if (url.pathname === "/api/conversations") {
        const rows = [...account.values()].sort((x, y) => y.updatedAt.localeCompare(x.updatedAt)).slice(0, 1);
        return json({ available: true, conversations: rows.map((r) => ({ id: r.id, tool: "jd_decoder", title: r.title, updatedAt: r.updatedAt })) });
      }
      const id = url.pathname.split("/").pop()!;
      const row = account.get(id);
      if (!row) return json({ available: true, error: "gone" }, 404);
      return json({ available: true, conversation: { id, tool: "jd_decoder", title: row.title, updatedAt: row.updatedAt, chat: { v: 1, messages: row.messages, extra: {} } } });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("before migration 0050 runs", () => {
  it("keeps this device's chat exactly as it was", async () => {
    account = null;
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("mine")] });
    expect(await chooseStartingChat("jd_decoder", USER, null)).toEqual({ note: null });
    expect(local()?.messages[0].text).toBe("mine");
    expect(local()?.synced).toBe(false);
  });
});

describe("after it runs", () => {
  it("sends a chat this device never sent, once, and keeps it open", async () => {
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("mine")] });
    await chooseStartingChat("jd_decoder", USER, null);
    expect(posts).toHaveLength(1);
    expect(local()).toMatchObject({ cid: posts[0].id, synced: true });
    expect(account!.get(posts[0].id)?.messages).toEqual([msg("mine")]);
    await chooseStartingChat("jd_decoder", USER, null);
    expect(posts).toHaveLength(1);
  });

  it("opens the newest chat from another device on a device with none", async () => {
    putAccount({ id: A, title: "Program Manager", updatedAt: ago(HOUR), messages: [msg("from phone")] });
    await chooseStartingChat("jd_decoder", USER, null);
    expect(local()).toMatchObject({ cid: A, synced: true });
    expect(local()?.messages[0].text).toBe("from phone");
  });

  it("does not open a chat older than a week by itself", async () => {
    putAccount({ id: A, title: "Old", updatedAt: ago(8 * 24 * HOUR), messages: [msg("old")] });
    await chooseStartingChat("jd_decoder", USER, null);
    expect(local()).toBeNull();
  });

  it("does not reopen a chat from before New chat was tapped here", async () => {
    putAccount({ id: A, title: "Earlier", updatedAt: ago(HOUR), messages: [msg("earlier")] });
    markNewChat("jd_decoder", USER);
    await chooseStartingChat("jd_decoder", USER, null);
    expect(local()).toBeNull();
  });

  it("switches to a chat used more recently on another device", async () => {
    putAccount({ id: A, title: "Here", updatedAt: ago(3 * HOUR), messages: [msg("here")] });
    putAccount({ id: B, title: "Phone", updatedAt: ago(HOUR), messages: [msg("phone")] });
    putLocal({ savedAt: Date.now() - 3 * HOUR, messages: [msg("here")], cid: A, synced: true });
    await chooseStartingChat("jd_decoder", USER, null);
    expect(local()).toMatchObject({ cid: B });
  });

  it("takes the account's copy of the same chat when it is newer", async () => {
    putAccount({ id: A, title: "Same", updatedAt: ago(HOUR), messages: [msg("one"), msg("two from phone")] });
    putLocal({ savedAt: Date.now() - 3 * HOUR, messages: [msg("one")], cid: A, synced: true });
    await chooseStartingChat("jd_decoder", USER, null);
    expect(local()?.messages.map((m) => m.text)).toEqual(["one", "two from phone"]);
  });

  it("keeps this device's copy when it is the newer one", async () => {
    putAccount({ id: A, title: "Same", updatedAt: ago(3 * HOUR), messages: [msg("one")] });
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("one"), msg("two here")], cid: A, synced: true });
    await chooseStartingChat("jd_decoder", USER, null);
    expect(local()?.messages.map((m) => m.text)).toEqual(["one", "two here"]);
  });

  it("drops a chat deleted on another device, and does not send it back", async () => {
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("deleted elsewhere")], cid: A, synced: true });
    await chooseStartingChat("jd_decoder", USER, null);
    expect(local()).toBeNull();
    expect(posts).toHaveLength(0);
    expect(account!.size).toBe(0);
  });

  it("opens a saved chat named by ?c=, even one weeks old", async () => {
    putAccount({ id: B, title: "Picked", updatedAt: ago(30 * 24 * HOUR), messages: [msg("picked")] });
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("current")], cid: A, synced: true });
    expect(await chooseStartingChat("jd_decoder", USER, B)).toEqual({ note: null });
    expect(local()).toMatchObject({ cid: B });
    // The page reads it with the device's 7-day rule, so it must count as opened now.
    expect(readChat("jd_decoder", USER)?.messages).toEqual([msg("picked")]);
  });

  it("says so when ?c= names a chat that is gone, and keeps this device's", async () => {
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("current")], cid: A, synced: true });
    const { note } = await chooseStartingChat("jd_decoder", USER, B);
    expect(note).toMatch(/not on your account anymore/);
    expect(local()).toMatchObject({ cid: A });
  });

  it("offline: keeps this device's chat", async () => {
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("current")], cid: A, synced: true });
    offline = true;
    expect(await chooseStartingChat("jd_decoder", USER, null)).toEqual({ note: null });
    expect(local()).toMatchObject({ cid: A });
  });
});

describe("a job handed over from the AI Tools page", () => {
  it("starts a new chat when this device's chat is already on the account", async () => {
    putAccount({ id: A, title: "Earlier", updatedAt: ago(HOUR), messages: [msg("earlier")] });
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("earlier")], cid: A, synced: true });
    await chooseStartingChat("jd_decoder", USER, null, true);
    expect(local()).toBeNull();
    expect(account!.has(A)).toBe(true);
  });

  it("does not reopen the account's newest chat over it", async () => {
    putAccount({ id: A, title: "Earlier", updatedAt: ago(HOUR), messages: [msg("earlier")] });
    await chooseStartingChat("jd_decoder", USER, null, true);
    expect(local()).toBeNull();
  });

  it("sends a chat never sent before starting the new one", async () => {
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("mine")] });
    await chooseStartingChat("jd_decoder", USER, null, true);
    expect(posts).toHaveLength(1);
    expect(account!.get(posts[0].id)?.messages).toEqual([msg("mine")]);
    expect(local()).toBeNull();
  });

  it("keeps a chat it could not send, so nothing is lost", async () => {
    account = null;
    putLocal({ savedAt: Date.now() - HOUR, messages: [msg("mine")] });
    await chooseStartingChat("jd_decoder", USER, null, true);
    expect(local()?.messages[0].text).toBe("mine");
  });
});

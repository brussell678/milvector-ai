import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bridgeTicket, helpText, keyCheck, scrubMessage, type FeedbackRow } from "@/lib/support-bridge";

const KEY = "k".repeat(40);
const ID = "3f0e8a1c-1111-4222-8333-444455556666";
const row: FeedbackRow = {
  id: ID, created_at: "2027-01-01T12:00:00Z", user_id: null, name: "Will Parker", email: "will.parker@unit.example", feedback_type: "bug",
  message: "This is Will. The page will not load. Call me at 910-555-0142 or will.parker@unit.example. PARKER", suggested_tool: null, attachment_url: "x/y.png", status: "new",
};

const db = vi.hoisted(() => ({ ticket: null as Record<string, unknown> | null, rows: [] as unknown[], updates: [] as Record<string, unknown>[], filters: [] as unknown[][], sent: true as boolean, mails: [] as Record<string, unknown>[] }));
vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      for (const step of ["select", "gte", "in", "is", "order"]) q[step] = (...args: unknown[]) => (db.filters.push([step, ...args]), q);
      q.limit = async () => ({ data: db.rows, error: null });
      q.eq = () => q;
      q.maybeSingle = async () => ({ data: db.ticket, error: null });
      q.update = (values: Record<string, unknown>) => (db.updates.push(values), { eq: async () => ({ error: null }) });
      return q;
    },
  }),
}));
vi.mock("@/lib/email", () => ({ notifyUserAdminResponse: async (mail: Record<string, unknown>) => (db.mails.push(mail), db.sent) }));

const ask = (init: RequestInit = {}, query = "?since=2027-01-01T00:00:00Z", key = KEY) =>
  new Request("https://site.example/api/support-bridge" + query, { ...init, headers: { authorization: `Bearer ${key}` } });
const post = async (body: unknown) => {
  const { POST } = await import("@/app/api/support-bridge/route");
  const res = await POST(ask({ method: "POST", body: JSON.stringify(body) }, ""));
  return { code: res.status, body: await res.json() };
};

beforeEach(() => {
  process.env.SUPPORT_BRIDGE_KEY = KEY;
  Object.assign(db, { ticket: { email: row.email, feedback_type: "bug", message: row.message, status: "new", admin_response: null, admin_response_updated_at: null }, rows: [row], updates: [], filters: [], sent: true, mails: [] });
});
afterEach(() => { delete process.env.SUPPORT_BRIDGE_KEY; });

describe("the key", () => {
  it("is off with no key or a short one, and opens only for the exact key", () => {
    expect(keyCheck(`Bearer ${KEY}`, undefined)).toBe("off");
    expect(keyCheck("Bearer short", "short")).toBe("off");
    expect(keyCheck(null, KEY)).toBe("no");
    expect(keyCheck(`Bearer ${KEY}x`, KEY)).toBe("no");
    expect(keyCheck(`Bearer ${KEY}`, KEY)).toBe("yes");
  });
  it("hides the address when unset and refuses a wrong key before reading anything", async () => {
    const { GET, POST } = await import("@/app/api/support-bridge/route");
    expect((await GET(ask({}, undefined, "wrong"))).status).toBe(401);
    expect((await POST(ask({ method: "POST", body: "{}" }, "", "wrong"))).status).toBe(401);
    delete process.env.SUPPORT_BRIDGE_KEY;
    expect((await GET(ask())).status).toBe(404);
    expect(db.filters).toEqual([]);
  });
});

describe("what leaves the site", () => {
  it("takes out the person and keeps the problem", () => {
    const text = scrubMessage(row.message, row);
    expect(text).toContain("The page will not load");
    expect(text).not.toMatch(/Will|PARKER|910|@/);
  });
  it("hands over no name, email, account or file, and a reporter mark that is stable but says nothing", () => {
    const seen = bridgeTicket(row, KEY);
    expect(Object.keys(seen).sort()).toEqual(["can_reply", "created_at", "has_attachment", "id", "message", "reporter", "status", "type"]);
    expect(JSON.stringify(seen)).not.toMatch(/parker|y\.png/i);
    expect(bridgeTicket({ ...row, email: "WILL.parker@unit.example" }, KEY).reporter).toBe(seen.reporter);
    expect(bridgeTicket({ ...row, name: null, email: null }, KEY)).toMatchObject({ reporter: null, can_reply: false });
  });
  it("reads only cases nobody has answered", async () => {
    const { GET } = await import("@/app/api/support-bridge/route");
    const res = await GET(ask());
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.tickets).toHaveLength(1);
    expect(body.help.length).toBeGreaterThan(5);
    expect(db.filters).toContainEqual(["in", "status", ["new", "reviewing"]]);
    expect(db.filters).toContainEqual(["is", "admin_response", null]);
    expect((await GET(ask({}, "?since=yesterday"))).status).toBe(400);
  });
  it("describes the tools in the site's own words", () => {
    expect(helpText().every((item) => item.title && item.text)).toBe(true);
  });
});

describe("a reply", () => {
  it("is saved and emailed once", async () => {
    expect(await post({ id: ID, reply: "Fixed.", status: "resolved" })).toEqual({ code: 200, body: { ok: true, emailed: true } });
    expect(db.updates).toMatchObject([{ admin_response: "Fixed.", status: "resolved" }]);
    db.ticket = { ...db.ticket, admin_response: "Fixed.", status: "resolved" };
    expect((await post({ id: ID, reply: "Fixed.", status: "resolved" })).body).toEqual({ ok: true, emailed: true });
    expect(db.mails).toHaveLength(1);
  });
  it("puts the case back when the email does not go, so the next try sends it", async () => {
    db.sent = false;
    expect((await post({ id: ID, reply: "Fixed.", status: "resolved" })).code).toBe(502);
    expect(db.updates[1]).toMatchObject({ admin_response: null, status: "new" });
  });
  it("never writes over an answer the owner gave by hand", async () => {
    db.ticket = { ...db.ticket, admin_response: "Mine.", status: "resolved" };
    expect((await post({ id: ID, reply: "Other.", status: "resolved" })).body).toEqual({ ok: true, emailed: false });
    expect(db.updates).toEqual([]);
  });
  it("refuses a bad id, an empty reply and any other status", async () => {
    for (const bad of [{ id: "1", reply: "x", status: "resolved" }, { id: ID, reply: " ", status: "resolved" }, { id: ID, reply: "x", status: "archived" }, null]) expect((await post(bad)).code).toBe(400);
  });
});

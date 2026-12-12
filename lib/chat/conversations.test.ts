import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ACCOUNT_CHAT_TOOLS, conversationHref, conversationTitle, CONVERSATION_KEEP_DAYS, fitForSaving, isAccountChatTool, keptSince, savedChat, SaveConversationSchema, toSummary, whenUsed } from "@/lib/chat/conversations";

const ID = "3f2a9c1e-8b7d-4e6f-9a5b-1c2d3e4f5a6b";

describe("saved chats", () => {
  it("are only the MOS, JD, resume, interview, master resume and LinkedIn chats; never VA or SBP", () => {
    expect([...ACCOUNT_CHAT_TOOLS].sort()).toEqual(["fitrep_bullets", "interview_strategist", "jd_decoder", "linkedin_builder", "mos_translator", "resume_targeter"]);
    expect(isAccountChatTool("va_rating_navigator")).toBe(false);
    expect(isAccountChatTool("sbp_advisor")).toBe(false);
    expect(SaveConversationSchema.safeParse({ id: ID, tool: "va_rating_navigator", chat: { v: 1, messages: [{}], extra: {} } }).success).toBe(false);
    // The table refuses them too.
    const sql = readFileSync(path.join(process.cwd(), "supabase", "migrations", "0050_jobs_and_conversations.sql"), "utf8");
    expect(sql).toContain("check (tool in ('mos_translator', 'jd_decoder', 'resume_targeter'))");
    // 0051 adds the Phase 6 tools, still never VA or SBP.
    const later = readFileSync(path.join(process.cwd(), "supabase", "migrations", "0051_phase6_chat_tools.sql"), "utf8");
    expect(later).toContain("check (tool in ('mos_translator', 'jd_decoder', 'resume_targeter', 'interview_strategist', 'fitrep_bullets', 'linkedin_builder'))");
    expect(later).not.toMatch(/va_rating_navigator|sbp_advisor/);
  });

  it("are kept 90 days after last use", () => {
    expect(CONVERSATION_KEEP_DAYS).toBe(90);
    const now = Date.parse("2026-12-08T12:00:00Z");
    expect(keptSince(now)).toBe("2026-09-09T12:00:00.000Z");
  });

  it("save only with an id, a tool, and at least one message", () => {
    expect(SaveConversationSchema.safeParse({ id: ID, tool: "jd_decoder", chat: { v: 1, messages: [{ role: "user" }], extra: {} } }).success).toBe(true);
    expect(SaveConversationSchema.safeParse({ id: ID, tool: "jd_decoder", chat: { v: 1, messages: [], extra: {} } }).success).toBe(false);
    expect(SaveConversationSchema.safeParse({ id: "abc", tool: "jd_decoder", chat: { v: 1, messages: [{}], extra: {} } }).success).toBe(false);
  });

  it("open from ?c= only with a real id", () => {
    expect(savedChat(ID.toUpperCase())).toBe(ID);
    expect(savedChat("../admin")).toBeNull();
    expect(savedChat(undefined)).toBeNull();
    expect(conversationHref("jd_decoder", ID)).toBe(`/app/tools/jd-decoder?c=${ID}`);
  });
});

describe("conversationTitle", () => {
  it("uses the tool's name for the chat first", () => {
    expect(conversationTitle([{ role: "user", text: "Translate: 0311" }], "Program Manager at Acme")).toBe("Program Manager at Acme");
  });

  it("else the member's first message, without the action's verb", () => {
    expect(conversationTitle([{ role: "user", text: "Translate: 0311 Rifleman", action: true }])).toBe("0311 Rifleman");
    expect(conversationTitle([{ role: "user", text: "pasted posting", paste: true }, { role: "user", text: "What does   this job want?" }])).toBe("What does this job want?");
    expect(conversationTitle([{ role: "assistant", text: "Hi" }])).toBe("Untitled chat");
  });

  it("is never too long for the lists", () => {
    expect(conversationTitle([{ role: "user", text: "x".repeat(500) }]).length).toBe(120);
  });
});

describe("fitForSaving", () => {
  it("keeps the whole chat when it fits", () => {
    const messages = [{ text: "a" }, { text: "b" }];
    expect(fitForSaving(messages, {})).toEqual(messages);
  });

  it("drops the oldest messages until it fits, keeping the newest", () => {
    const messages = Array.from({ length: 40 }, (_, i) => ({ i, text: "x".repeat(1000) }));
    const kept = fitForSaving(messages, {}, 10_000);
    expect(JSON.stringify({ v: 1, messages: kept, extra: {} }).length).toBeLessThanOrEqual(10_000);
    expect(kept.at(-1)).toEqual(messages.at(-1));
    expect(kept.length).toBeGreaterThan(0);
  });
});

describe("whenUsed", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  it("says how long ago in plain words", () => {
    expect(whenUsed("2026-12-08T11:59:40Z", now)).toBe("just now");
    expect(whenUsed("2026-12-08T11:15:00Z", now)).toBe("45 min ago");
    expect(whenUsed("2026-12-08T11:00:00Z", now)).toBe("1 hour ago");
    expect(whenUsed("2026-12-07T10:00:00Z", now)).toBe("yesterday");
    expect(whenUsed("2026-12-04T12:00:00Z", now)).toBe("4 days ago");
    expect(whenUsed("2026-11-03T12:00:00Z", now)).toBe("Nov 3");
  });
});

describe("toSummary", () => {
  it("carries the chat's job status, whichever shape the join returns", () => {
    const row = { id: ID, tool: "jd_decoder", title: "PM at Acme", updated_at: "2026-12-08T12:00:00Z" };
    expect(toSummary({ ...row, job: { status: "applied" } })).toEqual({ id: ID, tool: "jd_decoder", title: "PM at Acme", updatedAt: "2026-12-08T12:00:00Z", jobStatus: "applied" });
    expect(toSummary({ ...row, job: [{ status: "interviewing" }] })?.jobStatus).toBe("interviewing");
    expect(toSummary({ ...row, job: null })?.jobStatus).toBeNull();
    expect(toSummary({ ...row, job: { status: "hired" } })?.jobStatus).toBeNull();
  });

  it("drops a tool that is not kept", () => {
    expect(toSummary({ id: ID, tool: "va_rating_navigator", title: "x", updated_at: "2026-12-08T12:00:00Z" })).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { activeLanes, composeReminder, coversFrom, fitrepNoteDue, isDue, openedSince, pickContent, type ContentItem, type ReminderTask } from "@/lib/reminders";

const now = new Date("2026-12-08T13:00:00Z");
const ctx = { easDate: "2027-06-30", planStart: new Date("2026-01-01T00:00:00Z") };
const task = (id: string, days: number, category = "Administrative"): ReminderTask => ({ id, title: `Task ${id}`, category, days_before_event: days });

describe("when an email is due", () => {
  it("never sends when off, and waits a full period otherwise", () => {
    expect(isDue("off", null, now)).toBe(false);
    expect(isDue("weekly", null, now)).toBe(true);
    expect(isDue("weekly", "2026-12-03T13:00:00Z", now)).toBe(false);
    expect(isDue("weekly", "2026-12-01T13:00:00Z", now)).toBe(true);
    expect(isDue("monthly", "2026-11-20T13:00:00Z", now)).toBe(false);
    expect(isDue("monthly", "2026-11-08T13:00:00Z", now)).toBe(true);
  });

  it("covers the time since the last email, or one period back for the first", () => {
    expect(coversFrom("weekly", null, now).toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(coversFrom("monthly", "2026-11-02T00:00:00Z", now).toISOString().slice(0, 10)).toBe("2026-11-02");
  });
});

describe("what goes in it", () => {
  // EAS 2027-06-30: 205 days before is 2026-12-07, 210 is 2026-12-02, 220 is 2026-11-22.
  const tasks = [task("a", 205), task("b", 210, "Employment"), task("c", 220), task("d", 100)];

  it("lists plan items that opened in the window and aren't done", () => {
    const since = new Date("2026-12-01T13:00:00Z");
    expect(openedSince(tasks, new Set(), ctx, since, now).map((i) => i.title)).toEqual(["Task b", "Task a"]);
    expect(openedSince(tasks, new Set(["a"]), ctx, since, now).map((i) => i.title)).toEqual(["Task b"]);
  });

  it("picks unsent articles first, then links, that fit what's on the plan", () => {
    const pool: ContentItem[] = [
      { key: "link:1", title: "SkillBridge Program", url: "https://skillbridge.osd.mil", category: "Employment", kind: "link" },
      { key: "article:1", title: "SkillBridge Planning", url: "/kb#1", category: "Employment", kind: "article" },
      { key: "article:2", title: "VA Benefits Quick Start", url: "/kb#2", category: "VA Benefits", kind: "article" },
      { key: "article:3", title: "Build Your Transition Timeline", url: "/kb#3", category: "Transition Planning", kind: "article" },
    ];
    const lanes = activeLanes(tasks, new Set(), ctx, now);
    expect([...lanes].sort()).toEqual(["career", "tap"]);
    expect(pickContent(pool, new Set(), lanes).map((c) => c.key)).toEqual(["article:3", "article:1", "link:1"]);
    expect(pickContent(pool, new Set(["article:1", "article:3"]), lanes).map((c) => c.key)).toEqual(["link:1"]);
  });

  it("asks about new reports at most every 90 days, and only while serving", () => {
    expect(fitrepNoteDue({ inService: true, lastReportAt: "2026-06-01T00:00:00Z", lastNoteAt: null, now })).toBe(true);
    expect(fitrepNoteDue({ inService: true, lastReportAt: "2026-11-01T00:00:00Z", lastNoteAt: null, now })).toBe(false);
    expect(fitrepNoteDue({ inService: true, lastReportAt: null, lastNoteAt: "2026-10-01T00:00:00Z", now })).toBe(false);
    expect(fitrepNoteDue({ inService: false, lastReportAt: null, lastNoteAt: null, now })).toBe(false);
  });
});

describe("the email", () => {
  const base = { name: "Pat Doe", frequency: "weekly" as const, fitrepNote: false, reportWord: "FITREP", appUrl: "https://milvector.org", unsubscribeUrl: "https://milvector.org/api/reminders/unsubscribe?token=t" };

  it("sends nothing when nothing is new, even with the report line due", () => {
    expect(composeReminder({ ...base, opened: [], content: [], fitrepNote: true })).toBeNull();
  });

  it("names the new items, links the plan, and always carries a way out", () => {
    const mail = composeReminder({ ...base, opened: [{ title: "Complete TRS", when: "Dec 2026", lane: "tap" }], content: [], fitrepNote: true });
    expect(mail?.subject).toBe("1 item opened on your plan this week");
    expect(mail?.body).toContain("Complete TRS");
    expect(mail?.body).toContain("https://milvector.org/app/timeline");
    expect(mail?.body).toContain("unsubscribe?token=t");
    expect(mail?.text).toContain("Turn them off: https://milvector.org/api/reminders/unsubscribe?token=t");
    expect(mail?.body).toContain("If a FITREP closed");
    expect(`${mail?.subject}${mail?.body}${mail?.text}`).not.toMatch(/[\u2013\u2014]/);
  });

  it("escapes what members and admins wrote", () => {
    const mail = composeReminder({ ...base, name: "<b>", opened: [], content: [{ key: "a", title: "A & <B>", url: "/x", category: "x", kind: "article" }] });
    expect(mail?.body).toContain("A &amp; &lt;B&gt;");
    expect(mail?.body).not.toContain("<b>,");
  });
});

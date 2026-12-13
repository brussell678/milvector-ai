import { describe, expect, it } from "vitest";
import { day } from "@/lib/appendix-j/rules";
import { AppendixJContextSchema, appendixJSuggestions, EMPTY_APPENDIX_J_CONTEXT } from "@/lib/chat/appendix-j";
import { appendixJContext, appendixJTitle, appendixJTranscript, dateCards, serviceWords, unitDiaryWords, windowWords, type AppendixJResult } from "@/lib/chat/appendix-j-view";
import { transcriptText } from "@/lib/chat/transcript";
import { promptChatSystem } from "@/lib/llm/prompts-chat";
import { promptAppendixJReason } from "@/lib/llm/prompts-appendix-j";
import { RETIREMENT_ONLY } from "@/lib/tools/picks";
import { toolGroups, toolLabels } from "@/lib/tools/registry";

// A member: MSgt, PEBD 1 Feb 2005, asking to retire 1 Feb 2027, on 15 Jan 2026.
const PEBD = day(2005, 2, 1);
const TODAY = day(2026, 1, 15);
const dates = dateCards({ kind: "retire", requested: day(2027, 2, 1), pebd: PEBD, grade: "E-8", today: TODAY });
const result: Extract<AppendixJResult, { type: "dates" }> = { type: "dates", kind: "retire", corps: "enlisted", grade: "E-8", requested: dates[0].date, dates };

describe("Appendix J chat: what a follow-up sends", () => {
  it("carries the dates, flags and reason, and parses on the route", () => {
    const context = appendixJContext({ result, chosen: "2027-03-01", answers: { terminal: "yes", ptadJob: "no", promotion: "unsure" }, board: null, reason: "  Requesting to retire.  " });
    expect(context.dates[0].date).toBe("2027-02-01");
    expect(context.chosen).toBe("2027-03-01");
    expect(context.flagged).toEqual(["2a", "4a", "4b", "4c", "4d", "4e"]);
    expect(context.reason).toBe("Requesting to retire.");
    expect(AppendixJContextSchema.parse(context)).toEqual(context);
    expect(AppendixJContextSchema.parse(EMPTY_APPENDIX_J_CONTEXT)).toEqual(EMPTY_APPENDIX_J_CONTEXT);
  });

  it("never carries a service date, a name or an EDIPI", () => {
    const context = appendixJContext({ result, chosen: dates[0].date, answers: {}, board: null, reason: "" });
    const text = JSON.stringify(context);
    expect(text).not.toContain("2005");
    expect(Object.keys(context).sort()).toEqual(["chosen", "corps", "dates", "flagged", "grade", "kind", "nearBoard", "reason"]);
    expect(Object.keys(context.dates[0]).sort()).toEqual(["closes", "date", "months", "opens", "status", "step", "years"]);
  });

  it("drops a picked date that is not one of the dates", () => {
    expect(appendixJContext({ result, chosen: "2030-01-01", answers: {}, board: null, reason: "" }).chosen).toBeNull();
    expect(appendixJContext({ result: null, chosen: "2027-02-01", answers: {}, board: null, reason: "" }).dates).toEqual([]);
  });

  it("flags an officer's date near a board", () => {
    const officer = { ...result, corps: "officer" as const };
    expect(appendixJContext({ result: officer, chosen: "2027-02-01", answers: { promotion: "yes" }, board: "2027-01-10", reason: "" }).nearBoard).toBe(true);
    expect(appendixJContext({ result: officer, chosen: "2027-02-01", answers: { promotion: "yes" }, board: "2026-06-01", reason: "" }).nearBoard).toBe(false);
    expect(appendixJContext({ result, chosen: "2027-02-01", answers: { promotion: "yes" }, board: "2027-01-10", reason: "" }).nearBoard).toBe(false);
  });

  it("gives the model the dates, the picked date and the form, and the rules that keep it from making up dates", () => {
    const system = promptChatSystem("appendix_j", appendixJContext({ result, chosen: "2027-03-01", answers: { terminal: "yes" }, board: null, reason: "" }));
    expect(system).toContain("Requested date: 2027-02-01");
    expect(system).toContain("Date they picked for the form: 2027-03-01");
    expect(system).toContain("over-22 pay step");
    expect(system).toContain("WHAT THE FORM SAYS");
    expect(system).toMatch(/Never compute a date/);
    expect(system).toMatch(/Never ask for, repeat, or write an EDIPI/);
    expect(system).not.toMatch(/waiver with justification/);
  });
});

describe("Appendix J chat: the reason prompt", () => {
  it("has no place for a name, EDIPI or service date", () => {
    const prompt = promptAppendixJReason({ kind: "fmcr", corps: "enlisted", date: "31 Jan 2027", years: 20, months: 4, words: "Time to spend with family." });
    expect(prompt).toContain("transfer to the Fleet Marine Corps Reserve");
    expect(prompt).toContain("20 years and 4 months");
    expect(prompt).toContain('"Time to spend with family."');
    expect(prompt).toMatch(/Never include a name, rank, EDIPI/);
    expect(prompt).not.toMatch(/[—–]/);
  });
});

describe("Appendix J chat: the words on the cards", () => {
  it("says when each date can be submitted", () => {
    const open = { ...dates[0], status: "open" as const };
    expect(windowWords(open)).toMatch(/^You can submit now, until /);
    expect(windowWords({ ...open, status: "early" })).toMatch(/^Too early: you can submit from /);
    expect(windowWords({ ...open, status: "late" })).toMatch(/Ask your IPAC before you submit/);
    // 1 May 2027 is over 14 months after 15 Jan 2026; 1 Feb 2027 is not.
    const far = dateCards({ kind: "retire", requested: day(2027, 5, 1), pebd: null, grade: null, today: TODAY })[0];
    expect(unitDiaryWords(far, TODAY)).toBe("Before 1 Mar 2026 (14 months out), IPAC may need to send it by letter instead of the unit diary.");
    expect(unitDiaryWords(far, day(2026, 3, 1))).toBeNull();
    expect(unitDiaryWords(dates[0], TODAY)).toBeNull();
  });

  it("writes service in words", () => {
    expect(serviceWords(22, 1)).toBe("22 years, 1 month");
    expect(serviceWords(20, 0)).toBe("20 years");
    expect(serviceWords(null, null)).toBeNull();
  });

  it("writes the chat's Word file with no name, and the flagged parts in full", () => {
    const transcript = appendixJTranscript(
      [
        { role: "user", text: "Show my dates: retirement, February 2027" },
        { role: "assistant", kind: "result", result },
        { role: "assistant", kind: "result", result: { type: "form", kind: "retire", corps: "enlisted", date: "2027-03-01" } },
        { role: "assistant", kind: "text", text: "Your IPAC submits it." },
      ],
      { answers: { priorPay: "yes" }, reason: "I request retirement after 22 years of service." },
    );
    expect(transcript.title).toBe(appendixJTitle({ kind: "retire", date: "2027-03-01" }));
    expect(transcript.title).toBe("Appendix J Request chat, retirement March 2027");
    const text = transcriptText(transcript, "2026-01-15");
    expect(text).toContain("1 Mar 2027 (over-22 pay)");
    expect(text).toContain("5e. If you were ever paid separation");
    expect(text).toContain("I request retirement after 22 years of service.");
    expect(text).not.toContain("2005");
    expect(text).not.toMatch(/[—–]/);
  });

  it("offers three questions, never one already asked", () => {
    const list = appendixJSuggestions({ fromModel: ["What happens after I submit it?"], asked: ["Can I change my date later?"], hasDates: true });
    expect(list).toEqual(["What happens after I submit it?", "Which date is better for my retired pay?", "Who signs it, and where does it go?"]);
  });
});

describe("Appendix J on the AI Tools page", () => {
  const groupOf = (href: string) => toolGroups.find((g) => g.tools.some((t) => t.href === href))?.title;

  it("sits in Make the big decisions, and the calculator in Go after a job", () => {
    expect(groupOf("/app/tools/appendix-j")).toBe("Make the big decisions");
    expect(groupOf("/app/tools/retirement-calculator")).toBe("Go after a job");
    expect(toolLabels.appendix_j).toBe("Appendix J Request");
  });

  it("is only picked for members who are retiring", () => {
    expect(RETIREMENT_ONLY.has("/app/tools/appendix-j")).toBe(true);
  });
});

import { readFileSync } from "node:fs";
import { readText } from "@/lib/read-text";
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFSignature, PDFTextField } from "pdf-lib";
import {
  addMonths,
  calculatorHref,
  candidates,
  dateFromEas,
  day,
  effectiveDate,
  formDate,
  formName,
  gradeForRank,
  isoDay,
  lastActiveDay,
  nearBoard,
  parseIsoDay,
  payStepsFor,
  reachesStep,
  requestKind,
  serviceThrough,
  submissionWindow,
} from "@/lib/appendix-j/rules";
import { FIELDS, fillAppendixJ, reasonFits } from "@/lib/appendix-j/pdf";
import { CHECKLIST, QUESTIONS, checklistFor, questionsFor } from "@/lib/appendix-j/checklist";
import { decisionNotice } from "@/lib/legal/decision-notice";

const iso = (d: Date) => isoDay(d);

describe("Appendix J date rules", () => {
  it("reads a Marine rank as a pay grade", () => {
    expect(gradeForRank("GySgt")).toBe("E-7");
    expect(gradeForRank("1stSgt")).toBe("E-8");
    expect(gradeForRank("MSgt")).toBe("E-8");
    expect(gradeForRank("CWO3")).toBe("W-3");
    expect(gradeForRank("LtCol")).toBe("O-5");
    expect(gradeForRank("e-7")).toBe("E-7");
    expect(gradeForRank("Petty Officer")).toBeNull();
    expect(formName("MSgt", "First Last")).toBe("MSgt First Last");
    expect(formName(null, "First Last")).toBe("First Last");
  });

  it("transfers enlisted Marines under 30 years to the FMCR; everyone else retires", () => {
    expect(requestKind("enlisted", 22)).toBe("fmcr");
    expect(requestKind("enlisted", null)).toBe("fmcr");
    expect(requestKind("enlisted", 30)).toBe("retire");
    expect(requestKind("officer", 20)).toBe("retire");
  });

  it("puts retirement on the first of a month and the FMCR on the last (MCO 1900.16, 7005)", () => {
    expect(iso(effectiveDate("retire", 2027, 2))).toBe("2027-02-01");
    expect(iso(effectiveDate("fmcr", 2027, 2))).toBe("2027-02-28");
    expect(iso(effectiveDate("fmcr", 2028, 2))).toBe("2028-02-29");
    expect(iso(lastActiveDay("retire", day(2027, 2, 1)))).toBe("2027-01-31");
    expect(iso(lastActiveDay("fmcr", day(2027, 2, 28)))).toBe("2027-02-28");
  });

  it("turns the EAS on the profile into the matching effective date", () => {
    expect(iso(dateFromEas("fmcr", day(2027, 1, 26)))).toBe("2027-01-31");
    expect(iso(dateFromEas("retire", day(2027, 1, 31)))).toBe("2027-02-01");
    expect(iso(dateFromEas("retire", day(2027, 2, 1)))).toBe("2027-02-01");
  });

  it("opens the request 18 months out and closes it 6 months out (MARADMIN 175/24)", () => {
    const w = submissionWindow(day(2028, 8, 31), day(2026, 12, 12));
    expect(iso(w.opens)).toBe("2027-02-28");
    expect(iso(w.closes)).toBe("2028-02-29");
    expect(iso(w.unitDiary)).toBe("2027-06-30");
    expect(w.status).toBe("early");
    expect(submissionWindow(day(2027, 8, 31), day(2026, 12, 12)).status).toBe("open");
    expect(submissionWindow(day(2027, 2, 28), day(2026, 12, 12)).status).toBe("late");
    expect(iso(addMonths(day(2027, 3, 31), -1))).toBe("2027-02-28");
  });

  it("counts service through the last active day, and a step needs the full years plus one day (5b)", () => {
    const pebd = day(2005, 2, 1);
    expect(serviceThrough(pebd, day(2027, 1, 31))).toEqual({ years: 22, months: 0 });
    // Through 28 Feb 2027 (an FMCR date) the whole of February counts.
    expect(serviceThrough(pebd, day(2027, 2, 28))).toEqual({ years: 22, months: 1 });
    expect(serviceThrough(pebd, day(2027, 3, 31))).toEqual({ years: 22, months: 2 });
    // 22 years end on 31 Jan 2027; the step needs 1 Feb 2027 served as well.
    expect(reachesStep(pebd, day(2027, 1, 31), 22)).toBe(false);
    expect(reachesStep(pebd, day(2027, 2, 1), 22)).toBe(true);
  });

  it("offers the first date past each pay step, each with its window and calculator link", () => {
    expect(payStepsFor("E-8")).toContain(22);
    const list = candidates({ kind: "retire", requested: day(2027, 2, 1), pebd: day(2005, 2, 1), grade: "E-8", today: day(2026, 1, 15) });
    expect(iso(list[0].effective)).toBe("2027-02-01");
    expect(list[0].service).toEqual({ years: 22, months: 0 });
    expect(list[0].step).toBeNull();
    // Retiring 1 Mar 2027: the last day, 28 Feb, is past 1 Feb, so over-22 pay counts.
    const step = list.find((c) => c.step === 22);
    expect(step && iso(step.effective)).toBe("2027-03-01");
    expect(step?.calculatorHref).toBe("/app/tools/retirement-calculator?grade=E-8&date=2027-03&years=22&months=1");
    expect(calculatorHref(null, day(2027, 3, 1), null)).toBeNull();
    // With no service date, only the requested date.
    const fmcr = candidates({ kind: "fmcr", requested: day(2027, 1, 31), pebd: null, grade: "E-8", today: day(2026, 1, 15) });
    expect(fmcr).toHaveLength(1);
    // Transfer on 31 Jan 2027: retired pay starts 1 Feb, so the calculator opens on February.
    expect(fmcr[0].calculatorHref).toBe("/app/tools/retirement-calculator?grade=E-8&date=2027-02");
  });

  it("flags an officer's date within 90 days of a board (2b)", () => {
    expect(nearBoard(day(2027, 6, 1), day(2027, 4, 15))).toBe(true);
    expect(nearBoard(day(2027, 6, 1), day(2027, 1, 15))).toBe(false);
    expect(nearBoard(day(2027, 6, 1), null)).toBe(false);
  });

  it("parses and writes dates the way the manual does", () => {
    expect(parseIsoDay("2005-02-30")).toBeNull();
    expect(formDate(day(2027, 2, 1))).toBe("1 Feb 2027");
  });
});

describe("the filled form", () => {
  const template = readFileSync("public/forms/appendix-j.pdf");

  it("is the official form, unencrypted, with every field the tool expects", async () => {
    const doc = await PDFDocument.load(template);
    expect(doc.getPageCount()).toBe(4);
    const names = doc.getForm().getFields().map((f) => f.getName());
    for (const name of Object.values(FIELDS)) expect(names).toContain(name);
    expect(doc.getForm().getField(FIELDS.marineSignature)).toBeInstanceOf(PDFSignature);
  });

  it("fills the name, date and reason, and leaves the EDIPI, dates and signatures for the member", async () => {
    const bytes = await fillAppendixJ(template, { name: "MSgt First Last", date: "1 Feb 2027", reason: "I respectfully request transfer to the Fleet Marine Corps Reserve upon completion of 22 years of active service." });
    const form = (await PDFDocument.load(bytes)).getForm();
    const text = (name: string) => (form.getField(name) as PDFTextField).getText() ?? "";
    expect(text(FIELDS.name)).toBe("MSgt First Last");
    expect(text(FIELDS.date)).toBe("1 Feb 2027");
    expect(text(FIELDS.reason)).toMatch(/^I respectfully request/);
    for (const left of [FIELDS.edipi, FIELDS.marineDate, FIELDS.coDate]) expect(text(left)).toBe("");
    // Still a form: the fields are there to edit, and the signature fields to sign.
    expect(form.getField(FIELDS.coSignature)).toBeInstanceOf(PDFSignature);
    expect(form.getFields().length).toBeGreaterThanOrEqual(8);
  });

  it("refuses a reason that would be cut off in the box", async () => {
    const long = "I request transfer to the Fleet Marine Corps Reserve. ".repeat(12);
    expect(await reasonFits(long)).toBe(false);
    expect(await reasonFits("Requesting to retire.")).toBe(true);
    await expect(fillAppendixJ(template, { name: "", date: "", reason: long })).rejects.toThrow(/too long/);
  });
});

describe("the review sheet (docs/content-review/appendix-j.md)", () => {
  const sheet = readText("docs/content-review/appendix-j.md");

  it("has every part of the checklist, word for word", () => {
    for (const i of CHECKLIST) {
      const line = `- **${i.ref}** ${i.heading}${i.corps ? ` (${i.corps} only)` : ""}${i.flag ? ` [flag: ${i.flag}]` : ""}: ${i.plain}`;
      expect(sheet, i.ref).toContain(line);
    }
    expect(sheet.match(/^- \*\*[0-9A-Za-z]+\*\* [A-Z][^:]*(?: \((?:enlisted|officer) only\))?(?: \[flag: \w+\])?: /gm)?.length).toBe(CHECKLIST.length);
  });

  it("has every quick question, word for word", () => {
    for (const q of QUESTIONS) expect(sheet, q.flag).toContain(`- **${q.flag}**${q.after ? ` (only after ${q.after} = yes)` : ""}: ${q.ask}`);
  });

  it("has the notice line", () => {
    expect(decisionNotice("appendix_j")).toContain(sheet.match(/^> (.+)$/m)![1]);
  });

  it("has no em or en dashes, in the sheet or anything a member reads", () => {
    expect(sheet).not.toMatch(/[—–]/);
    for (const i of CHECKLIST) expect(i.plain).not.toMatch(/[—–]/);
    for (const q of QUESTIONS) expect(q.ask).not.toMatch(/[—–]/);
  });
});

describe("the questions and flags", () => {
  it("asks the PTAD job question only after a yes on terminal leave", () => {
    expect(questionsFor("enlisted", {}).map((q) => q.flag)).toEqual(["terminal", "promotion", "education", "priorPay"]);
    expect(questionsFor("enlisted", { terminal: "yes" }).map((q) => q.flag)).toEqual(["terminal", "ptadJob", "promotion", "education", "priorPay"]);
  });

  it("flags a part on yes or not sure, and shows each corps its own promotion part", () => {
    const enlisted = checklistFor("enlisted", { promotion: "unsure", priorPay: "no" });
    expect(enlisted.filter((i) => i.flagged).map((i) => i.ref)).toEqual(["2a"]);
    expect(enlisted.some((i) => i.ref === "2b")).toBe(false);
    expect(checklistFor("officer", {}).some((i) => i.ref === "2a")).toBe(false);
  });
});

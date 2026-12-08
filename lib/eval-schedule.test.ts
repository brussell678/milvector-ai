import { describe, expect, it } from "vitest";
import { annualSchedule, branchOf, reportWordFor, type AnnualSchedule } from "@/lib/eval-schedule";

// Expected values are transcribed straight from the source PDFs in
// docs/sources/, not from the data files, so a typo in either shows up here.

const ymd = (s: AnnualSchedule) => (s.kind === "schedule" ? s.reports.map((r) => r.end.toISOString().slice(0, 10)) : s.reason);

/** Every period end in calendar year `year`. */
function inYear(branch: string, rank: string, year: number, component?: string) {
  return annualSchedule({
    branch,
    rank,
    component,
    from: new Date(Date.UTC(year - 1, 11, 31)),
    to: new Date(Date.UTC(year, 11, 31)),
  });
}

const mm = (s: AnnualSchedule) => (s.kind === "schedule" ? s.reports.map((r) => r.end.getUTCMonth() + 1) : s.reason);

describe("Marine Corps, PES Appendix A (20241204)", () => {
  // RANK: [ACTIVE, RESERVE, ACTIVE RESERVE]; null = N/A
  const TABLE: [string, number[] | null, number[] | null, number[] | null][] = [
    ["Sgt", [12], [3], [10]],
    ["SSgt", [9], [3], [10]],
    ["GySgt", [6], [3], [10]],
    ["MSgt", [6], [3], [10]],
    ["1stSgt", [6], [3], [10]],
    ["SgtMaj", [6], [5], [6]],
    ["MGySgt", [6], [5], [6]],
    ["CWO3", [4], [10], [10]],
    ["2ndLt", [1, 7], [4], null],
    ["1stLt", [4, 10], [10], [10]],
    ["Capt", [3], [9], [6]],
    ["Maj", [2], [4], [4]],
    ["LtCol", [2], [4], [4]],
    ["Col", [4], [4], [4]],
    ["BGen", [4], [4], null],
  ];

  for (const [rank, active, reserve, activeReserve] of TABLE) {
    it(`${rank} matches every column`, () => {
      expect(mm(inYear("USMC", rank, 2027, "ACTIVE"))).toEqual(active);
      expect(mm(inYear("USMC", rank, 2027, "RESERVE"))).toEqual(reserve);
      expect(mm(inYear("USMC", rank, 2027, "ACTIVE_RESERVE"))).toEqual(activeReserve ?? "not-applicable");
    });
  }

  it("ends on the last day of the month, including February in a leap year", () => {
    expect(ymd(inYear("USMC", "Maj", 2028, "ACTIVE"))).toEqual(["2028-02-29"]);
    expect(ymd(inYear("USMC", "SSgt", 2027, "ACTIVE"))).toEqual(["2027-09-30"]);
  });

  it("says where the date comes from", () => {
    const s = inYear("USMC", "SSgt", 2027, "ACTIVE");
    expect(s.kind === "schedule" && s.reports[0]).toMatchObject({
      rule: "Annual date for SSgt, Active Component: last day of September.",
      source: "PES Appendix A, Dec 2024",
    });
  });

  it("never guesses", () => {
    expect(inYear("USMC", "SSgt", 2027, null as unknown as string).kind).toBe("none");
    expect(mm(inYear("USMC", "SSgt", 2027, "NATIONAL_GUARD"))).toBe("component");
    expect(mm(inYear("USMC", "Cpl", 2027, "ACTIVE"))).toBe("no-report-grade");
    expect(mm(inYear("USMC", "Admiral", 2027, "ACTIVE"))).toBe("rank");
    expect(mm(inYear("USMC", "", 2027, "ACTIVE"))).toBe("rank");
  });

  it("reads rank the way members type it", () => {
    expect(mm(inYear("USMC", "ssgt.", 2027, "ACTIVE"))).toEqual([9]);
    expect(mm(inYear("USMC", "E-6", 2027, "ACTIVE"))).toEqual([9]);
    expect(mm(inYear("Marine Corps", "Capt", 2027, "ACTIVE"))).toEqual([3]);
  });
});

describe("Navy, BUPERSINST 1610.10H Tables 1 and 1A", () => {
  // Table 1 (through 31 Dec 2026) and Table 1A (from 1 Jan 2027), page 12 and 12a of Enclosure (1).
  const TABLE: [string, number, number][] = [
    ["E-1", 7, 7],
    ["E-2", 7, 7],
    ["E-3", 7, 7],
    ["E-4", 6, 6],
    ["E-5", 3, 3],
    ["E-6", 11, 11],
    ["E-7", 9, 9],
    ["E-8", 9, 9],
    ["W-1", 9, 9],
    ["W-2", 9, 9],
    ["W-3", 3, 3],
    ["W-4", 3, 3],
    ["O-1", 5, 5],
    ["O-2", 2, 2],
    ["O-3", 1, 1],
    ["O-4", 10, 10],
    ["O-5", 4, 6],
    ["O-6", 7, 3],
  ];

  for (const [grade, table1, table1A] of TABLE) {
    it(`${grade}: Table 1 then Table 1A`, () => {
      // 2026 is checked from before the CH-3 cancellation date onward.
      expect(mm(inYear("Navy", grade, 2026))).toEqual([table1]);
      expect(mm(inYear("Navy", grade, 2027))).toEqual([table1A]);
    });
  }

  it("ends officers on the last day of the month and enlisted on the 15th", () => {
    expect(ymd(inYear("Navy", "O-2", 2028))).toEqual(["2028-02-29"]);
    expect(ymd(inYear("Navy", "E-6", 2027))).toEqual(["2027-11-15"]);
    expect(ymd(inYear("Navy", "E-8", 2027))).toEqual(["2027-09-15"]);
  });

  it("moves O-5 and O-6 in 2027, with the long transition periods", () => {
    const o6 = annualSchedule({ branch: "Navy", rank: "CAPT", from: new Date("2026-01-01T00:00:00Z"), to: new Date("2028-12-31T00:00:00Z") });
    expect(ymd(o6)).toEqual(["2026-07-31", "2027-03-31", "2028-03-31"]);
    const o5 = annualSchedule({ branch: "Navy", rank: "CDR", from: new Date("2026-01-01T00:00:00Z"), to: new Date("2028-12-31T00:00:00Z") });
    expect(ymd(o5)).toEqual(["2026-04-30", "2027-06-30", "2028-06-30"]);
  });

  it("drops the annual report for E-9 and CWO5 from 1 Oct 2026 (CH-3)", () => {
    expect(ymd(inYear("Navy", "E-9", 2026))).toEqual(["2026-04-15"]);
    expect(mm(inYear("Navy", "MCPO", 2027))).toBe("cancelled");
    expect(mm(inYear("Navy", "CWO5", 2027))).toBe("cancelled");
    const e9 = inYear("Navy", "E-9", 2027);
    expect(e9.kind === "none" && e9.message).toMatch(/cancelled the annual report for E-9 on 1 Oct 2026/);
  });

  it("notes what Profile can't tell: LDO captains and Command Senior Chiefs", () => {
    const o6 = inYear("Navy", "O-6", 2027);
    expect(o6.kind === "schedule" && o6.reports[0].note).toMatch(/LDO captains/);
    const e8 = inYear("Navy", "SCPO", 2027);
    expect(e8.kind === "schedule" && e8.reports[0].note).toMatch(/November 15/);
    const e7 = inYear("Navy", "CPO", 2027);
    expect(e7.kind === "schedule" && e7.reports[0].note).toBeNull();
  });

  it("reads Navy ranks and rates", () => {
    expect(mm(inYear("Navy", "LCDR", 2027))).toEqual([10]);
    expect(mm(inYear("Navy", "LTJG", 2027))).toEqual([2]);
    expect(mm(inYear("Navy", "ENS", 2027))).toEqual([5]);
    expect(mm(inYear("Navy", "BM1", 2027))).toEqual([11]);
    expect(mm(inYear("Navy", "HM2", 2027))).toEqual([3]);
    expect(mm(inYear("Navy", "IT3", 2027))).toEqual([6]);
    expect(mm(inYear("Navy", "ITC", 2027))).toEqual([9]);
    expect(mm(inYear("Navy", "ITCS", 2027))).toEqual([9]);
    expect(mm(inYear("Navy", "ITCM", 2027))).toBe("cancelled");
    expect(mm(inYear("Navy", "Seaman", 2027))).toBe("rank");
  });

  it("uses the same calendar for every component", () => {
    expect(mm(inYear("Navy", "E-6", 2027, "RESERVE"))).toEqual([11]);
    expect(mm(inYear("Navy", "E-6", 2027, null as unknown as string))).toEqual([11]);
  });
});

describe("other services and words", () => {
  it("has no calendar for other services yet", () => {
    expect(mm(inYear("Army", "SSG", 2027, "ACTIVE"))).toBe("branch");
    expect(branchOf("USN")).toBe("Navy");
  });

  it("names the report the way each service does", () => {
    expect(reportWordFor("USMC", "SSgt")).toBe("FITREP");
    expect(reportWordFor("Navy", "LT")).toBe("FITREP");
    expect(reportWordFor("Navy", "CPO")).toBe("CHIEFEVAL");
    expect(reportWordFor("Navy", "PO2")).toBe("EVAL");
    expect(reportWordFor("Army", "SSG")).toBe("evaluation");
  });
});

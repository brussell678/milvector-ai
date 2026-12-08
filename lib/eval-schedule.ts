// When a member's next annual (periodic) report is expected to close, from
// the official calendars (docs/SHELL_REDESIGN_PRD.md 4.6):
// - Marine Corps: PES Appendix A (data/eval-annual-dates.json), by grade and
//   component; the period ends on the last day of the month.
// - Navy: BUPERSINST 1610.10H Tables 1 and 1A (data/eval-annual-dates-navy.json),
//   one calendar for every component; officers end on the last day of the
//   month, chiefs and enlisted on the 15th.
// Only the annual report can be placed on a calendar. Occasion reports cannot
// be predicted, and an unknown rank or component gets no date: never guess.

import usmc from "@/data/eval-annual-dates.json";
import navy from "@/data/eval-annual-dates-navy.json";

export type ReportWord = "FITREP" | "EVAL" | "CHIEFEVAL";

export type ExpectedReport = {
  /** The day the reporting period ends (UTC midnight). */
  end: Date;
  /** "Annual date for SSgt, Active Component: last day of September." */
  rule: string;
  /** Short citation shown in the detail panel. */
  source: string;
  /** A caveat Profile cannot resolve, such as Command Senior Chiefs. */
  note: string | null;
};

export type AnnualSchedule =
  | { kind: "schedule"; grade: string; word: ReportWord; reports: ExpectedReport[] }
  | { kind: "none"; reason: "branch" | "rank" | "component" | "no-report-grade" | "not-applicable" | "cancelled"; word: ReportWord; message: string };

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type Branch = "USMC" | "Navy" | "other";

export function branchOf(value: string | null | undefined): Branch {
  const v = (value ?? "").trim().toUpperCase();
  if (v === "USMC" || v === "MARINE CORPS" || v === "MARINES" || v === "MARINE") return "USMC";
  if (v === "NAVY" || v === "USN") return "Navy";
  return "other";
}

/** Upper case, with spaces, periods and dashes between letters removed: "Ssgt." to "SSGT". */
export function normalizeRank(rank: string | null | undefined): string {
  return (rank ?? "").toUpperCase().replace(/[.\s]/g, "").trim();
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function utc(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day));
}

// ── Marine Corps ────────────────────────────────────────────────────────

type UsmcColumn = "active" | "reserve" | "activeReserve";
const USMC_COLUMN: Record<string, UsmcColumn> = { ACTIVE: "active", RESERVE: "reserve", ACTIVE_RESERVE: "activeReserve" };
const USMC_COLUMN_LABEL: Record<UsmcColumn, string> = {
  active: "Active Component",
  reserve: "Reserve Component",
  activeReserve: "Active Reserve",
};
/** Marine grades with no fitness report in Appendix A. */
const USMC_NO_REPORT = new Set(["PVT", "PFC", "LCPL", "CPL", "E1", "E-1", "E2", "E-2", "E3", "E-3", "E4", "E-4"]);
const USMC_SOURCE = "PES Appendix A, Dec 2024";

type UsmcGrade = (typeof usmc.grades)[number];

function usmcGrade(rank: string): UsmcGrade | undefined {
  return usmc.grades.find((grade) => grade.aliases.includes(rank) || normalizeRank(grade.grade) === rank);
}

function usmcSchedule(rank: string, component: string | null | undefined, from: Date, to: Date): AnnualSchedule {
  if (USMC_NO_REPORT.has(rank)) {
    return {
      kind: "none",
      reason: "no-report-grade",
      word: "FITREP",
      message: "Marines below Sergeant don't get fitness reports, so there's no annual date to show. Add any records you have.",
    };
  }
  const grade = usmcGrade(rank);
  if (!grade) return { kind: "none", reason: "rank", word: "FITREP", message: "Set your rank in Profile and your annual FITREP date shows here." };
  const column = component ? USMC_COLUMN[component] : undefined;
  if (!column) {
    return {
      kind: "none",
      reason: "component",
      word: "FITREP",
      message: "Set your component (Active, Reserve or Active Reserve) in Profile and your annual FITREP date shows here. Each has its own date.",
    };
  }
  const months = grade[column] as number[] | null;
  if (!months) {
    return {
      kind: "none",
      reason: "not-applicable",
      word: "FITREP",
      message: `Appendix A lists no annual FITREP for ${grade.grade} in the ${USMC_COLUMN_LABEL[column]}.`,
    };
  }
  const monthWords = months.map((m) => MONTH_NAMES[m - 1]).join(" and ");
  const rule = `Annual date for ${grade.grade}, ${USMC_COLUMN_LABEL[column]}: last day of ${monthWords}.${months.length > 1 ? " Reports are semiannual." : ""}`;
  const reports: ExpectedReport[] = [];
  for (let year = from.getUTCFullYear(); year <= to.getUTCFullYear(); year++) {
    for (const month of months) {
      const end = utc(year, month, lastDayOfMonth(year, month));
      if (end > from && end <= to) reports.push({ end, rule, source: USMC_SOURCE, note: null });
    }
  }
  reports.sort((a, b) => a.end.getTime() - b.end.getTime());
  return { kind: "schedule", grade: grade.grade, word: "FITREP", reports };
}

// ── Navy ────────────────────────────────────────────────────────────────

type NavyGrade = (typeof navy.grades)[number] & { annualCancelledFrom?: string; note?: string };
const NAVY_TABLE1A_FROM = utc(2027, 1, 1);

/** Rating plus class, such as BM1 (E-6), HM2 (E-5), IT3 (E-4), ITC (E-7), ITCS (E-8), ITCM (E-9). */
function navyRatingGrade(rank: string): string | null {
  let m = rank.match(/^[A-Z]{2,4}([123])$/);
  if (m) return { "1": "E-6", "2": "E-5", "3": "E-4" }[m[1] as "1" | "2" | "3"];
  m = rank.match(/^[A-Z]{2,3}C(S|M)?$/);
  if (m) return m[1] === "S" ? "E-8" : m[1] === "M" ? "E-9" : "E-7";
  return null;
}

function navyGrade(rank: string): NavyGrade | undefined {
  const grades = navy.grades as NavyGrade[];
  const byAlias = grades.find((grade) => grade.aliases.includes(rank));
  if (byAlias) return byAlias;
  const fromRating = navyRatingGrade(rank);
  return fromRating ? grades.find((grade) => grade.grade === fromRating) : undefined;
}

function navyWord(kind: string): ReportWord {
  return kind === "officer" ? "FITREP" : kind === "chief" ? "CHIEFEVAL" : "EVAL";
}

const NAVY_NOTES: Record<string, string> = {
  cmdcs: "Command Senior Chiefs (CMDCS) end on November 15 instead. Source: BUPERSINST 1610.10H, Tables 1 and 1A.",
  ldo: "LDO captains no longer get an annual FITREP (BUPERSINST 1610.10H CH-3, 1 Oct 2026); they get one when they or their reporting senior detach.",
};

function navySchedule(rank: string, from: Date, to: Date): AnnualSchedule {
  const grade = navyGrade(rank);
  if (!grade) return { kind: "none", reason: "rank", word: "EVAL", message: "Set your rank or rate in Profile and your annual report date shows here." };
  const word = navyWord(grade.kind);
  const day = (year: number, month: number) => (grade.kind === "officer" ? lastDayOfMonth(year, month) : 15);
  const cancelledFrom = grade.annualCancelledFrom ? new Date(`${grade.annualCancelledFrom}T00:00:00Z`) : null;

  const reports: ExpectedReport[] = [];
  for (let year = from.getUTCFullYear(); year <= to.getUTCFullYear(); year++) {
    const table = utc(year, 1, 1) >= NAVY_TABLE1A_FROM ? "table1A" : "table1";
    for (const month of grade[table]) {
      const end = utc(year, month, day(year, month));
      if (end <= from || end > to) continue;
      if (cancelledFrom && end >= cancelledFrom) continue;
      const dayWords = grade.kind === "officer" ? `last day of ${MONTH_NAMES[month - 1]}` : `${MONTH_NAMES[month - 1]} 15`;
      reports.push({
        end,
        rule: `Annual date for ${grade.grade}: ${dayWords}.`,
        source: `BUPERSINST 1610.10H, ${table === "table1A" ? "Table 1A (from 2027)" : "Table 1"}`,
        note: grade.note ? NAVY_NOTES[grade.note] ?? null : null,
      });
    }
  }
  if (!reports.length && cancelledFrom) {
    return {
      kind: "none",
      reason: "cancelled",
      word,
      message: `The Navy cancelled the annual report for ${grade.grade === "W-5" ? "CWO5" : grade.grade} on 1 Oct 2026 (BUPERSINST 1610.10H CH-3). You'll still get one when you or your reporting senior detach, so add it when it closes.`,
    };
  }
  reports.sort((a, b) => a.end.getTime() - b.end.getTime());
  return { kind: "schedule", grade: grade.grade, word, reports };
}

// ── Entry point ─────────────────────────────────────────────────────────

/** Expected annual reports that close after `from` and on or before `to`. */
export function annualSchedule(input: {
  branch: string | null | undefined;
  rank: string | null | undefined;
  component?: string | null;
  from: Date;
  to: Date;
}): AnnualSchedule {
  const branch = branchOf(input.branch);
  const rank = normalizeRank(input.rank);
  if (branch === "USMC") {
    if (!rank) return { kind: "none", reason: "rank", word: "FITREP", message: "Set your rank in Profile and your annual FITREP date shows here." };
    return usmcSchedule(rank, input.component, input.from, input.to);
  }
  if (branch === "Navy") {
    if (!rank) return { kind: "none", reason: "rank", word: "EVAL", message: "Set your rank or rate in Profile and your annual report date shows here." };
    return navySchedule(rank, input.from, input.to);
  }
  return {
    kind: "none",
    reason: "branch",
    word: "EVAL",
    message: "MilVector doesn't have your service's annual evaluation calendar yet, so add each report when it closes.",
  };
}

/** The report word a member sees: FITREP for Marines, by grade for the Navy. */
export function reportWordFor(branch: string | null | undefined, rank: string | null | undefined): string {
  const b = branchOf(branch);
  if (b === "USMC") return "FITREP";
  if (b === "Navy") {
    const grade = navyGrade(normalizeRank(rank));
    return grade ? navyWord(grade.kind) : "EVAL";
  }
  return "evaluation";
}

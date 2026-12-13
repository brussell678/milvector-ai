// The Appendix J Request tool (docs/AI_TOOLS_PRD.md, Phase 8): the date rules,
// worked out in code, never by the model. Sources, as signed off in
// docs/content-review/appendix-j.md:
// - MCO 1900.16 W/CH-3, paragraph 7005: retirement is effective on the first
//   day of a month; transfer to the FMCR on the last day of a month.
// - MARADMIN 175/24: request no more than 18 and no less than 6 months before
//   the requested date. The manual's unit diary still takes only 14 months.
// - Appendix J, 5b: a longevity step needs the full years plus one day.
// - Appendix J, 2b: an officer's approved date within 90 days of a promotion
//   board's convening date removes them from the zone.
// The member's Pay Entry Base Date is used here, in the browser, and never
// saved or sent anywhere.

import { basicPay } from "@/lib/retirement/pay";

export type Corps = "enlisted" | "officer";
export type RequestKind = "retire" | "fmcr";

const DAY = 86_400_000;

/** A calendar day at midnight UTC. */
export function day(year: number, month: number, date: number): Date {
  return new Date(Date.UTC(year, month - 1, date));
}

export function parseIsoDay(value: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value ?? "").trim());
  if (!m) return null;
  const d = day(Number(m[1]), Number(m[2]), Number(m[3]));
  return d.getUTCDate() === Number(m[3]) && d.getUTCMonth() === Number(m[2]) - 1 ? d : null;
}

export function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function lastOfMonth(year: number, month: number): Date {
  return new Date(Date.UTC(year, month, 0));
}

/** Months added to a day, kept inside the month it lands in (31 Mar - 1 month = 28 Feb). */
export function addMonths(d: Date, months: number): Date {
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const last = lastOfMonth(target.getUTCFullYear(), target.getUTCMonth() + 1).getUTCDate();
  return day(target.getUTCFullYear(), target.getUTCMonth() + 1, Math.min(d.getUTCDate(), last));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_WORDS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The way the manual writes a date: "1 Feb 2027". */
export function formDate(d: Date): string {
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function monthWords(d: Date): string {
  return `${MONTH_WORDS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// ── Rank ────────────────────────────────────────────────────────────────

const GRADE_BY_RANK: Record<string, string> = {
  PVT: "E-1", PFC: "E-2", LCPL: "E-3", CPL: "E-4", SGT: "E-5", SSGT: "E-6", GYSGT: "E-7", MSGT: "E-8", "1STSGT": "E-8", MGYSGT: "E-9", SGTMAJ: "E-9",
  WO: "W-1", WO1: "W-1", CWO2: "W-2", CWO3: "W-3", CWO4: "W-4", CWO5: "W-5",
  "2NDLT": "O-1", "1STLT": "O-2", CAPT: "O-3", MAJ: "O-4", LTCOL: "O-5", COL: "O-6", BGEN: "O-7", MAJGEN: "O-8", LTGEN: "O-9", GEN: "O-10",
};

/** The pay grade for a Marine rank ("GySgt", "E-7", "e7"), or null. */
export function gradeForRank(rank: string | null | undefined): string | null {
  const r = (rank ?? "").toUpperCase().replace(/[.\s]/g, "");
  if (GRADE_BY_RANK[r]) return GRADE_BY_RANK[r];
  const m = /^([EWO])-?(\d{1,2})$/.exec(r);
  if (!m) return null;
  const grade = `${m[1]}-${Number(m[2])}`;
  return basicPay(grade, 20) !== null ? grade : null;
}

export function corpsForGrade(grade: string | null): Corps | null {
  if (!grade) return null;
  return grade.startsWith("E") ? "enlisted" : "officer";
}

/** "MSgt First Last": what the form's name field expects. */
export function formName(rank: string | null | undefined, fullName: string | null | undefined): string {
  return [rank?.trim(), fullName?.trim()].filter(Boolean).join(" ").slice(0, 80);
}

// ── Dates ───────────────────────────────────────────────────────────────

/**
 * Enlisted Marines with under 30 years transfer to the FMCR; everyone else
 * retires. Without a service date, enlisted Marines are assumed to transfer.
 */
export function requestKind(corps: Corps, yearsAtDate: number | null): RequestKind {
  if (corps === "officer") return "retire";
  return yearsAtDate !== null && yearsAtDate >= 30 ? "retire" : "fmcr";
}

/** The effective date for a month: the first day (retirement) or the last (FMCR). */
export function effectiveDate(kind: RequestKind, year: number, month: number): Date {
  return kind === "retire" ? day(year, month, 1) : lastOfMonth(year, month);
}

/** The last day on active duty: the day before a retirement, or the FMCR date itself. */
export function lastActiveDay(kind: RequestKind, effective: Date): Date {
  return kind === "retire" ? new Date(effective.getTime() - DAY) : effective;
}

/** The date the member's EAS points to: the month it falls in, by the kind's rule. */
export function dateFromEas(kind: RequestKind, eas: Date): Date {
  if (kind === "fmcr") return lastOfMonth(eas.getUTCFullYear(), eas.getUTCMonth() + 1);
  if (eas.getUTCDate() === 1) return eas;
  return day(eas.getUTCFullYear(), eas.getUTCMonth() + 2, 1);
}

export type Service = { years: number; months: number };

/** Completed years and months from the PEBD through the last active day. */
export function serviceThrough(pebd: Date, last: Date): Service {
  const end = new Date(last.getTime() + DAY);
  let months = (end.getUTCFullYear() - pebd.getUTCFullYear()) * 12 + (end.getUTCMonth() - pebd.getUTCMonth());
  if (end.getUTCDate() < pebd.getUTCDate()) months -= 1;
  months = Math.max(0, months);
  return { years: Math.floor(months / 12), months: months % 12 };
}

/** Whether service through the last day reaches a longevity step: the full years plus one day. */
export function reachesStep(pebd: Date, last: Date, years: number): boolean {
  const anniversary = new Date(Date.UTC(pebd.getUTCFullYear() + years, pebd.getUTCMonth(), pebd.getUTCDate()));
  return last.getTime() >= anniversary.getTime();
}

export type Window = { opens: Date; closes: Date; unitDiary: Date; status: "early" | "open" | "late" };

/**
 * When the request can go in (MARADMIN 175/24): from 18 months before the
 * date to 6 months before it. unitDiary is 14 months before: earlier than
 * that, the manual's unit diary will not take it, so IPAC routes it.
 */
export function submissionWindow(effective: Date, today: Date): Window {
  const opens = addMonths(effective, -18);
  const closes = addMonths(effective, -6);
  const unitDiary = addMonths(effective, -14);
  const t = today.getTime();
  const status = t < opens.getTime() ? "early" : t > closes.getTime() ? "late" : "open";
  return { opens, closes, unitDiary, status };
}

export type Candidate = {
  effective: Date;
  kind: RequestKind;
  service: Service | null;
  /** The pay step this date reaches that the requested date does not. */
  step: number | null;
  window: Window;
  calculatorHref: string | null;
};

/** The first day of retired pay: the day after the last day on active duty. */
export function payStarts(kind: RequestKind, effective: Date): Date {
  return new Date(lastActiveDay(kind, effective).getTime() + DAY);
}

/** The calculator, opened on the month retired pay starts, with grade and service. */
export function calculatorHref(grade: string | null, payStart: Date, service: Service | null): string | null {
  if (!grade) return null;
  const params = new URLSearchParams({ grade, date: isoDay(payStart).slice(0, 7) });
  if (service) {
    params.set("years", String(service.years));
    params.set("months", String(service.months));
  }
  return `/app/tools/retirement-calculator?${params.toString()}`;
}

function candidate(kind: RequestKind, effective: Date, pebd: Date | null, grade: string | null, today: Date, step: number | null): Candidate {
  const service = pebd ? serviceThrough(pebd, lastActiveDay(kind, effective)) : null;
  return { effective, kind, service, step, window: submissionWindow(effective, today), calculatorHref: calculatorHref(grade, payStarts(kind, effective), service) };
}

/** Longevity steps at or above 20 years where this grade's basic pay goes up. */
export function payStepsFor(grade: string): number[] {
  const steps: number[] = [];
  for (let y = 22; y <= 40; y += 2) {
    const before = basicPay(grade, y - 1);
    const at = basicPay(grade, y);
    if (before !== null && at !== null && at > before) steps.push(y);
  }
  return steps;
}

/**
 * The requested date, then the first date after it that reaches each later
 * pay step, within two years. Each carries its window and a calculator link.
 */
export function candidates(args: { kind: RequestKind; requested: Date; pebd: Date | null; grade: string | null; today: Date }): Candidate[] {
  const { kind, requested, pebd, grade, today } = args;
  const out = [candidate(kind, requested, pebd, grade, today, null)];
  if (!pebd || !grade) return out;
  const reqLast = lastActiveDay(kind, requested);
  const limit = addMonths(requested, 24);
  for (const step of payStepsFor(grade)) {
    if (reachesStep(pebd, reqLast, step)) continue;
    // The first effective date whose last active day reaches the step.
    let month = new Date(Date.UTC(requested.getUTCFullYear(), requested.getUTCMonth(), 1));
    for (let i = 0; i < 30; i++) {
      month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
      const eff = effectiveDate(kind, month.getUTCFullYear(), month.getUTCMonth() + 1);
      if (eff.getTime() > limit.getTime()) break;
      if (reachesStep(pebd, lastActiveDay(kind, eff), step)) {
        out.push(candidate(kind, eff, pebd, grade, today, step));
        break;
      }
    }
    if (out.length >= 3) break;
  }
  return out;
}

/** An officer's date within 90 days of a promotion board's convening date (Appendix J, 2b). */
export function nearBoard(effective: Date, board: Date | null): boolean {
  if (!board) return false;
  return Math.abs(effective.getTime() - board.getTime()) <= 90 * DAY;
}

/** The reason line the form already carries. */
export const FORM_REASON = "Requesting to retire.";

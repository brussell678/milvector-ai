// The career line on Home (docs/SHELL_REDESIGN_PRD.md, Phase 3): six stages
// from "While you serve" to EAS, dated from the member's EAS date, with
// "You are here". With no EAS date, the stage the member gave at sign-up
// (profiles.career_stage) places them, and the stages show without dates.

import type { CareerStage } from "@/lib/career-stage";

export type StageKey = "serving" | "m24" | "m12" | "m6" | "final" | "eas";

export const CAREER_LINE: { key: StageKey; label: string; monthsBefore: number | null }[] = [
  { key: "serving", label: "While you serve", monthsBefore: null },
  { key: "m24", label: "24 months out", monthsBefore: 24 },
  { key: "m12", label: "12 months out", monthsBefore: 12 },
  { key: "m6", label: "6 months out", monthsBefore: 6 },
  { key: "final", label: "Final approach", monthsBefore: 1 },
  { key: "eas", label: "EAS", monthsBefore: 0 },
];

/** Which stage a member is in, from signed days until EAS (negative once past). */
export function stageIndexFromDays(days: number): number {
  if (days > 730) return 0;
  if (days > 365) return 1;
  if (days > 180) return 2;
  if (days > 30) return 3;
  if (days > 0) return 4;
  return 5;
}

const STAGE_FROM_ANSWER: Record<CareerStage, number> = {
  serving: 0,
  within_2_years: 1,
  within_1_year: 2,
  out: 5,
};

/** Parses an ISO date (YYYY-MM-DD) as a calendar date in UTC. */
export function parseDay(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDayUtc(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function addMonthsUtc(date: Date, months: number): Date {
  const result = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  // Keep the day of month where it exists (Mar 31 minus one month is Feb 28/29).
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return result;
}

export function monthYear(date: Date): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

export type CareerLineStage = { key: StageKey; label: string; date: string | null };

export type CareerLine = {
  stages: CareerLineStage[];
  /** Index into stages, or null when nothing places the member. */
  current: number | null;
  /** Signed days until EAS, or null without a date. */
  days: number | null;
  hasDate: boolean;
};

export function careerLine(easDate: string | null | undefined, answer: CareerStage | null | undefined, now: Date = new Date()): CareerLine {
  const eas = parseDay(easDate);
  if (!eas) {
    return {
      stages: CAREER_LINE.map((stage) => ({ key: stage.key, label: stage.label, date: null })),
      current: answer ? STAGE_FROM_ANSWER[answer] : null,
      days: null,
      hasDate: false,
    };
  }
  const days = Math.round((eas.getTime() - startOfDayUtc(now).getTime()) / 86_400_000);
  return {
    stages: CAREER_LINE.map((stage) => ({
      key: stage.key,
      label: stage.label,
      date: stage.monthsBefore === null ? null : monthYear(addMonthsUtc(eas, -stage.monthsBefore)),
    })),
    current: stageIndexFromDays(days),
    days,
    hasDate: true,
  };
}

/** "3 years and 6 months", "8 months", "12 days": the time from now to EAS. */
export function durationUntil(easDate: string, now: Date = new Date()): string {
  const eas = parseDay(easDate);
  if (!eas) return "";
  const today = startOfDayUtc(now);
  let months = (eas.getUTCFullYear() - today.getUTCFullYear()) * 12 + (eas.getUTCMonth() - today.getUTCMonth());
  if (eas.getUTCDate() < today.getUTCDate()) months -= 1;
  if (months < 1) {
    const days = Math.round((eas.getTime() - today.getTime()) / 86_400_000);
    return `${days} day${days === 1 ? "" : "s"}`;
  }
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const y = years ? `${years} year${years === 1 ? "" : "s"}` : "";
  const m = rest ? `${rest} month${rest === 1 ? "" : "s"}` : "";
  return [y, m].filter(Boolean).join(" and ");
}

const STAGE_SENTENCE = [
  "Right now the job is simple: add each report when it closes, so the resume is already done when you need it.",
  "Time to pick a direction and start aiming your resume at it.",
  "Most of your plan happens this year. Start with what's due first.",
  "Interviews, your VA claim and the big decisions are close.",
  "Finish what's left on your plan.",
];

/** The line under the greeting. */
export function greetingLine(line: CareerLine, easDate: string | null | undefined, now: Date = new Date()): string {
  if (line.current === null) return "Set your EAS date and every item on your plan gets a real date.";
  if (line.current === 5) {
    const eas = parseDay(easDate);
    const since = eas && line.hasDate ? `You've been out since ${monthYear(eas)}. ` : "";
    return `${since}Keep your resume aimed at real jobs, and lean on people who made the same move.`;
  }
  const sentence = STAGE_SENTENCE[line.current];
  if (!line.hasDate || !easDate) return sentence;
  return `You're ${durationUntil(easDate, now)} from your EAS. ${sentence}`;
}

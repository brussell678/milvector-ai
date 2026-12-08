// The day a FITREP or EVAL's reporting period ends ("To" date), read from the
// report's extracted text at upload (docs/SHELL_REDESIGN_PRD.md 4.6). It is a
// suggestion: the member confirms or fixes it in My Files. When the text
// doesn't say clearly, return null rather than guess.
//
// Formats seen on the forms:
// - Marine Corps FITREP (NAVMC 10835): YYYYMMDD, e.g. "To 20260531".
// - Navy EVAL/FITREP (NAVPERS 1616/26, 1610/2): YYMMMDD, e.g. "To: 26NOV15".
// Also accepted: 31 May 2026, 31MAY2026, 2026-05-31, 05/31/2026.

const MONTHS: Record<string, number> = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };

const DATE =
  "(\\d{8}|\\d{2}[A-Z]{3}\\d{2}|\\d{1,2}\\s?[A-Z]{3}\\s?\\d{4}|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}/\\d{1,2}/\\d{4})";

function iso(year: number, month: number, day: number): string | null {
  if (year < 1980 || year > 2100 || month < 1 || month > 12 || day < 1) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) return null; // e.g. 31 Feb
  return date.toISOString().slice(0, 10);
}

/** One date token to YYYY-MM-DD, or null. */
export function parseReportDate(token: string): string | null {
  const t = token.toUpperCase().replace(/\s+/g, "");
  let m = t.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{2})([A-Z]{3})(\d{2})$/); // Navy YYMMMDD
  if (m && MONTHS[m[2]]) return iso(2000 + +m[1], MONTHS[m[2]], +m[3]);
  m = t.match(/^(\d{1,2})([A-Z]{3})(\d{4})$/);
  if (m && MONTHS[m[2]]) return iso(+m[3], MONTHS[m[2]], +m[1]);
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return iso(+m[3], +m[1], +m[2]);
  return null;
}

/** The reporting period's end date, or null when the text doesn't say clearly. */
export function parseReportEnd(text: string | null | undefined): string | null {
  if (!text) return null;
  const upper = text.toUpperCase().slice(0, 20_000);

  // 1. "To" followed by a date ("To: 26NOV15", "TO 20260531", "15. To 31 May 2026").
  const to = new RegExp(`\\bTO\\b[\\s:.\\-]*${DATE}`, "g");
  for (const match of upper.matchAll(to)) {
    const value = parseReportDate(match[1]);
    if (value) return value;
  }

  // 2. "From <date> <date>": the second date ends the period.
  const fromPair = new RegExp(`\\bFROM\\b[\\s:.\\-]*${DATE}[^A-Z0-9]{1,40}?(?:\\bTO\\b[\\s:.\\-]*)?${DATE}`);
  const pair = upper.match(fromPair);
  if (pair) {
    const start = parseReportDate(pair[1]);
    const end = parseReportDate(pair[2]);
    if (start && end && end > start) return end;
  }
  return null;
}

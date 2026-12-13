import { PAY_GRADES, PAY_TABLE_YEAR } from "@/lib/retirement/pay";

// Where the calculator opens when another tool links to it, such as the
// Appendix J Request tool's "See this date in the calculator" link. Anything
// missing or out of range is dropped, so a bad link opens the usual defaults.

export type CalculatorStart = {
  grade?: string;
  retireYear?: number;
  /** 0 for January. */
  retireMonth?: number;
  years?: number;
  months?: number;
};

/** The years the calculator's active duty date picker offers. */
export const CALCULATOR_YEARS = Array.from({ length: 6 }, (_, i) => PAY_TABLE_YEAR + i);

type Params = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

function whole(value: string | undefined, min: number, max: number): number | undefined {
  if (!value || !/^\d{1,2}$/.test(value)) return undefined;
  const n = Number(value);
  return n >= min && n <= max ? n : undefined;
}

export function parseCalculatorStart(params: Params): CalculatorStart {
  const start: CalculatorStart = {};
  const grade = one(params.grade);
  if (grade && PAY_GRADES.includes(grade)) start.grade = grade;
  const date = /^(\d{4})-(\d{2})$/.exec(one(params.date) ?? "");
  if (date) {
    const year = Number(date[1]);
    const month = Number(date[2]);
    if (CALCULATOR_YEARS.includes(year) && month >= 1 && month <= 12) {
      start.retireYear = year;
      start.retireMonth = month - 1;
    }
  }
  const years = whole(one(params.years), 0, 40);
  if (years !== undefined) {
    start.years = years;
    const months = whole(one(params.months), 0, 11);
    start.months = months ?? 0;
  }
  return start;
}

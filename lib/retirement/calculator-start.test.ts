import { describe, expect, it } from "vitest";
import { calculatorHref, candidates, day } from "@/lib/appendix-j/rules";
import { CALCULATOR_YEARS, parseCalculatorStart } from "@/lib/retirement/calculator-start";
import { PAY_TABLE_YEAR } from "@/lib/retirement/pay";

const query = (href: string) => Object.fromEntries(new URL(href, "https://x.test").searchParams);

describe("calculator start values", () => {
  it("reads grade, date and service", () => {
    expect(parseCalculatorStart({ grade: "E-8", date: `${PAY_TABLE_YEAR + 1}-03`, years: "22", months: "1" })).toEqual({
      grade: "E-8",
      retireYear: PAY_TABLE_YEAR + 1,
      retireMonth: 2,
      years: 22,
      months: 1,
    });
  });

  it("drops anything missing or out of range", () => {
    expect(parseCalculatorStart({})).toEqual({});
    expect(parseCalculatorStart({ grade: "E-10", date: "2027-13", years: "41", months: "3" })).toEqual({});
    expect(parseCalculatorStart({ date: `${PAY_TABLE_YEAR + 6}-01` })).toEqual({});
    expect(parseCalculatorStart({ years: "20", months: "12" })).toEqual({ years: 20, months: 0 });
    expect(parseCalculatorStart({ years: "2.5" })).toEqual({});
    expect(parseCalculatorStart({ grade: ["O-5", "E-1"] })).toEqual({ grade: "O-5" });
  });

  it("opens on every date the Appendix J tool links to", () => {
    // The tool's dates run 6 to 24 months out, inside the calculator's years.
    const today = day(PAY_TABLE_YEAR, 1, 1);
    const list = candidates({ kind: "retire", requested: day(PAY_TABLE_YEAR + 1, 2, 1), pebd: day(PAY_TABLE_YEAR - 21, 2, 1), grade: "E-8", today });
    expect(list.length).toBeGreaterThan(0);
    for (const c of list) {
      const start = parseCalculatorStart(query(c.calculatorHref!));
      expect(start.grade).toBe("E-8");
      expect(CALCULATOR_YEARS).toContain(start.retireYear);
      expect(start.years).toBe(c.service!.years);
      expect(start.months).toBe(c.service!.months);
    }
    expect(parseCalculatorStart(query(calculatorHref("O-4", day(PAY_TABLE_YEAR + 2, 7, 1), null)!))).toEqual({
      grade: "O-4",
      retireYear: PAY_TABLE_YEAR + 2,
      retireMonth: 6,
    });
  });
});

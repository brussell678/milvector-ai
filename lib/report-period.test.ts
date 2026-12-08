import { describe, expect, it } from "vitest";
import { parseReportDate, parseReportEnd } from "@/lib/report-period";

describe("report period end", () => {
  it("reads each date format", () => {
    expect(parseReportDate("20260531")).toBe("2026-05-31");
    expect(parseReportDate("26NOV15")).toBe("2026-11-15");
    expect(parseReportDate("31 May 2026")).toBe("2026-05-31");
    expect(parseReportDate("31MAY2026")).toBe("2026-05-31");
    expect(parseReportDate("2026-05-31")).toBe("2026-05-31");
    expect(parseReportDate("05/31/2026")).toBe("2026-05-31");
  });

  it("rejects dates that don't exist", () => {
    expect(parseReportDate("20260231")).toBeNull();
    expect(parseReportDate("26XYZ15")).toBeNull();
    expect(parseReportDate("19000101")).toBeNull();
  });

  it("finds the To date on a Marine FITREP", () => {
    expect(parseReportEnd("A. ADMINISTRATIVE  Period Covered  From 20250601  To 20260531  Occasion AN")).toBe("2026-05-31");
  });

  it("finds the To date on a Navy EVAL", () => {
    expect(parseReportEnd("14. From: 25NOV16 15. To: 26NOV15 16. Not Observed Report")).toBe("2026-11-15");
  });

  it("takes the second date of a From pair with no To label", () => {
    expect(parseReportEnd("Period of report FROM 01 Jun 2025 - 31 May 2026")).toBe("2026-05-31");
  });

  it("returns null when the text doesn't say", () => {
    expect(parseReportEnd("Marine performed superbly in all duties.")).toBeNull();
    expect(parseReportEnd(null)).toBeNull();
    expect(parseReportEnd("Go to the field. Report to 1stSgt.")).toBeNull();
  });
});

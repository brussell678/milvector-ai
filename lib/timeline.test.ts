import { describe, expect, it } from "vitest";
import { PHASE_LABEL, TIMELINE_MARKERS, daysUntilDate, phaseFromDays, phaseSentence, signedDaysUntil } from "@/lib/timeline";

describe("days until a date", () => {
  const now = new Date("2026-11-22T15:00:00Z");
  it("goes negative after the date, while daysUntilDate stops at 0", () => {
    expect(signedDaysUntil("2026-12-02", now)).toBe(10);
    expect(signedDaysUntil("2026-11-22", now)).toBe(0);
    expect(signedDaysUntil("2026-11-12", now)).toBe(-10);
    expect(daysUntilDate("2026-11-12", now)).toBe(0);
    expect(signedDaysUntil(null, now)).toBeNull();
  });
});

describe("timeline phase names", () => {
  it("names every Timeline marker", () => {
    for (const month of TIMELINE_MARKERS) expect(PHASE_LABEL[month], String(month)).toBeTruthy();
  });

  it("uses the Timeline's names on the workspace home", () => {
    expect(phaseFromDays(null)).toBe("24 Months");
    expect(phaseFromDays(600)).toBe("24 Months");
    expect(phaseFromDays(730)).toBe("24 Months");
    expect(phaseFromDays(731)).toBe("While You Serve");
    expect(phaseFromDays(1300)).toBe("While You Serve");
    expect(phaseFromDays(150)).toBe("6 Months");
    expect(phaseFromDays(10)).toBe("Final Approach");
    expect(phaseFromDays(0)).toBe("Final Approach");
  });

  it("reads as a sentence, and says nothing without a date", () => {
    expect(phaseSentence(150)).toBe("You're in the 6-month phase of your Timeline.");
    expect(phaseSentence(400)).toBe("You're in the 18-month phase of your Timeline.");
    expect(phaseSentence(10)).toBe("You're on final approach.");
    expect(phaseSentence(1000)).toMatch(/more than 24 months out/);
    expect(phaseSentence(null)).toBe("");
  });
});

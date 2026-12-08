import { describe, expect, it } from "vitest";
import { careerLine, durationUntil, greetingLine, stageIndexFromDays } from "@/lib/career-line";

const now = new Date("2026-12-08T15:00:00Z");

describe("career line", () => {
  it("places each stage by days to EAS", () => {
    expect(stageIndexFromDays(1200)).toBe(0);
    expect(stageIndexFromDays(731)).toBe(0);
    expect(stageIndexFromDays(730)).toBe(1);
    expect(stageIndexFromDays(366)).toBe(1);
    expect(stageIndexFromDays(365)).toBe(2);
    expect(stageIndexFromDays(181)).toBe(2);
    expect(stageIndexFromDays(180)).toBe(3);
    expect(stageIndexFromDays(31)).toBe(3);
    expect(stageIndexFromDays(30)).toBe(4);
    expect(stageIndexFromDays(1)).toBe(4);
    expect(stageIndexFromDays(0)).toBe(5);
    expect(stageIndexFromDays(-40)).toBe(5);
  });

  it("dates every stage from the EAS, as the mockup does", () => {
    const line = careerLine("2030-06-15", null, now);
    expect(line.current).toBe(0);
    expect(line.stages.map((stage) => stage.date)).toEqual([null, "Jun 2028", "Jun 2029", "Dec 2029", "May 2030", "Jun 2030"]);
  });

  it("uses the sign-up answer when there is no EAS date", () => {
    expect(careerLine(null, "within_2_years", now)).toMatchObject({ current: 1, hasDate: false });
    expect(careerLine(null, "out", now).current).toBe(5);
    expect(careerLine(null, null, now).current).toBeNull();
    expect(careerLine(null, "serving", now).stages.every((stage) => stage.date === null)).toBe(true);
  });

  it("lets the EAS date win over the sign-up answer", () => {
    expect(careerLine("2027-03-01", "serving", now).current).toBe(3);
  });

  it("ignores a date it cannot read", () => {
    expect(careerLine("not a date", "serving", now)).toMatchObject({ current: 0, hasDate: false });
  });
});

describe("duration and greeting", () => {
  it("reads like the mockup", () => {
    expect(durationUntil("2030-06-08", now)).toBe("3 years and 6 months");
    expect(durationUntil("2027-08-08", now)).toBe("8 months");
    expect(durationUntil("2028-12-08", now)).toBe("2 years");
    expect(durationUntil("2026-12-20", now)).toBe("12 days");
    expect(durationUntil("2026-12-09", now)).toBe("1 day");
  });

  it("says how far out, then what to do", () => {
    const line = careerLine("2030-06-08", null, now);
    expect(greetingLine(line, "2030-06-08", now)).toBe(
      "You're 3 years and 6 months from your EAS. Right now the job is simple: add each report when it closes, so the resume is already done when you need it."
    );
  });

  it("speaks to members who are out", () => {
    expect(greetingLine(careerLine("2026-01-31", null, now), "2026-01-31", now)).toMatch(/^You've been out since Jan 2026\./);
    expect(greetingLine(careerLine(null, "out", now), null, now)).toMatch(/^Keep your resume/);
  });

  it("asks for a date when nothing places the member", () => {
    expect(greetingLine(careerLine(null, null, now), null, now)).toMatch(/Set your EAS date/);
  });

  it("uses no em or en dashes", () => {
    for (const days of [1200, 500, 200, 60, 10]) {
      const eas = new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);
      expect(greetingLine(careerLine(eas, null, now), eas, now)).not.toMatch(/[\u2013\u2014]/);
    }
  });
});

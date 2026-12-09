import { describe, expect, it } from "vitest";
import { markSegments, nextOpen } from "./line-marks";

describe("markSegments", () => {
  it("leaves text with no lines under check as one plain part", () => {
    expect(markSegments("Led a team of Marines.", [])).toEqual([{ text: "Led a team of Marines." }]);
  });

  it("marks a whole bullet that is a line under check", () => {
    expect(markSegments("Cut costs 22%.", [{ index: 3, text: "Cut costs 22%." }])).toEqual([{ text: "Cut costs 22%.", index: 3 }]);
  });

  it("marks a sentence inside the summary and keeps the text around it", () => {
    const summary = "Logistics leader. Managed $4.2M in equipment. Ready to lead.";
    expect(markSegments(summary, [{ index: 0, text: "Managed $4.2M in equipment." }])).toEqual([
      { text: "Logistics leader. " },
      { text: "Managed $4.2M in equipment.", index: 0 },
      { text: " Ready to lead." },
    ]);
  });

  it("puts two lines in reading order, whatever order they come in", () => {
    const text = "First 10 units. Second 20 units.";
    const parts = markSegments(text, [
      { index: 1, text: "Second 20 units." },
      { index: 0, text: "First 10 units." },
    ]);
    expect(parts.map((p) => p.index)).toEqual([0, undefined, 1]);
    expect(parts.map((p) => p.text).join("")).toBe(text);
  });

  it("never shows text twice when two lines overlap", () => {
    const text = "Trained 40 Marines in 6 weeks.";
    const parts = markSegments(text, [
      { index: 0, text: "Trained 40 Marines" },
      { index: 1, text: "40 Marines in 6 weeks." },
    ]);
    expect(parts.map((p) => p.text).join("")).toBe(text);
    expect(parts.filter((p) => p.index !== undefined).map((p) => p.index)).toEqual([0]);
  });

  it("ignores a line that is not in this text, and a blank one", () => {
    expect(markSegments("Plain bullet.", [{ index: 0, text: "Somewhere else." }, { index: 1, text: "  " }])).toEqual([{ text: "Plain bullet." }]);
  });

  it("matches a line whose spacing differs from the resume's", () => {
    expect(markSegments("Cut costs  22% in\n6 months.", [{ index: 4, text: "Cut costs 22% in 6 months." }])).toEqual([{ text: "Cut costs  22% in\n6 months.", index: 4 }]);
  });

  it("treats a line's symbols as plain text", () => {
    expect(markSegments("Managed $4.2M (FY24).", [{ index: 0, text: "Managed $4.2M (FY24)." }])).toEqual([{ text: "Managed $4.2M (FY24).", index: 0 }]);
  });

  it("matches a line given with stray spaces around it", () => {
    expect(markSegments("Saved 300 hours.", [{ index: 2, text: " Saved 300 hours. " }])).toEqual([{ text: "Saved 300 hours.", index: 2 }]);
  });
});

describe("nextOpen", () => {
  const marks = (done: number[]) => (i: number) => done.includes(i);

  it("starts at the first line still to check", () => {
    expect(nextOpen(5, marks([0, 1]))).toBe(2);
  });

  it("moves forward from the line just marked", () => {
    expect(nextOpen(5, marks([0, 2]), 2)).toBe(3);
  });

  it("wraps round to a line skipped earlier", () => {
    expect(nextOpen(5, marks([2, 3, 4]), 4)).toBe(0);
  });

  it("says -1 once every line has a mark, and for no lines at all", () => {
    expect(nextOpen(3, marks([0, 1, 2]), 1)).toBe(-1);
    expect(nextOpen(0, marks([]))).toBe(-1);
  });
});

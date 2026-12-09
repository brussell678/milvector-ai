import { describe, expect, it } from "vitest";
import { MOS_ENTRY_MAX, POSTING_ENTRY_MIN, routeEntry } from "@/lib/tools/route-entry";

describe("routeEntry", () => {
  it("ignores an empty box", () => {
    expect(routeEntry("   ")).toBeNull();
  });

  it("takes a link as a job, with trailing punctuation dropped", () => {
    expect(routeEntry("https://jobs.example.com/123).")).toEqual({ kind: "job", link: "https://jobs.example.com/123" });
    expect(routeEntry("Look at this one https://jobs.example.com/123")).toEqual({ kind: "job", link: "https://jobs.example.com/123" });
  });

  it("takes a whole posting as a job, even one shorter than the chat's paste test", () => {
    const posting = "Program Manager. ".repeat(Math.ceil(POSTING_ENTRY_MIN / 17));
    expect(routeEntry(posting)).toEqual({ kind: "job", posting: posting.trim() });
  });

  it("takes a code or a job name as a military job", () => {
    expect(routeEntry("0311")).toEqual({ kind: "mos", mos: "0311" });
    expect(routeEntry(" 11B ")).toEqual({ kind: "mos", mos: "11B" });
    expect(routeEntry("Logistics\n officer")).toEqual({ kind: "mos", mos: "Logistics officer" });
    expect(routeEntry("x".repeat(MOS_ENTRY_MAX))).toEqual({ kind: "mos", mos: "x".repeat(MOS_ENTRY_MAX) });
  });

  it("asks for more when it is neither", () => {
    expect(routeEntry("x".repeat(MOS_ENTRY_MAX + 1))).toEqual({ kind: "unclear" });
    expect(routeEntry("I want to work in project management somewhere near the coast")).toEqual({ kind: "unclear" });
  });
});

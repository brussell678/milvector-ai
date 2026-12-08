import { describe, expect, it } from "vitest";
import { NO_STAGE_DEFAULTS, PICK_COUNT, RETIREMENT_ONLY, STAGE_DEFAULTS, pickTools } from "@/lib/tools/picks";
import { toolTitleFor } from "@/lib/tools/registry";
import type { DatedTask, PlanTaskLike } from "@/lib/plan-upcoming";

const ctx = { evalCount: 4, evalWord: "FITREP" };
const open = () => true;

function task(title: string, tool_link: string | null, date: string): DatedTask<PlanTaskLike> {
  return { id: title, title, description: null, days_before_event: 0, tool_link, date: new Date(`${date}T00:00:00Z`) };
}

describe("AI tool picks", () => {
  it("lists only real tools in every stage", () => {
    for (const href of [...STAGE_DEFAULTS.flat(), ...NO_STAGE_DEFAULTS]) expect(toolTitleFor(href), href).not.toBeNull();
  });

  it("gives three picks in every stage, retiring or not", () => {
    for (const stageIndex of [null, 0, 1, 2, 3, 4, 5]) {
      for (const separationType of ["retire", "separate", "unsure", null] as const) {
        expect(pickTools({ stageIndex, separationType, upcoming: [], canOpen: open, context: ctx }), `${stageIndex} ${separationType}`).toHaveLength(PICK_COUNT);
      }
    }
  });

  it("starts a member who is serving at the beginning", () => {
    const picks = pickTools({ stageIndex: 0, separationType: null, upcoming: [], canOpen: open, context: ctx });
    expect(picks.map((pick) => pick.title)).toEqual(["MOS Translator", "Master Resume Builder", "LinkedIn Profile Builder"]);
    expect(picks[1].reason).toBe("Turn your 4 FITREPs into one civilian resume");
  });

  it("puts a plan item's tool first, with the item as the reason", () => {
    const picks = pickTools({
      stageIndex: 0,
      separationType: null,
      upcoming: [task("Pick a career field", "/app/tools/mos-translator?from=plan", "2027-01-15"), task("No tool here", null, "2027-01-01")],
      canOpen: open,
      context: ctx,
    });
    expect(picks[0]).toEqual({ href: "/app/tools/mos-translator", title: "MOS Translator", reason: "For “Pick a career field,” due Jan 2027" });
    // The default for the same tool does not repeat it.
    expect(picks.filter((pick) => pick.href === "/app/tools/mos-translator")).toHaveLength(1);
  });

  it("shows retirement-only tools to members retiring and no one else", () => {
    for (const stageIndex of [1, 2, 3, 4]) {
      const separating = pickTools({ stageIndex, separationType: "separate", upcoming: [], canOpen: open, context: ctx });
      const unsure = pickTools({ stageIndex, separationType: "unsure", upcoming: [], canOpen: open, context: ctx });
      for (const pick of [...separating, ...unsure]) expect(RETIREMENT_ONLY.has(pick.href), `${stageIndex} ${pick.href}`).toBe(false);
    }
    const retiring = pickTools({ stageIndex: 4, separationType: "retire", upcoming: [], canOpen: open, context: ctx });
    expect(retiring[0].title).toBe("SBP Decision Advisor");
    const fromPlan = pickTools({
      stageIndex: 4,
      separationType: "separate",
      upcoming: [task("Decide on SBP", "/app/tools/sbp-advisor", "2027-01-01")],
      canOpen: open,
      context: ctx,
    });
    expect(fromPlan.some((pick) => pick.href === "/app/tools/sbp-advisor")).toBe(false);
  });

  it("never shows a tool the member cannot open", () => {
    const picks = pickTools({ stageIndex: 0, separationType: null, upcoming: [], canOpen: (href) => href !== "/app/tools/mos-translator", context: ctx });
    expect(picks.some((pick) => pick.href === "/app/tools/mos-translator")).toBe(false);
    expect(picks).toHaveLength(PICK_COUNT);
  });

  it("handles a member with no stage and no records", () => {
    const picks = pickTools({ stageIndex: null, separationType: null, upcoming: [], canOpen: open, context: { evalCount: 0, evalWord: "evaluation" } });
    expect(picks.map((pick) => pick.title)).toEqual(["MOS Translator", "Master Resume Builder", "Targeted Resume Builder"]);
    expect(picks[1].reason).toBe("Turn your records into one civilian resume");
  });
});

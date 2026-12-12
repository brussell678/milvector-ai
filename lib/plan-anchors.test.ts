import { describe, expect, it } from "vitest";
import { planContextFor, planDates, taskDates, type PlanContext } from "@/lib/plan";
import { AUTO_CHECKS, autoChecked, effectiveCompleted, NO_SIGNALS } from "@/lib/plan-auto";
import { getTransitionTaskFallbacks } from "@/lib/transition-data";
import { memberPicks, memberPlan } from "@/lib/tools/member-plan";
import { STAGE_DEFAULTS } from "@/lib/tools/picks";

const planStart = new Date("2026-12-01T10:00:00Z");
const day = (d: Date | null | undefined) => d?.toISOString().slice(0, 10);
const t = (id: string, days: number | null, extra: object = {}) => ({ id, external_id: id, title: id, description: null, days_before_event: days, tool_link: null, ...extra });

describe("what a task counts back from", () => {
  const ctx: PlanContext = {
    easDate: "2027-06-30",
    planStart,
    anchors: { terminalLeaveStart: "2027-04-01", ptadStart: "2027-03-01", ceremonyDate: "2027-05-15" },
  };

  it("counts TERMINAL from the day the member stops working: the earlier of PTAD and terminal leave", () => {
    expect(day(taskDates(t("a", 30, { anchor_event: "TERMINAL" }), ctx)?.start)).toBe("2027-01-30");
    const noPtad = { ...ctx, anchors: { ...ctx.anchors, ptadStart: null } };
    expect(day(taskDates(t("a", 30, { anchor_event: "TERMINAL" }), noPtad)?.start)).toBe("2027-03-02");
  });

  it("counts CEREMONY from the ceremony date, and EAS from EAS", () => {
    expect(day(taskDates(t("a", 15, { anchor_event: "CEREMONY" }), ctx)?.start)).toBe("2027-04-30");
    expect(day(taskDates(t("a", 30, { anchor_event: "EAS" }), ctx)?.start)).toBe("2027-05-31");
    expect(day(taskDates(t("a", 30), ctx)?.start)).toBe("2027-05-31");
  });

  it("falls back to EAS for every date the member has not set", () => {
    const bare: PlanContext = { easDate: "2027-06-30", planStart };
    for (const anchor of ["TERMINAL", "PTAD", "CEREMONY"]) {
      expect(day(taskDates(t("a", 30, { anchor_event: anchor }), bare)?.start)).toBe("2027-05-31");
    }
  });

  it("reads the dates from the profile", () => {
    const built = planContextFor(
      { eas_date: "2027-06-30", terminal_leave_start: "2027-04-01", ptad_start: "2027-03-01", retirement_ceremony_date: "2027-05-15" },
      planStart
    );
    expect(built).toEqual(ctx);
    expect(planContextFor({ separation_date: "2028-01-31" }, planStart).easDate).toBe("2028-01-31");
  });
});

describe("in-service items happen before EAS", () => {
  it("does not show one that would start at or after EAS", () => {
    const ctx: PlanContext = { easDate: "2027-01-30", planStart };
    expect(taskDates(t("w", null, { days_after_start: 60 }), ctx)).toBeNull();
    expect(taskDates(t("w", null, { days_after_start: 30 }), ctx)).not.toBeNull();
  });

  it("ends a window at EAS", () => {
    const ctx: PlanContext = { easDate: "2027-03-01", planStart };
    const dates = taskDates(t("w", null, { days_after_start: 30, window_days: 540 }), ctx);
    expect(day(dates?.start)).toBe("2026-12-31");
    expect(day(dates?.end)).toBe("2027-03-01");
  });
});

describe("comes after", () => {
  const ctx: PlanContext = { easDate: "2027-06-30", planStart, anchors: { terminalLeaveStart: "2027-01-01" } };

  it("never starts a task before one it comes after, and moves its window with it", () => {
    // The resume counts back from terminal leave; the job hunt from EAS. Early
    // terminal leave would put the resume after the hunt without the rule.
    const resume = t("resume", 30, { anchor_event: "TERMINAL" });
    const hunt = t("hunt", 300, { anchor_event: "EAS", window_days: 60, comes_after: ["resume"] });
    const dates = planDates([resume, hunt], ctx);
    expect(day(dates.get("resume")?.start)).toBe("2026-12-02");
    expect(day(taskDates(hunt, ctx)?.start)).toBe("2026-09-03");
    expect(day(dates.get("hunt")?.start)).toBe("2026-12-02");
    expect(day(dates.get("hunt")?.end)).toBe("2027-01-31");
  });

  it("settles a chain, and stops on a loop", () => {
    const a = t("a", 10);
    const b = t("b", 200, { comes_after: ["a"] });
    const c = t("c", 300, { comes_after: ["b"] });
    const dates = planDates([c, b, a], ctx);
    expect(day(dates.get("c")?.start)).toBe(day(dates.get("a")?.start));
    const loop = planDates([t("x", 10, { comes_after: ["y"] }), t("y", 20, { comes_after: ["x"] })], ctx);
    expect(day(loop.get("x")?.start)).toBe(day(loop.get("y")?.start));
  });

  it("names only tasks that exist, in the curated data", async () => {
    const tasks = await getTransitionTaskFallbacks();
    const ids = new Set(tasks.map((task) => task.external_id));
    for (const task of tasks) for (const before of task.comes_after ?? []) expect(ids.has(before), `${task.external_id} comes after ${before}`).toBe(true);
  });
});

describe("tool check-offs", () => {
  const tasks = [
    { id: "11111111-1111-4111-8111-111111111111", external_id: "mv-0062" },
    { id: "22222222-2222-4222-8222-222222222222", external_id: "mv-0067" },
    { id: "fallback:mv-wys-03", external_id: "mv-wys-03" },
  ];
  const signals = { ...NO_SIGNALS, masterResume: true, linkedinProfile: true };

  it("checks off what a tool did, with the reason", () => {
    const auto = autoChecked(tasks, signals, new Set());
    expect([...auto.keys()]).toEqual([tasks[0].id, tasks[1].id]);
    expect(auto.get(tasks[0].id)).toBe("You have a master resume on file.");
    expect(effectiveCompleted(["x"], auto)).toEqual(new Set(["x", tasks[0].id, tasks[1].id]));
  });

  it("leaves alone what the member marked not done, and does nothing before migration 0052", () => {
    expect([...autoChecked(tasks, signals, new Set([tasks[0].id])).keys()]).toEqual([tasks[1].id]);
    expect(autoChecked(tasks, signals, null).size).toBe(0);
  });

  it("points only at tasks in the curated data", async () => {
    const ids = new Set((await getTransitionTaskFallbacks()).map((task) => task.external_id));
    for (const rule of AUTO_CHECKS) for (const id of rule.tasks) expect(ids.has(id), id).toBe(true);
  });
});

describe("the AI tool picks follow where the member is", () => {
  it("offers a retiring admin 45 days from EAS the final-approach tools, not the While you serve ones", async () => {
    const now = new Date("2026-12-12T15:00:00Z");
    const plan = memberPlan({
      profile: { eas_date: "2027-01-26", separation_type: "retire", created_at: "2026-11-01T00:00:00Z", branch: "USMC", rank: "MSgt" },
      isAdmin: true,
      wys: undefined,
      userCreatedAt: "2026-11-01T00:00:00Z",
      tasks: [],
      fallbacks: await getTransitionTaskFallbacks(),
      completedTaskIds: [],
      canOpen: () => true,
      now,
    });
    const picks = memberPicks(plan, 20, () => true);
    const hrefs = picks.map((pick) => pick.href);
    for (const early of ["/app/tools/mos-translator", "/app/tools/fitrep-bullets", "/app/tools/linkedin-builder"]) expect(hrefs).not.toContain(early);
    // 45 days out is the 6 months out stage (Final approach is the last month):
    // each pick is for an item on the plan, or one of that stage's tools.
    expect(plan.line.current).toBe(3);
    for (const pick of picks) expect(pick.reason.startsWith("For ") || STAGE_DEFAULTS[3].includes(pick.href), pick.href).toBe(true);
    expect(hrefs).toContain("/app/tools/interview-strategist");
  });
});

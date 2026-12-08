import { describe, expect, it } from "vitest";
import { upcomingTasks } from "@/lib/plan-upcoming";
import { taskDates } from "@/lib/plan";

const now = new Date("2026-12-08T15:00:00Z");
const planStart = new Date("2026-12-01T10:00:00Z");
const t = (id: string, days: number | null, extra: object = {}) => ({ id, title: id, description: null, days_before_event: days, tool_link: null, ...extra });

describe("plan dates", () => {
  it("dates a task from the EAS date", () => {
    expect(taskDates(t("a", 365), { easDate: "2030-06-15", planStart })?.start.toISOString().slice(0, 10)).toBe("2029-06-15");
    expect(taskDates(t("a", 365), { easDate: null, planStart })).toBeNull();
    expect(taskDates(t("a", null), { easDate: "2030-06-15", planStart })).toBeNull();
  });

  it("dates a While you serve item from the plan start, with or without an EAS date", () => {
    const dates = taskDates(t("w", null, { days_after_start: 30, window_days: 90 }), { easDate: null, planStart });
    expect(dates?.start.toISOString().slice(0, 10)).toBe("2026-12-31");
    expect(dates?.end?.toISOString().slice(0, 10)).toBe("2027-03-31");
  });

  it("opens a window on the task date: the BDD claim runs 180 to 90 days out", () => {
    const dates = taskDates(t("va", 180, { external_id: "mv-0014" }), { easDate: "2030-06-15", planStart });
    expect(dates?.start.toISOString().slice(0, 10)).toBe("2029-12-17");
    expect(dates?.end?.toISOString().slice(0, 10)).toBe("2030-03-17");
  });

  it("lists incomplete tasks from today on, soonest first", () => {
    const easDate = "2027-12-08"; // 365 days out
    const tasks = [t("far", 100), t("past", 400), t("today", 365), t("done", 200), t("undated", null), t("soon", 300)];
    const ids = upcomingTasks(tasks, new Set(["done"]), { easDate, planStart }, now).map((task) => task.id);
    expect(ids).toEqual(["today", "soon", "far"]);
  });

  it("keeps a window that is still open, dated today", () => {
    const easDate = "2027-12-08";
    const open = t("open", 400, { window_days: 60 });
    const [item] = upcomingTasks([open], new Set(), { easDate, planStart }, now);
    expect(item.date.toISOString().slice(0, 10)).toBe("2026-12-08");
  });

  it("has nothing EAS-dated to list without an EAS date", () => {
    expect(upcomingTasks([t("a", 10)], new Set(), { easDate: null, planStart }, now)).toEqual([]);
  });
});

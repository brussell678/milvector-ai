import { describe, expect, it } from "vitest";
import { taskDate, upcomingTasks } from "@/lib/plan-upcoming";

const now = new Date("2026-12-08T15:00:00Z");
const t = (id: string, days: number | null) => ({ id, title: id, description: null, days_before_event: days, tool_link: null });

describe("plan dates", () => {
  it("dates a task from the EAS date", () => {
    expect(taskDate("2030-06-15", 365)?.toISOString().slice(0, 10)).toBe("2029-06-15");
    expect(taskDate(null, 365)).toBeNull();
    expect(taskDate("2030-06-15", null)).toBeNull();
  });

  it("lists incomplete tasks from today on, soonest first", () => {
    const eas = "2027-12-08"; // 365 days out
    const tasks = [t("far", 100), t("past", 400), t("today", 365), t("done", 200), t("undated", null), t("soon", 300)];
    const ids = upcomingTasks(tasks, new Set(["done"]), eas, now).map((task) => task.id);
    expect(ids).toEqual(["today", "soon", "far"]);
  });

  it("has nothing to list without an EAS date", () => {
    expect(upcomingTasks([t("a", 10)], new Set(), null, now)).toEqual([]);
  });
});

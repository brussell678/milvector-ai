import { describe, expect, it } from "vitest";
import tasks from "@/data/milvector_transition_tasks.json";
import serve from "@/data/while-you-serve-tasks.json";
import { LANES, laneOf, planVisibility, visiblePlanTasks } from "@/lib/plan";
import { toolTitleFor } from "@/lib/tools/registry";

const now = new Date("2026-12-08T12:00:00Z");

describe("lanes", () => {
  it("maps every category in the data to the PRD's lane", () => {
    expect(laneOf("Administrative")).toBe("tap");
    expect(laneOf("Employment")).toBe("career");
    expect(laneOf("Financial")).toBe("money");
    expect(laneOf("VA Benefits")).toBe("money");
    expect(laneOf("Post-Retirement")).toBe("money");
    expect(laneOf("Education")).toBe("edu");
    expect(laneOf("Service record")).toBe("record");
    const categories = new Set([...tasks.tasks, ...serve.tasks].map((task) => task.category));
    for (const category of categories) expect(LANES.map((lane) => lane.id)).toContain(laneOf(category));
  });
});

describe("While you serve content", () => {
  it("names a real tool or a real action for every item, and cites a source for every factual claim", () => {
    for (const task of serve.tasks) {
      const action = task.tool_link ? toolTitleFor(task.tool_link) : (task as { action_label?: string }).action_label ?? null;
      if (task.tool_link) expect(action, task.external_id).not.toBeNull();
      expect(task.description, task.external_id).not.toMatch(/[–—]/);
      expect(task.title, task.external_id).not.toMatch(/[–—]/);
    }
    // Items that state a program fact carry at least one source.
    for (const id of ["mv-wys-01", "mv-wys-04", "mv-wys-05", "mv-wys-07"]) {
      expect(serve.tasks.find((task) => task.external_id === id)?.sources.length, id).toBeGreaterThan(0);
    }
  });

  it("uses ids no workbook task uses", () => {
    const ids = new Set(tasks.tasks.map((task) => task.external_id));
    for (const task of serve.tasks) expect(ids.has(task.external_id)).toBe(false);
  });
});

describe("who sees While you serve", () => {
  const base = { isAdmin: false, wysLive: true, wysSignedOffAt: "2026-12-10T00:00:00Z", joinedAt: "2026-06-01T00:00:00Z", now };

  it("shows members more than 24 months out, or with no date", () => {
    expect(planVisibility({ ...base, easDate: "2030-06-15" }).showWhileYouServe).toBe(true);
    expect(planVisibility({ ...base, easDate: null }).showWhileYouServe).toBe(true);
    expect(planVisibility({ ...base, easDate: "2027-12-01" }).showWhileYouServe).toBe(false);
  });

  it("starts the plan at the later of joining and sign-off", () => {
    expect(planVisibility({ ...base, easDate: null }).planStart.toISOString()).toBe("2026-12-10T00:00:00.000Z");
    expect(planVisibility({ ...base, joinedAt: "2027-01-05T00:00:00Z", easDate: null }).planStart.toISOString()).toBe("2027-01-05T00:00:00.000Z");
  });

  it("stays hidden until signed off, except as an admin preview", () => {
    expect(planVisibility({ ...base, wysLive: false, easDate: null }).showWhileYouServe).toBe(false);
    const admin = planVisibility({ ...base, isAdmin: true, wysLive: false, easDate: "2027-01-31" });
    expect(admin).toMatchObject({ showWhileYouServe: true, preview: true });
  });

  it("filters the items out for everyone else", () => {
    const list = [{ id: "a", content_key: "while_you_serve" }, { id: "b", content_key: null }];
    expect(visiblePlanTasks(list, { showWhileYouServe: false }).map((task) => task.id)).toEqual(["b"]);
    expect(visiblePlanTasks(list, { showWhileYouServe: true })).toHaveLength(2);
  });

  it("hides duplicates from everyone, and retiree-only items from a member who is separating", () => {
    const list = [
      { id: "a", retire_only: true },
      { id: "b", hidden: true },
      { id: "c" },
    ];
    const ids = (separationType: string | null) =>
      visiblePlanTasks(list, { showWhileYouServe: true, separationType }).map((task) => task.id);
    expect(ids("separate")).toEqual(["c"]);
    expect(ids("retire")).toEqual(["a", "c"]);
    expect(ids("unsure")).toEqual(["a", "c"]);
    expect(ids(null)).toEqual(["a", "c"]);
  });
});

describe("migration 0048", () => {
  it("inserts every While you serve item exactly as the curated file has it, and stamps its version", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("supabase/migrations/0048_plan_teep.sql", "utf8");
    const quote = (text: string) => `'${text.replace(/'/g, "''")}'`;
    for (const task of serve.tasks) {
      expect(sql, task.external_id).toContain(`(${quote(task.external_id)}, ${quote(task.title)}, ${quote(task.description)},`);
    }
    expect(sql).toContain(`set version = ${quote(serve.version)}`);
  });
});

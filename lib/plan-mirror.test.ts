// The plan follows the MMSR retirement guides: docs/content-review/mmsr-mirror.md,
// signed off 2026-12-12. These tests hold data/milvector_transition_tasks.json
// to that sheet, so a later edit to the data can't drift from it unnoticed.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planDates, taskDates, visiblePlanTasks, type PlanContext } from "@/lib/plan";
import { getTransitionTaskFallbacks } from "@/lib/transition-data";

type Row = { anchor?: string; open: number; close?: number | null; after?: string[] };

// Months as the sheet counts them, in days before the anchor.
const M: Record<number, number> = { 24: 730, 22: 670, 18: 545, 16: 485, 14: 425, 12: 365, 11: 335, 10: 305, 9: 270, 8: 245, 7: 210, 6: 180, 5: 150, 4: 120, 3: 90, 2: 60 };

// Every row of the sheet: anchor, opens (days before; negative is after),
// open until (days before; negative is after; null is a single day), after.
const SHEET: Record<string, Row> = {
  // Service record and admin
  "mv-0041": { anchor: "EAS", open: M[22], close: M[16] },
  "mv-0109": { anchor: "EAS", open: M[18], close: M[12] },
  "mv-0001": { anchor: "EAS", open: M[18], close: M[12] },
  "mv-0009": { anchor: "EAS", open: M[18], close: M[12] },
  "mv-0032": { anchor: "EAS", open: M[12], close: null },
  "mv-0034": { anchor: "EAS", open: M[12], close: M[7], after: ["mv-0001"] },
  "mv-0035": { anchor: "EAS", open: M[8], close: 185, after: ["mv-0034"] },
  "mv-0036": { anchor: "EAS", open: M[6], close: M[5], after: ["mv-0035"] },
  "mv-0037": { anchor: "EAS", open: M[5], close: null, after: ["mv-0036"] },
  "mv-0046": { anchor: "TERMINAL", open: M[3], close: M[2], after: ["mv-0009"] },
  "mv-0047": { anchor: "PTAD", open: M[3], close: M[2], after: ["mv-0009"] },
  "mv-0045": { anchor: "TERMINAL", open: 7, close: 0 },
  "mv-0050": { anchor: "TERMINAL", open: M[2], close: 30 },
  "mv-0110": { anchor: "TERMINAL", open: M[2], close: 30 },
  "mv-0053": { anchor: "TERMINAL", open: M[2], close: 15 },
  "mv-0051": { anchor: "TERMINAL", open: 30, close: null },
  "mv-0048": { anchor: "TERMINAL", open: 30, close: null, after: ["mv-0014"] },
  "mv-0054": { anchor: "TERMINAL", open: 30, close: 1, after: ["mv-0037"] },
  "mv-0052": { anchor: "TERMINAL", open: 0, close: null, after: ["mv-0045"] },
  "mv-0055": { anchor: "TERMINAL", open: 1, close: null },
  "mv-0056": { anchor: "TERMINAL", open: 0, close: null, after: ["mv-0052"] },
  // Medical and VA
  "mv-0044": { anchor: "EAS", open: M[11], close: M[9] },
  "mv-0111": { anchor: "EAS", open: M[10], close: M[8] },
  "mv-0043": { anchor: "EAS", open: M[6], close: M[4], after: ["mv-0111"] },
  "mv-0014": { anchor: "EAS", open: 180, after: ["mv-0044"] },
  "mv-0033": { anchor: "EAS", open: M[12], close: null },
  // Career
  "mv-0069": { anchor: "EAS", open: M[24], close: M[18] },
  "mv-0062": { anchor: "EAS", open: M[18], close: M[12], after: ["mv-0069"] },
  "mv-0066": { anchor: "EAS", open: M[18], close: null },
  "mv-0067": { anchor: "EAS", open: M[18], close: M[12], after: ["mv-0062"] },
  "mv-0065": { anchor: "EAS", open: M[12], close: null, after: ["mv-0067"] },
  "mv-0064": { anchor: "EAS", open: M[12], close: M[8] },
  "mv-0031": { anchor: "EAS", open: M[10], close: null },
  "mv-0068": { anchor: "EAS", open: M[10], close: M[6] },
  "mv-0070": { anchor: "EAS", open: M[10], close: null, after: ["mv-0067"] },
  "mv-0071": { anchor: "EAS", open: M[10], close: M[6] },
  "mv-0077": { anchor: "EAS", open: M[10], close: M[7] },
  "mv-0073": { anchor: "EAS", open: M[10], close: null },
  "mv-0063": { anchor: "TERMINAL", open: M[6], close: null },
  "mv-0074": { anchor: "TERMINAL", open: M[6], close: 30, after: ["mv-0062"] },
  "mv-0075": { anchor: "TERMINAL", open: M[5], close: 30, after: ["mv-0074"] },
  "mv-0072": { anchor: "EAS", open: 120, close: null },
  "mv-0076": { anchor: "TERMINAL", open: 30, close: null, after: ["mv-0075"] },
  // SkillBridge
  "mv-0057": { anchor: "EAS", open: M[18], close: null },
  "mv-0058": { anchor: "EAS", open: M[14], close: null, after: ["mv-0057"] },
  "mv-0059": { anchor: "EAS", open: 359, close: null, after: ["mv-0058"] },
  "mv-0060": { anchor: "EAS", open: 354, close: null, after: ["mv-0059", "mv-0001"] },
  "mv-0061": { anchor: "EAS", open: 180, after: ["mv-0060"] },
  // Money and legal
  "mv-0112": { anchor: "EAS", open: M[18], close: M[6] },
  "mv-0082": { anchor: "EAS", open: M[8], close: M[6] },
  "mv-0042": { anchor: "EAS", open: M[8], close: M[6] },
  "mv-0078": { anchor: "EAS", open: M[4], close: M[2] },
  "mv-0079": { anchor: "EAS", open: M[4], close: M[2] },
  "mv-0080": { anchor: "EAS", open: M[4], close: M[2] },
  "mv-0081": { anchor: "EAS", open: M[4], close: M[2] },
  "mv-0083": { anchor: "EAS", open: M[4], close: M[2] },
  "mv-0084": { anchor: "EAS", open: M[4], close: M[2] },
  "mv-0049": { anchor: "EAS", open: M[2], close: 30 },
  // Moving
  "mv-0113": { anchor: "EAS", open: M[5], close: M[3] },
  // Ceremony
  "mv-0085": { anchor: "CEREMONY", open: 180, close: null },
  "mv-0087": { anchor: "CEREMONY", open: 180, close: null, after: ["mv-0085"] },
  "mv-0088": { anchor: "CEREMONY", open: 180, close: null },
  "mv-0091": { anchor: "CEREMONY", open: 150, close: null, after: ["mv-0085"] },
  "mv-0089": { anchor: "CEREMONY", open: 150, close: 120, after: ["mv-0085"] },
  "mv-0090": { anchor: "CEREMONY", open: 150, close: null },
  "mv-0093": { anchor: "CEREMONY", open: 90, close: null, after: ["mv-0085"] },
  "mv-0094": { anchor: "CEREMONY", open: 90, close: null, after: ["mv-0036"] },
  "mv-0095": { anchor: "CEREMONY", open: 90, close: null },
  "mv-0096": { anchor: "CEREMONY", open: 90, close: null, after: ["mv-0090"] },
  "mv-0092": { anchor: "CEREMONY", open: 56, close: 42, after: ["mv-0091", "mv-0089"] },
  "mv-0097": { anchor: "CEREMONY", open: 60, close: null },
  "mv-0098": { anchor: "CEREMONY", open: 30, close: null },
  "mv-0099": { anchor: "CEREMONY", open: 15, close: null, after: ["mv-0098"] },
  // Health coverage after EAS
  "mv-0038": { anchor: "EAS", open: 30, close: -90, after: ["mv-0042"] },
  "mv-0039": { anchor: "EAS", open: 30, close: -60, after: ["mv-0042"] },
  "mv-0040": { anchor: "EAS", open: 30, close: null, after: ["mv-0038"] },
  // After EAS
  "mv-0100": { anchor: "EAS", open: 90, close: null },
  "mv-0101": { anchor: "EAS", open: -1, close: -30, after: ["mv-0100"] },
  "mv-0102": { anchor: "EAS", open: -30, close: null, after: ["mv-0033"] },
  "mv-0103": { anchor: "EAS", open: -30, close: null },
  "mv-0104": { anchor: "EAS", open: 0, close: -120 },
  "mv-0105": { anchor: "EAS", open: 90, close: -240 },
  "mv-0114": { anchor: "EAS", open: -30, close: null },
  "mv-0106": { anchor: "EAS", open: -1, close: null },
  "mv-0107": { anchor: "EAS", open: M[12], close: M[6] },
  "mv-0108": { anchor: "EAS", open: M[12], close: M[6], after: ["mv-0107"] },
};

const RETIREE_ONLY = [
  "mv-0009", "mv-0042", "mv-0084", "mv-0049", "mv-0038", "mv-0039", "mv-0040", "mv-0100", "mv-0101",
  ...Array.from({ length: 15 }, (_, i) => `mv-00${85 + i}`),
];

const NEW_ITEMS = ["mv-0109", "mv-0110", "mv-0111", "mv-0112", "mv-0113", "mv-0114"];

async function curated() {
  return (await getTransitionTaskFallbacks()).filter((task) => !task.content_key);
}

const day = (d: Date | null | undefined) => d?.toISOString().slice(0, 10);

describe("the plan matches the signed-off MMSR sheet", () => {
  it("dates, windows and comes-after for every row", async () => {
    const tasks = new Map((await curated()).map((task) => [task.external_id, task]));
    for (const [id, row] of Object.entries(SHEET)) {
      const task = tasks.get(id);
      expect(task, id).toBeDefined();
      expect(task?.anchor_event ?? "EAS", id).toBe(row.anchor ?? "EAS");
      expect(task?.days_before_event, id).toBe(row.open);
      if (row.close !== undefined) expect(task?.window_days ?? null, id).toBe(row.close === null ? null : row.open - row.close);
      expect(task?.comes_after ?? [], id).toEqual(row.after ?? []);
    }
  });

  it("covers every task but the hidden duplicate, and gives each a date", async () => {
    const tasks = await curated();
    const shown = tasks.filter((task) => !task.hidden).map((task) => task.external_id);
    expect(shown.sort()).toEqual(Object.keys(SHEET).sort());
    expect(tasks.filter((task) => task.hidden).map((task) => task.external_id)).toEqual(["mv-0086"]);
    for (const task of tasks) expect(task.days_before_event, task.external_id).not.toBeNull();
  });

  it("marks exactly the retiree-only items, and a separating member sees none of them", async () => {
    const tasks = (await curated()).map((task) => ({ ...task, id: task.external_id }));
    expect(tasks.filter((task) => task.retire_only).map((task) => task.id).sort()).toEqual([...RETIREE_ONLY].sort());
    const separating = visiblePlanTasks(tasks, { showWhileYouServe: false, separationType: "separate" }).map((task) => task.id);
    for (const id of RETIREE_ONLY) expect(separating).not.toContain(id);
    expect(separating).toContain("mv-0001");
    expect(separating).toContain("mv-0104");
  });

  it("dates the after-EAS items after EAS", async () => {
    const tasks = new Map((await curated()).map((task) => [task.external_id, task]));
    const ctx: PlanContext = { easDate: "2028-08-01", planStart: new Date("2026-12-01") };
    for (const id of ["mv-0101", "mv-0102", "mv-0103", "mv-0106", "mv-0114"]) {
      const dates = taskDates(tasks.get(id)!, ctx);
      expect(dates!.start.getTime(), id).toBeGreaterThan(Date.parse("2028-08-01"));
    }
    expect(day(taskDates(tasks.get("mv-0104")!, ctx)?.end)).toBe("2028-11-29");
    expect(day(taskDates(tasks.get("mv-0105")!, ctx)?.end)).toBe("2029-03-29");
  });

  it("needs no comes-after shift when the member has set only an EAS: the dates already run in order", async () => {
    const tasks = (await curated()).filter((task) => !task.hidden).map((task) => ({ ...task, id: task.external_id }));
    const ctx: PlanContext = { easDate: "2028-08-01", planStart: new Date("2026-12-01") };
    const settled = planDates(tasks, ctx);
    for (const task of tasks) {
      expect(day(settled.get(task.id)?.start), task.id).toBe(day(taskDates(task, ctx)?.start));
    }
  });

  it("walks a member 20 months out: job research open now, master resume and LinkedIn opening in about 2 months", async () => {
    const tasks = (await curated()).filter((task) => !task.hidden).map((task) => ({ ...task, id: task.external_id, tool_link: task.tool_link ?? null }));
    const { upcomingTasks } = await import("@/lib/plan-upcoming");
    const now = new Date("2026-12-12T12:00:00Z");
    const ctx: PlanContext = { easDate: "2028-08-12", planStart: now };
    const upcoming = upcomingTasks(tasks, new Set(), ctx, now);
    const research = upcoming.find((task) => task.id === "mv-0069");
    expect(day(research?.date)).toBe("2026-12-12");
    const resume = upcoming.find((task) => task.id === "mv-0062");
    expect(day(resume?.date)).toBe("2027-02-14");
    expect(day(upcoming.find((task) => task.id === "mv-0067")?.date)).toBe("2027-02-14");
  });

  it("keeps the retirement request inside MARADMIN 175/24: no earlier than 18 months, closing before 6", async () => {
    const task = (await curated()).find((t) => t.external_id === "mv-0009")!;
    expect(task.days_before_event).toBeLessThanOrEqual(548);
    expect(task.days_before_event! - (task.window_days ?? 0)).toBeGreaterThanOrEqual(180);
    expect(task.title).not.toMatch(/14 mos/);
    expect(JSON.stringify(task)).not.toMatch(/without a waiver/);
  });

  it("carries none of the source workbook's own notes", async () => {
    const text = JSON.stringify(await curated());
    for (const note of [/Konicki/, /1300-1[34]/, /Need to confirm/i, /Iwo Jima/, /National Museum/, /MCSC/, /can'd/, /eBenefits/, /Premiere/]) {
      expect(text).not.toMatch(note);
    }
  });
});

describe("migration 0053", () => {
  const sql = readFileSync("supabase/migrations/0053_plan_mmsr_mirror.sql", "utf8");
  const quote = (text: string) => `'${text.replace(/'/g, "''")}'`;

  it("inserts every new item exactly as the curated file has it", async () => {
    const tasks = new Map((await curated()).map((task) => [task.external_id, task]));
    for (const id of NEW_ITEMS) {
      const task = tasks.get(id)!;
      expect(sql, id).toContain(`(${quote(id)}, ${quote(task.title)}, ${quote(task.description!)}, ${quote(task.category)}, ${quote(task.anchor_event!)}, ${task.days_before_event}, ${task.window_days ?? "null"},`);
    }
  });

  it("scrubs the workbook notes from the stored rows", async () => {
    const tasks = new Map((await curated()).map((task) => [task.external_id, task]));
    for (const id of ["mv-0045", "mv-0052", "mv-0085", "mv-0086", "mv-0087", "mv-0088", "mv-0091", "mv-0095"]) {
      expect(sql, id).toContain(`description = ${quote(tasks.get(id)!.description!)} where external_id = ${quote(id)};`);
    }
  });
});

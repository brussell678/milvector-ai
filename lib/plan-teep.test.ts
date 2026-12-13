import { describe, expect, it } from "vitest";
import { axisFor, axisTicks, buildPlan, earlierMarker, labelTextPx, MARK_PX, MIN_BAR_PX, placeLane, whenText, type PlacedItem, type PlanTaskInput } from "@/lib/plan-teep";

const now = new Date("2026-12-08T15:00:00Z");
const planStart = new Date("2026-12-08T00:00:00Z");

/** What a placed item covers on screen, in px: its mark, plus its label if shown. */
function extent(item: PlacedItem, px: number): [number, number] {
  const left = (item.left / 100) * px;
  if (item.end !== null) return [left, left + (item.width / 100) * px];
  const label = item.showLabel ? Math.min(labelTextPx(item.short), item.labelMaxPx ?? Infinity) : 0;
  return [left, left + MARK_PX + label];
}

function expectNoOverlap(placed: PlacedItem[], px: number) {
  for (const a of placed) {
    for (const b of placed) {
      if (a === b || a.track !== b.track) continue;
      const [a0, a1] = extent(a, px);
      const [b0, b1] = extent(b, px);
      expect(a1 <= b0 || b1 <= a0, `${a.short} overlaps ${b.short} on track ${a.track}`).toBe(true);
    }
  }
}

function task(id: string, over: Partial<PlanTaskInput> = {}): PlanTaskInput {
  return { id, title: id, description: `About ${id}`, category: "Administrative", days_before_event: null, tool_link: null, ...over };
}

const marine = { branch: "USMC", rank: "SSgt", component: "ACTIVE" };

function build(over: Partial<Parameters<typeof buildPlan>[0]> = {}) {
  return buildPlan({
    tasks: [],
    completedIds: new Set(),
    ctx: { easDate: "2030-06-15", planStart },
    reports: [],
    profile: marine,
    preview: false,
    now,
    ...over,
  });
}

describe("whenText", () => {
  it("reads like the mockup", () => {
    const d = (s: string) => Date.parse(`${s}T00:00:00Z`);
    expect(whenText(d("2027-01-15"), null)).toBe("Jan 2027");
    expect(whenText(d("2027-01-15"), d("2027-05-15"))).toBe("Jan to May 2027");
    expect(whenText(d("2029-12-01"), d("2030-03-01"))).toBe("Dec 2029 to Mar 2030");
  });
});

describe("buildPlan", () => {
  it("places tasks in lanes with tool actions, and counts done and due", () => {
    const model = build({
      tasks: [
        task("a", { category: "Employment", days_before_event: 1270, tool_link: "/app/tools/mos-translator" }),
        task("b", { category: "Financial", days_before_event: 150 }),
        task("c", { category: "Employment", days_before_event: null }),
      ],
      completedIds: new Set(["b"]),
    });
    const a = model.items.find((item) => item.id === "task:a");
    expect(a).toMatchObject({ lane: "career", status: "todo", action: { href: "/app/tools/mos-translator", label: "Open MOS Translator" }, taskId: "a" });
    expect(model.items.find((item) => item.id === "task:b")).toMatchObject({ lane: "money", status: "done" });
    expect(model.undated.map((item) => item.id)).toEqual(["task:c"]);
    expect(model.stats).toMatchObject({ done: 1, total: 3, daysToEas: 1285, due90: 1 });
  });

  it("can't mark a fallback task done", () => {
    const model = build({ tasks: [task("fallback:mv-1", { days_before_event: 10 })] });
    expect(model.items[0].taskId).toBeNull();
  });

  it("groups diamonds on the same day in one lane", () => {
    const model = build({ tasks: [task("x", { days_before_event: 180 }), task("y", { days_before_event: 180 }), task("z", { days_before_event: 180, category: "Employment" })] });
    const cluster = model.items.find((item) => item.kind === "cluster");
    expect(cluster?.children?.map((c) => c.id)).toEqual(["task:x", "task:y"]);
    expect(cluster?.short).toBe("2 items");
    expect(model.items.filter((item) => item.kind === "task")).toHaveLength(1);
  });

  it("draws reports on file, the gap since, and the expected annual report", () => {
    const model = build({
      reports: [
        { id: "r1", doc_type: "FITREP", period_end: "2025-09-30", created_at: "2025-10-10T00:00:00Z" },
        { id: "r2", doc_type: "FITREP", period_end: "2026-05-31", created_at: "2026-06-10T00:00:00Z" },
      ],
      ctx: { easDate: "2028-06-15", planStart },
    });
    const record = model.items.filter((item) => item.lane === "record");
    // SSgt, Active: last day of September. 2026 has passed and 2028 is after EAS.
    expect(record.map((item) => item.kind)).toEqual(["report", "report", "gap", "expected"]);
    const gap = record.find((item) => item.kind === "gap");
    expect(gap?.detail).toBe(
      "Your last FITREP on file closed in May 2026. If one has closed since, for any reason, upload it so your record has no gap."
    );
    const expected = record.filter((item) => item.kind === "expected");
    expect(expected.map((item) => item.when)).toEqual(["Period ends Sep 30, 2027"]);
    expect(expected[0]).toMatchObject({ title: "Next annual FITREP (expected)", status: "expected", sources: [{ label: "PES Appendix A, Dec 2024" }] });
    expect(expected[0].detail).toMatch(/^Annual date for SSgt, Active Component: last day of September\./);
  });

  it("places a report with no period end by the day it was added, and asks for the date", () => {
    const model = build({ reports: [{ id: "r", doc_type: "FITREP", period_end: null, created_at: "2026-11-20T00:00:00Z" }] });
    const report = model.items.find((item) => item.kind === "report");
    expect(report).toMatchObject({ end: null, short: "FITREP (date?)", action: { label: "Set the date in My Files" } });
    expect(model.items.some((item) => item.kind === "gap")).toBe(false);
  });

  it("says why there's no expected report, and never guesses", () => {
    expect(build({ profile: { branch: "USMC", rank: "SSgt", component: null } }).recordNote).toMatch(/Set your component/);
    expect(build({ profile: { branch: "Army", rank: "SSG", component: "ACTIVE" } }).recordNote).toMatch(/doesn't have your service's/);
    expect(build({ profile: { branch: "Navy", rank: "MCPO", component: null } }).recordNote).toMatch(/cancelled the annual report for E-9/);
  });

  it("stops looking ahead once the member is out", () => {
    const model = build({
      ctx: { easDate: "2026-01-31", planStart },
      reports: [{ id: "r", doc_type: "FITREP", period_end: "2025-06-30", created_at: "2025-07-01T00:00:00Z" }],
    });
    expect(model.items.some((item) => item.kind === "gap" || item.kind === "expected")).toBe(false);
    expect(model.recordNote).toBeNull();
  });

  it("marks While you serve items as a preview for the admin", () => {
    const wys = task("w", { content_key: "while_you_serve", days_after_start: 30, category: "Education", window_days: 90 });
    expect(build({ tasks: [wys], preview: true }).items[0]).toMatchObject({ preview: true, lane: "edu", when: "Jan to Apr 2027" });
    expect(build({ tasks: [wys], preview: false }).items[0].preview).toBe(false);
  });

  it("names Navy reports by grade", () => {
    expect(build({ profile: { branch: "Navy", rank: "PO1", component: null } }).reportWord).toBe("EVAL");
  });
});

describe("layout", () => {
  const model = build({
    tasks: [
      task("a", { days_before_event: 400, short: "Short" }),
      task("b", { days_before_event: 399, short: "Another label" }),
      task("c", { days_before_event: 398, short: "Third label" }),
      task("d", { days_before_event: 397, short: "Fourth label" }),
    ],
  });

  it("covers today through EAS, and a year view of 12 months", () => {
    const all = axisFor(model, "all");
    expect(new Date(all.start).toISOString().slice(0, 10)).toBe("2026-06-01");
    expect(new Date(all.end).toISOString().slice(0, 10)).toBe("2030-07-01");
    const year = axisFor(model, "year");
    expect(new Date(year.start).toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(new Date(year.end).toISOString().slice(0, 10)).toBe("2027-12-01");
    const quarter = axisFor(model, "quarter");
    expect(new Date(quarter.start).toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(new Date(quarter.end).toISOString().slice(0, 10)).toBe("2027-03-01");
  });

  it("stacks close items in tracks, and never draws a label or mark over another", () => {
    const axis = axisFor(model, "all");
    const tap = model.items.filter((item) => item.lane === "tap");
    const { placed, tracks } = placeLane(tap, axis, 1000, 3);
    expect(tracks).toBe(3);
    expect(placed.map((p) => p.track)).toEqual([0, 1, 2]);
    // A day apart on a four-year axis, the fourth diamond touches the third, so
    // once the lane is full they become one marker that lists both.
    expect(placed[2].short).toBe("2 items");
    expect(placed[2].children?.map((c) => c.title)).toEqual(["c", "d"]);
    expectNoOverlap(placed, 1000);
  });

  it("grows a track rather than draw a mark over a mark, past the limit if it must", () => {
    const crowded = build({
      ctx: { easDate: "2027-09-01", planStart },
      tasks: Array.from({ length: 6 }, (_, i) => task(`w${i}`, { days_before_event: 200, window_days: 60, short: `Window ${i}` })),
    });
    const axis = axisFor(crowded, "year");
    const { placed, tracks } = placeLane(crowded.items.filter((item) => item.lane === "tap"), axis, 360, 2);
    expect(tracks).toBe(6);
    expectNoOverlap(placed, 360);
  });

  it("keeps a crowded phone lane readable in every view", () => {
    const busy = build({
      ctx: { easDate: "2027-09-01", planStart },
      tasks: Array.from({ length: 24 }, (_, i) => task(`m${i}`, { days_before_event: 200 - i * 7, short: `Milestone number ${i}` })),
    });
    for (const view of ["quarter", "year", "all"] as const) {
      const { placed } = placeLane(busy.items.filter((item) => item.lane === "tap"), axisFor(busy, view), 330, 2);
      expectNoOverlap(placed, 330);
    }
  });

  it("draws even a few-day window wide enough to tap, inside the axis and clear of its neighbors", () => {
    const short = build({
      ctx: { easDate: "2027-09-01", planStart },
      tasks: [
        ...Array.from({ length: 4 }, (_, i) => task(`s${i}`, { days_before_event: 200 - i * 5, window_days: 3, short: `Short ${i}` })),
        task("last", { days_before_event: 1, window_days: 2, short: "Last" }),
      ],
    });
    for (const view of ["quarter", "year", "all"] as const) {
      const px = 330;
      const { placed } = placeLane(short.items.filter((item) => item.lane === "tap"), axisFor(short, view), px, 2);
      const bars = placed.filter((item) => item.end !== null);
      expect(bars.length).toBeGreaterThan(0);
      for (const bar of bars) {
        expect((bar.width / 100) * px).toBeGreaterThanOrEqual(MIN_BAR_PX - 0.001);
        expect(bar.left).toBeGreaterThanOrEqual(0);
        expect(bar.left + bar.width).toBeLessThanOrEqual(100.0001);
      }
      expectNoOverlap(placed, px);
    }
  });

  it("labels quarters on the whole plan and months on the year view", () => {
    const all = axisTicks(axisFor(model, "all"), "all");
    expect(all.slice(0, 4).map((t) => t.label)).toEqual(["Jul", "Oct", "2027", "Apr"]);
    const year = axisTicks(axisFor(model, "year"), "year");
    expect(year.map((t) => t.label)).toEqual(["Dec 2026", "Jan 2027", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"]);
    expect(axisTicks(axisFor(model, "quarter"), "quarter", true).map((t) => t.label)).toEqual(["Dec 2026", "Jan 2027", "Feb"]);
  });
});

describe("earlier marker", () => {
  const model = build({
    ctx: { easDate: "2027-01-31", planStart },
    tasks: [
      task("old-open", { days_before_event: 120 }),
      task("old-done", { days_before_event: 110 }),
      task("now", { days_before_event: 30 }),
    ],
    completedIds: new Set(["old-done"]),
  });
  const axis = axisFor(model, "quarter");
  const tap = model.items.filter((item) => item.lane === "tap");

  it("gathers open items from before the view into one marker at its left edge", () => {
    const marker = earlierMarker(tap, axis, (item) => item.status !== "done");
    expect(marker?.short).toBe("1 earlier");
    expect(marker?.start).toBe(axis.start);
    expect(marker?.children?.map((c) => c.title)).toEqual(["old-open"]);
    expect(marker?.when).toBe("Before Dec 2026");
  });

  it("shows nothing when everything earlier is done, or nothing is earlier", () => {
    expect(earlierMarker(tap, axis, () => false)).toBeNull();
    expect(earlierMarker(tap, axisFor(model, "all"), (item) => item.status !== "done")).toBeNull();
  });
});

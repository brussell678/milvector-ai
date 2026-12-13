// "More on this" on each plan step (lib/knowledge/plan-links.ts): every name
// still finds its article, link or document, a step with nothing about it
// shows nothing, and a step never repeats what it already offers.

import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readText } from "@/lib/read-text";
import { ARTICLE_REWRITES } from "@/lib/knowledge/articles";
import { PLAN_KNOWLEDGE, moreOnThis, type KnowledgeIndex } from "@/lib/knowledge/plan-links";
import { buildPlan } from "@/lib/plan-teep";
import { getLibraryLinkFallbacks, getTransitionTaskFallbacks, mergeDashboardTasks, mergeLibraryLinks } from "@/lib/transition-data";
import type { DashboardTask } from "@/components/dashboard/types";

// The articles as the database holds them: the four rewrites (0055) and the
// FITREP article (0048), with made-up ids.
const fitrepArticle = /select '(How My Plan dates your FITREPs and EVALs)'/.exec(readText("supabase/migrations/0048_plan_teep.sql"))![1];
const articles = [...ARTICLE_REWRITES.map((a) => a.title), fitrepArticle].map((title, i) => ({ id: `a${i}`, title }));

// The two links from the first setup (0008) have no external id.
const setupLinks = [...readText("supabase/migrations/0008_milvector_phase3_resources.sql").matchAll(/\('([^']+)', '[^']*', '[^']*', '(https:[^']+)'\)/g)].map(
  (m, i) => ({ id: `s${i}`, external_id: null, title: m[1], description: null, category: "", url: m[2] }),
);

async function realIndex(): Promise<KnowledgeIndex> {
  return { articles, links: mergeLibraryLinks(setupLinks, await getLibraryLinkFallbacks()), docs: readdirSync("docs/public") };
}

describe("More on this", () => {
  it("names only steps on the plan, and every name finds what it means", async () => {
    const plan = (await getTransitionTaskFallbacks()).filter((t) => !t.hidden).map((t) => t.external_id);
    expect(Object.keys(PLAN_KNOWLEDGE).filter((id) => !plan.includes(id))).toEqual([]);

    const index = await realIndex();
    for (const [id, entry] of Object.entries(PLAN_KNOWLEDGE)) {
      const more = moreOnThis(id, index);
      const wanted = (entry.articles?.length ?? 0) + (entry.links?.length ?? 0);
      expect(more.filter((m) => m.kind !== "doc").length, `${id}: an article or link no longer resolves`).toBe(wanted);
      for (const prefix of entry.docs ?? []) expect(index.docs.some((d) => d.startsWith(prefix)), `${id}: no document starts "${prefix}"`).toBe(true);
      expect(more.length, `${id}: names nothing`).toBeGreaterThan(0);
    }
  });

  it("opens an article on the Knowledge Base, a link on its site, and a document from MilVector", async () => {
    const more = moreOnThis("mv-0014", await realIndex());
    expect(more[0]).toEqual({ label: "VA benefits: what to do while you are still in", href: "/app/knowledge-base#article-a2", kind: "article" });
    expect(more.slice(1).map((m) => m.href)).toEqual([
      "https://www.va.gov/disability/how-to-file-claim/when-to-file/pre-discharge-claim/",
      "https://www.va.gov/get-help-from-accredited-representative/",
      "https://www.ecfr.gov/current/title-38/chapter-I/part-4",
    ]);
    const ceremony = moreOnThis("mv-0093", await realIndex());
    expect(ceremony).toEqual([{ label: "Retirement Ceremony LOI Encl 3 Band Request", href: "/api/public-docs/3d%20-%20Retirement%20Ceremony%20LOI%20Encl%203_Band%20Request.pdf", kind: "doc" }]);
  });

  it("shows nothing for a step with nothing written about it, and never a whole topic", async () => {
    const index = await realIndex();
    expect(moreOnThis("mv-0052", index)).toEqual([]);
    expect(moreOnThis(null, index)).toEqual([]);
    for (const id of Object.keys(PLAN_KNOWLEDGE)) for (const m of moreOnThis(id, index)) expect(m.href).not.toContain("#topic-");
  });

  it("leaves out what no longer resolves, rather than a dead link", () => {
    expect(moreOnThis("mv-0014", { articles: [], links: [], docs: [] })).toEqual([]);
    const removed = { external_id: "link-0016", title: "Gone", url: "" };
    expect(moreOnThis("mv-0014", { articles: [], links: [removed], docs: [] })).toEqual([]);
  });

  it("does not repeat the step's own button or source", async () => {
    const all = mergeDashboardTasks([] as DashboardTask[], await getTransitionTaskFallbacks());
    const tasks = all.filter((t) => ["mv-0036", "mv-0009"].includes(t.external_id ?? ""));
    const plan = (knowledge?: KnowledgeIndex) =>
      buildPlan({
        tasks,
        completedIds: new Set(),
        ctx: { easDate: "2027-06-01", planStart: new Date("2026-12-08T00:00:00Z") },
        reports: [],
        profile: { branch: "USMC", rank: "SSgt", component: "ACTIVE" },
        preview: false,
        knowledge,
        now: new Date("2026-12-08T15:00:00Z"),
      });
    const model = plan(await realIndex());
    const items = [...model.items, ...model.undated];
    const obi = items.find((i) => i.id.endsWith("mv-0036"))!;
    // The checklist shows under "More on this" because the OBI step has no button for it.
    expect(obi.more?.map((m) => m.kind)).toEqual(["article", "doc"]);
    const request = items.find((i) => i.id.endsWith("mv-0009"))!;
    expect(request.action?.href).toBe("/app/tools/appendix-j");
    expect(request.more?.map((m) => m.kind)).toEqual(["link", "doc", "doc"]);

    // Had the checklist been the OBI step's button, it would not show twice.
    const checklist = obi.more!.find((m) => m.kind === "doc")!.href;
    expect(moreOnThis("mv-0036", await realIndex(), [checklist]).map((m) => m.kind)).toEqual(["article"]);

    const without = plan();
    expect([...without.items, ...without.undated].every((i) => (i.more ?? []).length === 0)).toBe(true);
  });
});

// The Knowledge Base review (docs/content-review/knowledge-base.md): these
// tests hold the topics, the articles, the curated links and migration 0055 to
// the sheet, and check that everything MilVector has sits in one topic.

import { readdirSync } from "node:fs";
import { readText } from "@/lib/read-text";
import { describe, expect, it } from "vitest";
import { ARTICLE_REWRITES } from "@/lib/knowledge/articles";
import { groupByTopic } from "@/lib/knowledge/load";
import { TOPICS, topicForArticle, topicForDoc, topicForLink, topicForPlanItem, topicHref } from "@/lib/knowledge/topics";
import { getLibraryLinkFallbacks, getTransitionTaskFallbacks, mergeDashboardTasks, mergeLibraryLinks } from "@/lib/transition-data";
import { toolTitleFor } from "@/lib/tools/registry";
import type { DashboardTask } from "@/components/dashboard/types";

const sheet = readText("docs/content-review/knowledge-base.md");
const migration = readText("supabase/migrations/0055_knowledge_base.sql");
const curated = JSON.parse(readText("data/milvector_library_links.json")) as {
  curation?: string;
  links: { external_id: string; title: string; category: string; url: string | null; removed?: string }[];
};
const docs = readdirSync("docs/public");

describe("Knowledge Base topics", () => {
  it("put every plan step the plan shows in exactly one topic", async () => {
    const plan = (await getTransitionTaskFallbacks()).filter((t) => !t.hidden);
    const listed = TOPICS.flatMap((t) => t.plan);
    expect(new Set(listed).size).toBe(listed.length);
    expect(plan.filter((t) => !listed.includes(t.external_id)).map((t) => t.external_id)).toEqual([]);
    expect(listed.filter((id) => !plan.some((t) => t.external_id === id))).toEqual([]);
  });

  it("put every link and every shared document in a topic", () => {
    expect(curated.links.filter((l) => !l.removed && !topicForLink(l)).map((l) => l.external_id)).toEqual([]);
    expect(docs.filter((name) => !topicForDoc(name))).toEqual([]);
    // The two links from the first setup that stay, by their categories.
    expect(topicForLink({ category: "Education" })?.id).toBe("education");
    expect(topicForLink({ category: "Employment" })?.id).toBe("jobs");
    // A single link moved to another topic wins over its category.
    expect(topicForLink({ external_id: "link-0025", category: "Transition Planning" })?.id).toBe("jobs");
  });

  it("name only tools that exist, and give every article a topic", () => {
    for (const t of TOPICS) for (const href of t.tools) expect(toolTitleFor(href), href).not.toBeNull();
    expect(topicForArticle("VA Benefits").id).toBe("va");
    expect(topicForArticle("SkillBridge").id).toBe("skillbridge");
    expect(topicForArticle("Something new").id).toBe("transition");
  });

  it("list each plan step under its topic, but never send a step to a whole topic", async () => {
    // A step's "More on this" names what fits that step (lib/knowledge/plan-links.ts).
    // A link to the whole topic made members hunt for something that might not be there.
    const tasks = mergeDashboardTasks([] as (DashboardTask & { hidden?: boolean | null })[], await getTransitionTaskFallbacks());
    expect(tasks.filter((t) => (t.knowledge_article ?? "").includes("#topic-")).map((t) => t.external_id)).toEqual([]);
    expect(topicHref("request")).toBe("/app/knowledge-base#topic-request");
    expect(topicForPlanItem("mv-0084")?.id).toBe("pay");
  });

  it("group what MilVector has, and leave out what the plan hides", () => {
    const views = groupByTopic({
      articles: [{ id: "a1", title: "T", category: "VA Benefits", content: "x" }],
      links: [
        { id: "1", external_id: "link-0015", title: "38 CFR", description: null, category: "VA Reference", url: "https://www.ecfr.gov/" },
        { id: "2", external_id: null, title: "No address", description: null, category: "VA Reference", url: "" },
      ],
      docs: ["0 - Appendix J Fillable Form.pdf"],
      plan: [
        { external_id: "mv-0014", title: "Complete your BDD claim" },
        { external_id: "mv-0086", title: "Hidden", hidden: true },
      ],
    });
    const va = views.find((v) => v.id === "va")!;
    expect(va.articles.map((a) => a.id)).toEqual(["a1"]);
    expect(va.links.map((l) => l.title)).toEqual(["38 CFR"]);
    expect(va.planItems).toEqual([{ id: "mv-0014", title: "Complete your BDD claim" }]);
    const request = views.find((v) => v.id === "request")!;
    expect(request.links).toEqual([{ key: "doc:0 - Appendix J Fillable Form.pdf", title: "Appendix J Fillable Form", url: "/api/public-docs/0%20-%20Appendix%20J%20Fillable%20Form.pdf", kind: "doc" }]);
  });
});

describe("the curated links", () => {
  it("are marked hand-curated, so the workbook script will not overwrite them", () => {
    expect(curated.curation).toMatch(/Hand-curated/);
    expect(readText("scripts/build-transition-data.mjs")).toContain("milvector_library_links.json is hand-curated");
  });

  it("win over the database: fixed titles and addresses, removed links dropped", async () => {
    const rows = [
      { id: "r1", external_id: "link-0015", title: "38 CFR - VA Rating Scale", description: null, category: "VA Reference", url: "https://www.benefits.va.gov/WARMS/bookc.asp" },
      { id: "r2", external_id: "link-0003", title: "eBenefits", description: null, category: "Registration", url: "https://eauth.va.gov/" },
      { id: "r3", external_id: null, title: "VA Benefits Portal", description: null, category: "VA Benefits", url: "https://www.va.gov/" },
      { id: "r4", external_id: null, title: "ClearanceJobs", description: null, category: "Employment", url: "https://www.clearancejobs.com/" },
    ];
    const merged = mergeLibraryLinks(rows, await getLibraryLinkFallbacks());
    const cfr = merged.find((l) => l.external_id === "link-0015")!;
    expect(cfr).toMatchObject({ id: "r1", title: "38 CFR Part 4: the VA rating schedule", url: "https://www.ecfr.gov/current/title-38/chapter-I/part-4" });
    expect(merged.some((l) => l.external_id === "link-0003")).toBe(false);
    expect(merged.some((l) => l.title === "VA Benefits Portal")).toBe(false);
    expect(merged.some((l) => l.title === "ClearanceJobs")).toBe(true);
    // Every curated link that is not removed shows, even with an empty database.
    const fromFile = mergeLibraryLinks([] as typeof rows, await getLibraryLinkFallbacks());
    expect(fromFile).toHaveLength(curated.links.filter((l) => !l.removed).length);
    expect(fromFile.every((l) => /^https:\/\//.test(l.url))).toBe(true);
  });

  it("never point at the dead or retired addresses the review found", () => {
    const urls = curated.links.filter((l) => !l.removed).map((l) => l.url ?? "");
    for (const dead of ["manpower.usmc.mil", "ebenefits", "dvidshub.net", "libguides.com", "WARMS", "error.vba.va.gov", "militarydisabilitymadeeasy", "calculators.navymutual.org", "https://mil2fedjobs/", "federalgovernmentjobs.us"]) {
      expect(urls.filter((u) => u.includes(dead)), dead).toEqual([]);
    }
  });
});

describe("the review sheet and migration 0055", () => {
  it("has every topic intro, word for word", () => {
    for (const t of TOPICS) expect(sheet, t.id).toContain(`**Intro:** ${t.intro}`);
  });

  it("has the four articles, in the sheet and the migration", () => {
    for (const a of ARTICLE_REWRITES) {
      for (const para of a.content.split("\n\n")) expect(sheet, a.title).toContain(`> ${para}`);
      expect(migration).toContain(`content = $kb$${a.content}$kb$`);
      expect(migration).toContain(`where title in ('${a.was.replace(/'/g, "''")}', '${a.title.replace(/'/g, "''")}');`);
      expect(topicForArticle(a.category).articleCategories).toContain(a.category);
    }
  });

  it("has every link fix, and the migration makes the same ones", () => {
    for (const l of curated.links) {
      expect(sheet, l.external_id).toContain(`- **${l.external_id}** `);
      if (l.removed) {
        expect(migration).toContain(`-- ${l.external_id}: ${l.removed}`);
      } else {
        expect(sheet, l.external_id).toMatch(new RegExp(`- \\*\\*${l.external_id}\\*\\* .*Fix: (keep|retitle "${l.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}")`));
        if (l.external_id.startsWith("link-")) expect(migration).toContain(`set title = '${l.title.replace(/'/g, "''")}', category = '${l.category}', url = '${l.url}' where external_id = '${l.external_id}';`);
      }
    }
  });

  it("has no em or en dashes in anything a member reads", () => {
    expect(sheet).not.toMatch(/[—–]/);
    for (const t of TOPICS) expect(t.intro + t.title).not.toMatch(/[—–]/);
    for (const a of ARTICLE_REWRITES) expect(a.title + a.content).not.toMatch(/[—–]/);
    for (const l of curated.links) expect(l.title).not.toMatch(/[—–]/);
  });
});

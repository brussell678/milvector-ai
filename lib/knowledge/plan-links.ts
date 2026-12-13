// What a plan step links to under "More on this": the Knowledge Base articles,
// links and documents written about that step, picked by hand. A step with
// nothing here shows nothing, so a member is never sent to a whole topic to
// hunt for something that may not be there.
//
// articles: Knowledge Base article titles. links: library link external ids,
// or a title for the two links from the first setup that have none. docs: the
// start of a file name in docs/public.
// lib/knowledge/plan-links.test.ts checks every name here still finds its
// article, link or document, and every step id is on the plan.

import { publicDocTitle, publicDocUrl } from "@/lib/public-doc-names";

export type PlanKnowledge = { articles?: string[]; links?: string[]; docs?: string[] };

const TIMED = "How your plan is timed";
const MOS = "How to translate your MOS into civilian language";
const VA = "VA benefits: what to do while you are still in";
const SKILLBRIDGE = "Planning for SkillBridge";
const REPORTS = "How My Plan dates your FITREPs and EVALs";
const GI_BILL = "GI Bill Comparison Tool";

export const PLAN_KNOWLEDGE: Record<string, PlanKnowledge> = {
  // While you serve
  "mv-wys-01": { articles: [REPORTS] },
  "mv-wys-02": { articles: [MOS], links: ["link-0029", "link-0030", "link-0037"] },
  "mv-wys-03": { articles: [MOS] },
  "mv-wys-06": { articles: [MOS] },

  // Service record and admin
  "mv-0001": { articles: [TIMED], links: ["link-0005", "link-0007"] },
  "mv-0009": { links: ["link-0011"], docs: ["0 - Request outside 6-18 Month Retirement AA Form", "0 - Request outside 6-18 Month Retirement Endorsement"] },
  "mv-0031": { links: ["link-0021"] },
  "mv-0032": { articles: [VA], links: ["link-0001", "link-0002"] },
  "mv-0034": { articles: [TIMED], links: ["link-0007"] },
  "mv-0035": { links: ["link-0007"] },
  "mv-0036": { articles: [TIMED], docs: ["1d "] },
  "mv-0046": { articles: [TIMED] },
  "mv-0047": { articles: [TIMED] },

  // Medical and VA
  "mv-0014": { articles: [VA], links: ["link-0016", "link-0018", "link-0015"] },
  "mv-0033": { links: ["link-0019"] },
  "mv-0044": { articles: [VA] },
  "mv-0111": { articles: [VA] },

  // Health coverage after EAS
  "mv-0038": { links: ["link-0012"] },
  "mv-0039": { links: ["link-0013"] },
  "mv-0040": { links: ["link-0012"] },
  "mv-0042": { links: ["link-0012", "link-0013"] },

  // SkillBridge
  "mv-0057": { articles: [SKILLBRIDGE], links: ["link-0026", "link-0027"] },
  "mv-0058": { articles: [SKILLBRIDGE], links: ["link-0027", "link-0028"] },
  "mv-0059": { articles: [SKILLBRIDGE], links: ["link-0026"] },
  "mv-0060": { articles: [SKILLBRIDGE], links: ["link-0027"] },
  "mv-0061": { articles: [SKILLBRIDGE] },

  // Career
  "mv-0062": { articles: [MOS] },
  "mv-0064": { links: ["link-0020", "link-0022"] },
  "mv-0066": { links: ["link-0038"] },
  "mv-0067": { articles: [MOS] },
  "mv-0068": { links: ["link-0021"] },
  "mv-0069": { articles: [MOS], links: ["link-0029", "link-0030", "link-0037", "link-0040", "link-0031", "link-0032", "link-0033", "ClearanceJobs"] },
  "mv-0071": { links: ["link-0039"] },
  "mv-0072": { links: ["link-0042"] },
  "mv-0073": { links: ["link-0042", "link-0043"] },
  "mv-0074": { links: ["link-0036"] },
  "mv-0076": { links: ["link-0031", "link-0032", "link-0033"] },
  "mv-0077": { links: ["link-0025"] },

  // Money and legal
  "mv-0084": { links: ["link-0044", "link-0024"] },
  "mv-0112": { links: ["link-0022"] },

  // Ceremony
  "mv-0085": { docs: ["2a ", "2c "] },
  "mv-0087": { docs: ["3a "] },
  "mv-0088": { docs: ["7 "] },
  "mv-0090": { docs: ["3c ", "8b "] },
  "mv-0091": { docs: ["3e "] },
  "mv-0092": { docs: ["5 "] },
  "mv-0093": { docs: ["3d "] },
  "mv-0094": { links: ["link-0011"] },
  "mv-0095": { docs: ["6 "] },
  "mv-0096": { docs: ["3b ", "3a ", "8a "] },
  "mv-0097": { docs: ["4 "] },

  // After EAS
  "mv-0103": { links: ["link-0001"] },
  "mv-0107": { links: [GI_BILL] },
  "mv-0108": { links: [GI_BILL] },
  "mv-0114": { links: ["link-0017", "link-0023"] },
};

export type MoreLink = { label: string; href: string; kind: "article" | "link" | "doc" };

/** What the plan needs to turn the names above into addresses. */
export type KnowledgeIndex = {
  articles: { id: string; title: string }[];
  links: { external_id: string | null; title: string; url: string }[];
  docs: string[];
};

const norm = (s: string) => s.trim().toLowerCase();

/**
 * "More on this" for one plan step, in the order above: articles, then links,
 * then documents. Anything that no longer resolves is left out, and so is
 * anything the step already offers as its source or its main button.
 */
export function moreOnThis(externalId: string | null | undefined, index: KnowledgeIndex, already: Iterable<string> = []): MoreLink[] {
  const entry = externalId ? PLAN_KNOWLEDGE[externalId] : undefined;
  if (!entry) return [];
  const seen = new Set(already);
  const out: MoreLink[] = [];
  const add = (link: MoreLink) => {
    if (seen.has(link.href)) return;
    seen.add(link.href);
    out.push(link);
  };

  for (const title of entry.articles ?? []) {
    const article = index.articles.find((a) => norm(a.title) === norm(title));
    if (article) add({ label: article.title, href: `/app/knowledge-base#article-${article.id}`, kind: "article" });
  }
  for (const ref of entry.links ?? []) {
    const link = index.links.find((l) => l.external_id === ref) ?? index.links.find((l) => norm(l.title) === norm(ref));
    if (link && /^https?:\/\//.test(link.url)) add({ label: link.title, href: link.url, kind: "link" });
  }
  for (const prefix of entry.docs ?? []) {
    for (const name of index.docs.filter((d) => d.startsWith(prefix))) {
      add({ label: publicDocTitle(name), href: publicDocUrl(name), kind: "doc" });
    }
  }
  return out;
}

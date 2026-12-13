import type { SupabaseClient } from "@supabase/supabase-js";
import { getPublicDocs, publicDocTitle, publicDocUrl } from "@/lib/public-docs";
import { getLibraryLinkFallbacks, getTransitionTaskFallbacks, mergeLibraryLinks } from "@/lib/transition-data";
import { TOPICS, topicForArticle, topicForDoc, topicForLink, type Topic, type TopicId } from "@/lib/knowledge/topics";
import type { KnowledgeIndex } from "@/lib/knowledge/plan-links";

// Everything the Knowledge Base shows, by topic. A failed lookup leaves a
// topic with less in it, never an error.

export type KnowledgeArticle = { id: string; title: string; category: string; content: string };
export type TopicLink = { key: string; title: string; url: string; kind: "link" | "doc" };
export type TopicPlanItem = { id: string; title: string };

export type TopicView = Topic & {
  articles: KnowledgeArticle[];
  links: TopicLink[];
  /** The topic's plan items that the plan shows. */
  planItems: TopicPlanItem[];
};

type LinkRow = { id: string; external_id: string | null; title: string; description: string | null; category: string; url: string };

/** Groups what MilVector has into its topics. Pure, so it is tested without a database. */
export function groupByTopic(args: {
  articles: KnowledgeArticle[];
  links: LinkRow[];
  docs: string[];
  plan: { external_id: string; title: string; hidden?: boolean | null }[];
}): TopicView[] {
  const views = new Map<TopicId, TopicView>(TOPICS.map((t) => [t.id, { ...t, articles: [], links: [], planItems: [] }]));
  for (const article of args.articles) views.get(topicForArticle(article.category).id)!.articles.push(article);
  for (const link of args.links) {
    const topic = topicForLink(link);
    if (topic && /^https?:\/\//.test(link.url)) views.get(topic.id)!.links.push({ key: `link:${link.id}`, title: link.title, url: link.url, kind: "link" });
  }
  for (const name of args.docs) {
    const topic = topicForDoc(name);
    if (topic) views.get(topic.id)!.links.push({ key: `doc:${name}`, title: publicDocTitle(name), url: publicDocUrl(name), kind: "doc" });
  }
  const byId = new Map(args.plan.filter((t) => !t.hidden).map((t) => [t.external_id, t]));
  for (const view of views.values()) view.planItems = view.plan.flatMap((id) => (byId.has(id) ? [{ id, title: byId.get(id)!.title }] : []));
  return [...views.values()];
}

export async function loadKnowledge(supabase: SupabaseClient): Promise<TopicView[]> {
  const [articlesRes, linksRes, curatedLinks, docs, plan] = await Promise.all([
    supabase.from("knowledge_articles").select("id,title,category,content").order("created_at", { ascending: true }),
    supabase.from("library_links").select("id,external_id,title,description,category,url"),
    getLibraryLinkFallbacks(),
    getPublicDocs(),
    getTransitionTaskFallbacks(),
  ]);
  return groupByTopic({
    articles: (articlesRes.data ?? []) as KnowledgeArticle[],
    links: mergeLibraryLinks((linksRes.data ?? []) as LinkRow[], curatedLinks),
    docs: docs.map((d) => d.name),
    plan: plan.map((t) => ({ external_id: t.external_id, title: t.title, hidden: t.hidden })),
  });
}

/** What My Plan needs for "More on this" on each step (lib/knowledge/plan-links.ts). */
export async function loadKnowledgeIndex(supabase: SupabaseClient): Promise<KnowledgeIndex> {
  const [articlesRes, linksRes, curatedLinks, docs] = await Promise.all([
    supabase.from("knowledge_articles").select("id,title"),
    supabase.from("library_links").select("id,external_id,title,description,category,url"),
    getLibraryLinkFallbacks(),
    getPublicDocs(),
  ]);
  return {
    articles: (articlesRes.data ?? []) as { id: string; title: string }[],
    links: mergeLibraryLinks((linksRes.data ?? []) as LinkRow[], curatedLinks),
    docs: docs.map((d) => d.name),
  };
}

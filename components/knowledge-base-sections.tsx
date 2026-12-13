import Link from "next/link";
import { ChevronDown, ExternalLink, FileText, ListChecks } from "lucide-react";
import { OpenLinkedArticle } from "@/components/open-linked-article";
import { toolIcon } from "@/components/tools/tool-icons";
import type { TopicView } from "@/lib/knowledge/load";
import { toolTitleFor } from "@/lib/tools/registry";

// The Knowledge Base by topic (lib/knowledge/topics.ts). Each topic shows its
// intro, the MilVector tools for it, its articles, the plan items it covers,
// and its links and documents, which also stay in My Files. A topic with
// nothing in it yet is left out.

function summarize(content: string) {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  const firstSentence = normalized.match(/^.*?[.!?](?:\s|$)/)?.[0]?.trim();
  return firstSentence && firstSentence.length >= 40 ? firstSentence : normalized;
}

const hasContent = (t: TopicView) => t.articles.length > 0 || t.links.length > 0 || t.planItems.length > 0 || t.tools.length > 0;

export function KnowledgeBaseSections({ topics }: { topics: TopicView[] }) {
  const shown = topics.filter(hasContent);
  const articles = shown.reduce((n, t) => n + t.articles.length, 0);
  const links = shown.reduce((n, t) => n + t.links.length, 0);

  return (
    <>
      <OpenLinkedArticle />
      <section className="section-card">
        <p className="section-description !mt-0">
          {shown.length} topics, {articles} article{articles === 1 ? "" : "s"}, and {links} links and documents. Each topic also shows the MilVector tools and the steps on your plan that go with it.
        </p>
        <nav aria-label="Topics" className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {shown.map((topic) => (
            <a key={topic.id} href={`#topic-${topic.id}`} className="btn btn-secondary shrink-0 !py-1.5 text-sm">
              {topic.title}
            </a>
          ))}
        </nav>
      </section>

      {shown.map((topic) => (
        <section key={topic.id} id={`topic-${topic.id}`} className="section-card scroll-mt-28 space-y-4" aria-labelledby={`topic-${topic.id}-title`}>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`topic-${topic.id}-title`} className="section-title">
                {topic.title}
              </h2>
              {topic.retireOnly && <span className="tool-badge tool-badge-neutral">For Marines retiring</span>}
            </div>
            <p className="section-description">{topic.intro}</p>
          </div>

          {topic.tools.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {topic.tools.map((href) => {
                const Icon = toolIcon(href);
                return (
                  <Link key={href} href={href} className="btn btn-secondary !min-h-9 !px-3 !py-1 text-sm">
                    <Icon size={15} aria-hidden="true" />
                    {toolTitleFor(href) ?? "Open the tool"}
                  </Link>
                );
              })}
            </div>
          )}

          {topic.articles.length > 0 && (
            <div className="grid gap-3 lg:grid-cols-2">
              {topic.articles.map((article) => (
                <details key={article.id} id={`article-${article.id}`} className="subtle-panel scroll-mt-28 p-4">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-semibold leading-snug">{article.title}</p>
                      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{summarize(article.content)}</p>
                    </div>
                    <ChevronDown size={16} className="details-chevron mt-1 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                  </summary>
                  <p className="mt-4 whitespace-pre-line border-t border-[var(--line)] pt-4 text-base leading-7">{article.content}</p>
                </details>
              ))}
            </div>
          )}

          {topic.planItems.length > 0 && (
            <details className="subtle-panel p-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <ListChecks size={16} className="text-[var(--accent)]" aria-hidden="true" />
                  On your plan ({topic.planItems.length})
                </span>
                <ChevronDown size={16} className="details-chevron shrink-0 text-[var(--muted)]" aria-hidden="true" />
              </summary>
              <ul className="mt-3 space-y-1.5 border-t border-[var(--line)] pt-3 text-sm">
                {topic.planItems.map((item) => (
                  <li key={item.id}>{item.title}</li>
                ))}
              </ul>
              <Link href="/app/timeline" className="mt-3 inline-block text-sm font-semibold text-[var(--accent)] underline underline-offset-2">
                Open My Plan
              </Link>
            </details>
          )}

          {topic.links.length > 0 && (
            <details className="subtle-panel p-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <ExternalLink size={16} className="text-[var(--accent)]" aria-hidden="true" />
                  Links and documents ({topic.links.length})
                </span>
                <ChevronDown size={16} className="details-chevron shrink-0 text-[var(--muted)]" aria-hidden="true" />
              </summary>
              <ul className="mt-3 space-y-2 border-t border-[var(--line)] pt-3 text-sm">
                {topic.links.map((link) => (
                  <li key={link.key} className="flex items-start gap-2">
                    {link.kind === "doc" ? <FileText size={15} className="mt-0.5 shrink-0 text-[var(--muted)]" aria-hidden="true" /> : <ExternalLink size={15} className="mt-0.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />}
                    <a href={link.url} className="min-w-0 break-words font-medium text-[var(--accent)] underline underline-offset-2" {...(link.kind === "link" ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                      {link.title}
                    </a>
                  </li>
                ))}
              </ul>
              <Link href={topic.links.some((l) => l.kind === "link") ? "/app/library#links" : "/app/library#public-documents"} className="mt-3 inline-block text-sm font-semibold text-[var(--accent)] underline underline-offset-2">
                All links and documents in My Files
              </Link>
            </details>
          )}
        </section>
      ))}
    </>
  );
}

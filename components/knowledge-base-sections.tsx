import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { OpenLinkedArticle } from "@/components/open-linked-article";

type Article = {
  id: string;
  title: string;
  category: string;
  content: string;
};

const categories = [
  "Transition Planning",
  "Military to Civilian Translation",
  "VA Benefits",
  "Education",
  "Employment",
  "Entrepreneurship",
] as const;

const categoryActions: Record<string, { label: string; href: string; detail: string }> = {
  "Transition Planning": {
    label: "Open My Plan",
    href: "/app/timeline",
    detail: "Use My Plan to connect guidance to milestones and current phase work.",
  },
  "Military to Civilian Translation": {
    label: "Open AI Tools",
    href: "/app/tools",
    detail: "Use translation and resume tools to turn guidance into concrete outputs.",
  },
  "VA Benefits": {
    label: "Open My Files",
    href: "/app/library",
    detail: "Keep benefit references and supporting documents close to your workflow.",
  },
  Education: {
    label: "Open My Files",
    href: "/app/library",
    detail: "Review documents and vetted links while building your plan.",
  },
  Employment: {
    label: "Open AI Tools",
    href: "/app/tools",
    detail: "Move from job analysis into targeted resume and interview prep workflows.",
  },
  Entrepreneurship: {
    label: "Open My Files",
    href: "/app/library",
    detail: "Use the library as your staging area for research and reference material.",
  },
};

function summarize(content: string) {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (!normalized) return "";

  const firstSentence = normalized.match(/^.*?[.!?](?:\s|$)/)?.[0]?.trim();
  return firstSentence && firstSentence.length >= 40 ? firstSentence : normalized;
}

function categoryId(category: string) {
  return category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export function KnowledgeBaseSections({ articles }: { articles: Article[] }) {
  const totalArticles = articles.length;

  return (
    <>
      <OpenLinkedArticle />
      <section className="section-card">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="section-kicker">FIELD GUIDE</p>
            <h2 className="section-title mt-1">Field Manual</h2>
            <p className="section-description">
              Use the category cards below like a quick-reference manual: scan the summary, expand the article, then move directly into the related workflow.
            </p>
          </div>
          <div className="subtle-panel shrink-0 px-4 py-3 text-sm text-[var(--muted)]">
            <p className="font-semibold text-[var(--foreground)]">{totalArticles} articles</p>
            <p className="mt-0.5">{categories.length} categories</p>
          </div>
        </div>
        <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {categories.map((category) => (
            <a key={category} href={`#${categoryId(category)}`} className="btn btn-secondary shrink-0 !py-1.5 text-sm">
              {category}
            </a>
          ))}
        </div>
      </section>

      {categories.map((category) => {
        const group = articles.filter((article) => article.category === category);
        const action = categoryActions[category];

        return (
          <section
            key={category}
            id={categoryId(category)}
            className="section-card scroll-mt-28"
          >
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <h2 className="section-title">{category}</h2>
                <p className="section-description">
                  {group.length === 0
                    ? "This category is ready for more field-manual content."
                    : `${group.length} article${group.length === 1 ? "" : "s"} in this category.`}
                </p>
              </div>
              <Link
                href={action.href}
                className="subtle-panel card-hover block shrink-0 px-4 py-3 text-sm text-[var(--muted)] md:max-w-sm"
              >
                <p className="font-semibold text-[var(--accent)]">{action.label} →</p>
                <p className="mt-1">{action.detail}</p>
              </Link>
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              {group.length === 0 && (
                <article className="subtle-panel p-4 lg:col-span-2">
                  <p className="text-sm text-[var(--muted)]">No articles published in this category yet.</p>
                </article>
              )}

              {group.map((article) => (
                <details key={article.id} id={`article-${article.id}`} className="subtle-panel scroll-mt-28 p-4">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
                    <div className="flex-1">
                      <p className="text-base font-semibold leading-snug">{article.title}</p>
                      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{summarize(article.content)}</p>
                    </div>
                    <ChevronDown size={16} className="details-chevron mt-1 text-[var(--muted)]" aria-hidden="true" />
                  </summary>
                  <div className="mt-4 border-t border-[var(--line)] pt-4">
                    <p className="whitespace-pre-line text-base leading-7 text-[var(--foreground)]">{article.content}</p>
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                      <Link href={action.href} className="btn btn-secondary text-sm">
                        {action.label}
                      </Link>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

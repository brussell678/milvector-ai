import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { KnowledgeBaseSections } from "@/components/knowledge-base-sections";
import { PageContainer } from "@/components/layout/page-container";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { SIGN_UP_HREF } from "@/lib/public-nav";
import { loadKnowledge } from "@/lib/knowledge/load";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Transition Knowledge Base",
    description: "Military-to-civilian transition guidance by topic: articles, vetted links, retirement forms and templates, and the MilVector tool for each step.",
    path: "/knowledge-base",
  }),
};

const heroStrip = [
  { label: "Field guidance" },
  { label: "By topic" },
  { label: "Expand and act" },
  { label: "Connected to tools" },
];

export default async function KnowledgeBasePage() {
  const supabase = await supabaseServer();
  const topics = await loadKnowledge(supabase);

  return (
    <PageContainer className="flex flex-col gap-6" size="lg">

      {/* ── Dark Hero ──────────────────────────────────────────── */}
      <section className="page-hero-dark">
        <div className="page-hero-grid">
          <div>
            <p className="page-kicker-pill">KNOWLEDGE BASE</p>
            <h1 className="page-title">
              Use transition guidance like a{" "}
              <span className="gradient-text">field manual,</span>
              {" "}not a document dump.
            </h1>
            <p className="page-description">
              Each topic gathers what you need in one place: what to know, the retirement forms and templates, vetted links, and the MilVector tool for the job.
            </p>
          </div>
          <aside className="page-hero-aside">
            <p className="page-hero-aside-title">BEST USE</p>
            <ul className="page-hero-list">
              <li>Start with the topic you are working on now.</li>
              <li>Expand only the article you need instead of scanning a long dump.</li>
              <li>Open the tool or the form for it when you are ready to act.</li>
            </ul>
          </aside>
        </div>

        {/* Guidance type strip */}
        <div className="hero-trust-strip -mx-7 -mb-7 mt-6">
          <div className="grid grid-cols-2 sm:grid-cols-4">
            {heroStrip.map((item) => (
              <div key={item.label} className="hero-trust-item">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: "#39a67f" }}
                  aria-hidden="true"
                />
                <span
                  className="text-sm font-medium"
                  style={{ color: "rgba(255,255,255,0.65)" }}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <KnowledgeBaseSections topics={topics} />

      {/* ── Dark CTA Band ──────────────────────────────────────── */}
      <section className="cta-band observe-fade">
        <div className="relative z-10 flex flex-col gap-6 p-10 md:flex-row md:items-center md:justify-between md:p-12">
          <div>
            <p
              className="text-xs font-bold uppercase tracking-[0.2em]"
              style={{ color: "#39a67f" }}
            >
              READY TO ACT
            </p>
            <h2
              className="mt-2 text-2xl font-extrabold text-white md:text-3xl"
              style={{ letterSpacing: "-0.025em", lineHeight: "1.1" }}
            >
              Take the guidance into your workspace.
            </h2>
            <p
              className="mt-2 max-w-lg text-sm leading-relaxed md:text-base"
              style={{ color: "rgba(255,255,255,0.58)" }}
            >
              Connect your records, use the tools, and build a transition plan that puts this guidance into action.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link href={SIGN_UP_HREF} className="btn btn-primary px-7 py-3">
              Create your free account
            </Link>
            <Link href="/library" className="btn btn-hero-ghost px-7 py-3">
              Resource Library
            </Link>
          </div>
        </div>
      </section>

    </PageContainer>
  );
}

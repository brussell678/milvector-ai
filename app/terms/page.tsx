import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { isAdminEmail } from "@/lib/auth";
import { contentLive } from "@/lib/content-signoff";
import { TERMS_SECTIONS, TERMS_VERSION } from "@/lib/legal/terms";
import { pageMetadata } from "@/lib/seo";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Terms of Use",
    description: "The terms for using MilVector AI, a product of Russell Innovation Group LLC.",
    path: "/terms",
  }),
};

// Hidden until signed off (docs/SHELL_REDESIGN_PRD.md, section 9): before
// that, only the admin sees it, with a banner; everyone else gets a 404.
export default async function TermsPage() {
  const live = await contentLive("terms");
  let adminPreview = false;
  if (!live) {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!isAdminEmail(user?.email)) notFound();
    adminPreview = true;
  }

  return (
    <PageContainer className="pb-16" size="md">
      {adminPreview ? (
        <p className="alert-base alert-info mb-6" role="status">
          Draft, visible only to you. Members and visitors get a 404 until counsel has reviewed it and you sign it off on the admin portal. Bracketed text
          is a fact to confirm first.
        </p>
      ) : null}
      <header className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Terms of Use</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Version {TERMS_VERSION}</p>
      </header>
      <div className="grid gap-8">
        {TERMS_SECTIONS.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`}>
            <h2 id={`${section.id}-heading`} className="text-xl font-bold">
              {section.heading}
            </h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="mt-3 leading-relaxed text-[var(--text-2)]">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
    </PageContainer>
  );
}

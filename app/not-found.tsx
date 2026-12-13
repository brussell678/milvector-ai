import Link from "next/link";
import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/page-container";

// Any address with no page, and any page that calls notFound(). Without this,
// Next's default page shows with no main region, no heading a screen reader
// can jump to, and no way back.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <PageContainer className="flex flex-col gap-6 pb-12" size="md">
      <section className="section-card">
        <p className="section-kicker">PAGE NOT FOUND</p>
        <h1 className="section-title mt-1">We could not find that page.</h1>
        <p className="section-description">The link may be old, or the page may have moved. Everything MilVector offers starts from the home page.</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link href="/" className="btn btn-primary w-full sm:w-auto">
            Go to MilVector
          </Link>
          <Link href="/knowledge-base" className="mv-quiet">
            Open the Knowledge Base
          </Link>
        </div>
      </section>
    </PageContainer>
  );
}

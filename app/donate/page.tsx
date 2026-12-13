import { DonateOptions, DonateWhy } from "@/components/donate-options";
import { PageContainer } from "@/components/layout/page-container";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Donate",
    description: "Help keep MilVector free for service members: no paywall, no lead lists, and no subscription.",
    path: "/donate",
  }),
};

const heroStrip = [
  { label: "Tools stay free" },
  { label: "AI costs covered" },
  { label: "No data sold" },
  { label: "Built by Marines" },
];

export default function DonatePage() {
  return (
    <PageContainer className="flex flex-col gap-8" size="md">

      {/* ── Dark Hero ──────────────────────────────────────────── */}
      <section className="page-hero-dark">
        <div className="page-hero-grid">
          <div>
            <p className="page-kicker-pill">SUPPORT THE MISSION</p>
            <h1 className="page-title">
              Help keep MilVector free, useful, and{" "}
              <span className="gradient-text">built around trust.</span>
            </h1>
            <p className="page-description">
              MilVector was built to give service members practical transition tools without turning their process into a lead list,
              a paywall, or another subscription trap. Donations help keep the platform accessible while covering real operating costs.
            </p>
          </div>
          <aside className="page-hero-aside">
            <p className="page-hero-aside-title">WHAT DONATIONS SUPPORT</p>
            <ul className="page-hero-list">
              <li>AI API costs and platform operations</li>
              <li>Free access for service members</li>
              <li>A trust-first model without selling data</li>
            </ul>
          </aside>
        </div>

        {/* Mission strip */}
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

      <DonateOptions />
      <DonateWhy />
    </PageContainer>
  );
}

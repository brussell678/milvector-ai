import Link from "next/link";
import { redirect } from "next/navigation";
import {
  type LucideIcon,
  Layers, Compass, Search, FileText,
  Upload, Hammer, Crosshair, ListChecks,
} from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { SIGN_IN_HREF, SIGN_UP_HREF } from "@/lib/public-nav";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Free AI Career Tools for Service Members, From Your First FITREP",
    description: "Start now. Upload each FITREP or EVAL when it closes, and MilVector keeps a civilian resume and a dated plan ready, from your first evaluation to your last day in uniform.",
    path: "/",
  }),
  title: { absolute: "MilVector AI | Your Record Builds Your Resume While You Serve" },
};

// ── Types ─────────────────────────────────────────────────────────

type WorkflowStep = {
  step: string;
  Icon: LucideIcon;
  title: string;
  detail: string;
};

// ── Data ──────────────────────────────────────────────────────────

const workflowSteps: WorkflowStep[] = [
  {
    step: "1",
    Icon: Upload,
    title: "Add each report when it closes",
    detail: "Upload every FITREP or EVAL as it closes, plus your JST and VMET. A couple of minutes each time.",
  },
  {
    step: "2",
    Icon: Hammer,
    title: "Your resume keeps itself current",
    detail: "MilVector turns your records into one civilian master resume that grows with every report you add.",
  },
  {
    step: "3",
    Icon: ListChecks,
    title: "Get ready while you serve",
    detail: "A dated plan for credentials, education, and LinkedIn, years before your date, not weeks.",
  },
  {
    step: "4",
    Icon: Crosshair,
    title: "Aim at real jobs when it's time",
    detail: "Targeted resumes, job postings decoded, interview prep, and the big calls on retired pay, VA, and SBP.",
  },
];

// The career line in the hero: MilVector has a next step at every stage.
const careerLine = [
  { title: "While you serve", detail: "Every eval adds to your record. Certs, education, LinkedIn." },
  { title: "24 to 12 months out", detail: "TAP, SkillBridge, aim your resume at real jobs." },
  { title: "Final year", detail: "Interviews, VA claim, retirement pay and SBP decisions." },
  { title: "After you're out", detail: "A community of people who made the same move." },
];

// Three ways in, by how far out a member is.
const stageCards = [
  {
    kicker: "3+ years out",
    title: "Build it as you go",
    detail: "A couple of minutes each time a report closes. When your date comes, the hard part is already written.",
  },
  {
    kicker: "Within 2 years",
    title: "A dated plan, not a checklist",
    detail: "Every requirement dated on your plan, so nothing sneaks up on you.",
  },
  {
    kicker: "Getting out soon",
    title: "Catch up fast",
    detail: "Upload what you have today and get a targeted resume for a real job posting.",
  },
];

// ── Page ──────────────────────────────────────────────────────────

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string;
    token_hash?: string;
    type?: string;
    next?: string;
    error?: string;
    error_code?: string;
    error_description?: string;
  }>;
}) {
  const params = await searchParams;
  const code = params.code;
  const tokenHash = params.token_hash;
  const type = params.type;
  const next = params.next ?? "/app";
  const authError = params.error;
  const authErrorCode = params.error_code;
  const authErrorDescription = params.error_description;

  if (authError || authErrorCode || authErrorDescription) {
    const query = new URLSearchParams();
    const message =
      authErrorDescription ??
      authErrorCode ??
      authError ??
      "Authentication link is invalid or expired. Request a new magic link.";
    query.set("error", message);
    redirect(`/auth?${query.toString()}`);
  }

  if (code || (tokenHash && type)) {
    const query = new URLSearchParams();
    if (code) query.set("code", code);
    if (tokenHash) query.set("token_hash", tokenHash);
    if (type) query.set("type", type);
    query.set("next", next);
    redirect(`/auth/confirm?${query.toString()}`);
  }

  return (
    <main>
      {/* ── Dark Full-Bleed Hero ──────────────────────────────── */}
      <section className="hero-dark">
        <div className="hero-dot-grid" aria-hidden="true" />
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-glow-2" aria-hidden="true" />

        <div className="relative z-10 mx-auto grid max-w-7xl gap-10 px-6 pb-14 pt-12 sm:pt-16 md:grid-cols-[1.15fr_0.85fr] md:items-center lg:px-12 lg:pb-16 lg:pt-20">
          <div className="flex flex-col gap-5">
            <p className="fade-up text-sm font-bold uppercase tracking-[0.1em]" style={{ color: "#7fd1b0" }}>
              Free for every service member
            </p>
            <h1
              className="fade-up text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl"
              style={{ animationDelay: "60ms", letterSpacing: "-0.03em", lineHeight: "1.04" }}
            >
              Start now. Your record builds your resume <span className="gradient-text">while you serve.</span>
            </h1>
            <p className="fade-up max-w-xl text-lg leading-relaxed" style={{ animationDelay: "120ms", color: "#c9ddd4" }}>
              Upload each FITREP or EVAL when it closes, and MilVector keeps a civilian resume and a dated plan ready, from your first FITREP to your last
              day in uniform.
            </p>
            <div className="fade-up flex flex-wrap items-center gap-x-6 gap-y-3" style={{ animationDelay: "180ms" }}>
              <Link href={SIGN_UP_HREF} className="btn btn-primary w-full sm:w-auto">
                Create your free account
              </Link>
              <Link href="#how-it-works" className="inline-flex min-h-11 items-center font-semibold text-white hover:underline">
                See how it works
              </Link>
            </div>
            <p className="fade-up text-sm" style={{ animationDelay: "200ms", color: "#c9ddd4" }}>
              Already have an account?{" "}
              <Link href={SIGN_IN_HREF} className="font-semibold text-white underline">
                Sign in
              </Link>
            </p>
          </div>

          <section
            aria-labelledby="career-line-title"
            className="fade-up rounded-2xl border border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.04)] p-6 sm:p-7"
            style={{ animationDelay: "90ms" }}
          >
            <h2 id="career-line-title" className="mb-4 text-[13px] font-bold uppercase tracking-[0.1em]" style={{ color: "#7fd1b0" }}>
              Wherever you are, there&apos;s a next step
            </h2>
            <ol className="flex flex-col">
              {careerLine.map((stage, index) => (
                <li key={stage.title} className="flex gap-3.5">
                  <div className="flex flex-col items-center" aria-hidden="true">
                    <span className="mt-1 h-3.5 w-3.5 rounded-full bg-[#39a67f]" />
                    {index < careerLine.length - 1 ? <span className="w-0.5 flex-1 bg-[#2f6b55]" /> : null}
                  </div>
                  <div className={index < careerLine.length - 1 ? "pb-4" : undefined}>
                    <p className="text-[17px] font-bold text-white">{stage.title}</p>
                    <p className="mt-0.5 text-sm" style={{ color: "#b3cbc0" }}>
                      {stage.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </section>

      {/* ── Below-fold content ────────────────────────────────── */}
      <PageContainer as="div" className="py-10 sm:py-12 lg:py-14" size="lg">

        {/* Where you are: three ways in */}
        <section aria-label="Where you are" className="mb-10 grid gap-4 md:grid-cols-3 md:gap-6">
          {stageCards.map((card) => (
            <article key={card.kicker} className="section-card flex flex-col gap-2 !p-6">
              <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[var(--accent)]">{card.kicker}</p>
              <h2 className="text-xl font-bold">{card.title}</h2>
              <p className="leading-relaxed text-[var(--text-2)]">{card.detail}</p>
            </article>
          ))}
        </section>

        {/* Features: Diagonal Bento */}
        <section className="observe-fade" aria-label="Platform features">
          <div className="grid gap-3 md:grid-cols-3">

            {/* Hero tile: Connected system, spans 2 cols */}
            <article className="bento-hero-tile card-hover flex flex-col gap-4 p-6 md:col-span-2">
              <Layers size={22} className="text-[var(--accent)]" aria-hidden="true" />
              <div>
                <h3 className="text-base font-bold tracking-tight">Connected transition system</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
                  Your profile, service records, AI tools, and timeline all reinforce each other, so you never rebuild the process from scratch.
                </p>
              </div>
            </article>

            {/* MOS Translator */}
            <article className="subtle-panel card-hover flex flex-col gap-3 p-5">
              <Compass size={20} className="text-[var(--accent)]" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold">MOS Translator</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                  Map military roles to civilian job titles and career pathways.
                </p>
              </div>
            </article>

            {/* JD Decoder */}
            <article className="subtle-panel card-hover flex flex-col gap-3 p-5">
              <Search size={20} className="text-[var(--accent)]" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold">Job Description Decoder</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                  Break any job posting into must-haves and risks, and see how well you fit.
                </p>
              </div>
            </article>

            {/* Document workflows: spans 2 cols, mirrors hero */}
            <article className="subtle-panel card-hover flex flex-col gap-3 p-5 md:col-span-2">
              <FileText size={20} className="text-[var(--accent)]" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold">Resume & document workflows</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                  Build a master resume, target it per role, and save every output and document to your library.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="section-card mt-10 scroll-mt-28 observe-fade">
          <p className="section-kicker">THE PROCESS</p>
          <h2 className="section-title mt-1">How It Works</h2>
          <p className="section-description">
            MilVector works for a whole career. Each report you add makes everything after it better, so the work is done long before your date.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {workflowSteps.map((item) => (
              <article key={item.step} className="subtle-panel flex flex-col gap-3 p-5">
                {/* Step indicator row */}
                <div className="flex items-center gap-2.5">
                  <span className="step-circle" aria-label={`Step ${item.step}`}>
                    {item.step}
                  </span>
                  <item.Icon
                    size={18}
                    className="text-[var(--accent)] opacity-70"
                    aria-hidden="true"
                  />
                </div>
                {/* Content */}
                <div>
                  <h3 className="font-bold leading-snug">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
                    {item.detail}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Example Transformation */}
        <section className="section-card mt-10 observe-fade">
          <p className="section-kicker">IN PRACTICE</p>
          <h2 className="section-title mt-1">Example Transformation</h2>
          <p className="section-description">
            The goal is not to erase military experience. It is to translate it into language hiring managers understand quickly.
          </p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <article className="subtle-panel p-5">
              <p className="text-xs font-semibold tracking-[0.18em] text-[var(--muted)]">
                MILITARY VERSION
              </p>
              <p className="mt-3 text-base font-semibold">
                Led 24 Marines maintaining a 100 vehicle fleet with 96% readiness.
              </p>
            </article>
            <article className="subtle-panel border-l-2 border-l-[var(--accent)] p-5">
              <p className="text-xs font-semibold tracking-[0.18em] text-[var(--accent)]">
                CIVILIAN VERSION
              </p>
              <p className="mt-3 text-base font-semibold">
                Managed a 24-person operations team responsible for fleet sustainment of 100 vehicles while maintaining 96% operational readiness.
              </p>
            </article>
          </div>
        </section>

        {/* Mission */}
        <section className="section-card mt-10 observe-fade">
          <p className="section-kicker">WHY WE BUILT IT</p>
          <h2 className="section-title mt-1">Mission</h2>
          <p className="section-description">
            MilVector AI was created to help service members translate military experience into civilian careers with more clarity, less repetition, and better continuity between planning, documents, and action.
          </p>
          <p className="mt-3 text-sm text-[var(--muted)]">
            Built by Marines for service members. The goal is a trust-first workspace that feels closer to mission planning software than a generic job site.
          </p>
        </section>

        {/* Dark CTA Band */}
        <section className="cta-band mt-10 observe-fade">
          <div className="relative z-10 flex flex-col gap-6 p-10 md:flex-row md:items-center md:justify-between md:p-12">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: "#39a67f" }}>
                GET STARTED
              </p>
              <h2
                className="mt-2 text-2xl font-extrabold text-white md:text-3xl"
                style={{ letterSpacing: "-0.025em", lineHeight: "1.1" }}
              >
                Start your record today.
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed md:text-base" style={{ color: "rgba(255,255,255,0.58)" }}>
                Free for every service member. Add your latest report and MilVector builds from there, wherever you are in your career.
              </p>
            </div>
            <Link
              href={SIGN_UP_HREF}
              className="btn btn-primary shrink-0 px-8 py-4 text-base"
            >
              Create your free account
            </Link>
          </div>
        </section>

      </PageContainer>
    </main>
  );
}

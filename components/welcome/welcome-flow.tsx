"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { CAREER_STAGES, SEPARATION_TYPES, SERVICE_COMPONENTS, type CareerStage, type SeparationType, type ServiceComponent } from "@/lib/career-stage";
import { offersAlreadyDone, questionsFor } from "@/lib/already-done";
import { AlreadyDoneChecklist, saveAlreadyDone } from "@/components/plan/already-done-form";

const BRANCHES = ["USMC", "Army", "Navy", "Air Force", "Coast Guard", "Space Force"];

const GOALS = [
  {
    value: "civilian_job",
    title: "Find a civilian job",
    detail: "Translate my experience and start applying.",
  },
  {
    value: "education",
    title: "School or training",
    detail: "Use my benefits for a degree or certification first.",
  },
  {
    value: "not_sure",
    title: "Not sure yet",
    detail: "Show me my options. I'm still figuring it out.",
  },
] as const;

type GoalValue = (typeof GOALS)[number]["value"];

export function WelcomeFlow() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [careerStage, setCareerStage] = useState<CareerStage | null>(null);
  const [separationType, setSeparationType] = useState<SeparationType | null>(null);
  const [component, setComponent] = useState<ServiceComponent | "">("");
  const [easDate, setEasDate] = useState("");
  const [branch, setBranch] = useState("USMC");
  const [rank, setRank] = useState("");
  const [mos, setMos] = useState("");
  const [goal, setGoal] = useState<GoalValue | null>(null);
  const [alreadyDone, setAlreadyDone] = useState<Set<string>>(new Set());

  // Existing accounts that already have service info skip the welcome flow.
  useEffect(() => {
    async function grandfatherExistingUsers() {
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        const profile = data?.profile;
        if (profile && (profile.mos || profile.eas_date)) {
          const supabase = supabaseBrowser();
          await supabase.auth.updateUser({ data: { onboarded: true } });
          router.replace("/app");
          return;
        }
      } catch {
        // fall through to the welcome flow
      }
      setChecking(false);
    }
    void grandfatherExistingUsers();
  }, [router]);

  async function finish(answers: string[] = []) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/sync-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch: branch || null,
          eas_date: easDate || null,
          rank: rank.trim() || null,
          mos: mos.trim() || null,
          career_stage: careerStage,
          separation_type: separationType,
          service_component: component || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === "string" ? data.error : "That didn't save. Try again in a few seconds.");
        setSaving(false);
        return;
      }

      // Optional answers. If they don't save, sign-up still finishes: the
      // same checklist is on My Plan.
      if (answers.length) await saveAlreadyDone(answers);

      const supabase = supabaseBrowser();
      await supabase.auth.updateUser({
        data: { onboarded: true, transition_goal: goal ?? "not_sure" },
      });

      if (mos.trim()) {
        router.replace(`/app/tools/mos-translator?mos=${encodeURIComponent(mos.trim())}&welcome=1`);
      } else {
        router.replace("/app");
      }
    } catch {
      setError("That didn't go through. Check your connection and try again.");
      setSaving(false);
    }
  }

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--background)]">
        <p className="text-sm text-[var(--muted)]">Setting up your workspace…</p>
      </main>
    );
  }

  // The last step, "What have you already done?", is optional and only for
  // members within 2 years of getting out (lib/already-done.ts).
  const askDone = offersAlreadyDone(careerStage);
  const steps = askDone ? ["Your career", "Your plan", "Your service", "Your goal", "Done so far"] : ["Your career", "Your plan", "Your service", "Your goal"];
  const lastStep = steps.length - 1;
  const goalStep = 3;

  return (
    <main className="flex min-h-screen items-start justify-center bg-[var(--background)] px-4 py-10 sm:items-center">
      <div className="w-full max-w-xl">

        {/* Brand header */}
        <div className="mb-6 flex items-center gap-3">
          <Image
            src="/assets/milvector-ai-logo-transparent.png"
            alt="MILVECTOR AI logo"
            width={40}
            height={40}
            className="object-contain"
          />
          <div>
            <p className="text-xs font-semibold tracking-[0.24em] text-[var(--accent)]">MILVECTOR AI</p>
            <p className="text-xs text-[var(--muted)]">Welcome aboard</p>
          </div>
        </div>

        <section className="panel p-6 sm:p-8">

          {/* Progress */}
          <div className="mb-6 flex items-center gap-2" aria-label={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((label, i) => (
              <div key={label} className="flex flex-1 flex-col gap-1.5">
                <span
                  className={`h-1.5 rounded-full transition-colors ${
                    i <= step ? "bg-[var(--accent)]" : "bg-[var(--line)]"
                  }`}
                  aria-hidden="true"
                />
                <span className={`text-[11px] font-semibold uppercase tracking-wide ${i === step ? "text-[var(--accent)]" : "text-[var(--muted)]"}`}>
                  {label}
                </span>
              </div>
            ))}
          </div>

          {/* ── Step 1: Where in your career ────────────────────── */}
          {step === 0 && (
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Where are you in your career?</h1>
              <p className="mt-2 text-sm text-[var(--muted)]">
                MilVector works for a whole career. Starting early just means your resume is already written when you need it.
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {CAREER_STAGES.map((stage) => (
                  <ChoiceCard key={stage.value} title={stage.label} detail={stage.detail} selected={careerStage === stage.value} onSelect={() => setCareerStage(stage.value)} />
                ))}
              </div>
              <div className="mt-6 flex items-center justify-between gap-3">
                <button type="button" className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]" onClick={() => setStep(1)}>
                  Skip for now
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setStep(1)}>
                  Next
                </button>
              </div>
            </div>
          )}

          {/* ── Step 2: Retiring or separating, and the date ────────── */}
          {step === 1 && (
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{careerStage === "out" ? "Did you retire or separate?" : "Are you retiring or separating?"}</h1>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Retirement brings its own tools, like retired pay and the Survivor Benefit Plan. Not sure yet is a fine answer.
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {SEPARATION_TYPES.map((type) => (
                  <ChoiceCard key={type.value} title={type.label} selected={separationType === type.value} onSelect={() => setSeparationType(type.value)} />
                ))}
              </div>
              <label className="mt-5 block space-y-1">
                <span className="text-sm font-medium">{careerStage === "out" ? "Your EAS or retirement date (optional)" : "EAS or retirement date, if you know it (optional)"}</span>
                <input className="input" type="date" value={easDate} onChange={(e) => setEasDate(e.target.value)} />
                <span className="block text-xs text-[var(--muted)]">It dates your plan. Add or change it any time in Profile.</span>
              </label>
              <div className="mt-6 flex items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <button type="button" className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]" onClick={() => setStep(0)}>
                    Back
                  </button>
                  <button type="button" className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]" onClick={() => setStep(2)}>
                    Skip for now
                  </button>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => setStep(2)}>
                  Next
                </button>
              </div>
            </div>
          )}

          {/* ── Step 3: Service ──────────────────────────────────── */}
          {step === 2 && (
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">What&apos;s your MOS and rank?</h1>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Your MOS lets the tools translate your actual experience. That is what makes your first result feel like it was written about you.
              </p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-sm font-medium">Branch</span>
                  <select className="input" value={branch} onChange={(e) => setBranch(e.target.value)}>
                    {BRANCHES.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-sm font-medium">Component</span>
                  <select className="input" value={component} onChange={(e) => setComponent(e.target.value as ServiceComponent | "")}>
                    <option value="">Choose one</option>
                    {SERVICE_COMPONENTS.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-sm font-medium">Rank</span>
                  <input className="input" value={rank} onChange={(e) => setRank(e.target.value)} placeholder="e.g. Sgt, SSgt, Capt" />
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-sm font-medium">MOS / rate / AFSC</span>
                  <input className="input" value={mos} onChange={(e) => setMos(e.target.value)} placeholder="e.g. 0311, 3531, 25B" />
                </label>
              </div>
              <div className="mt-6 flex items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <button type="button" className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]" onClick={() => setStep(1)}>
                    Back
                  </button>
                  <button type="button" className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]" onClick={() => setStep(3)}>
                    Skip for now
                  </button>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => setStep(3)}>
                  Next
                </button>
              </div>
            </div>
          )}

          {/* ── Step 4: Goal ─────────────────────────────────────── */}
          {step === goalStep && (
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">What&apos;s next for you?</h1>
              <p className="mt-2 text-sm text-[var(--muted)]">
                No wrong answer here. This just helps point you at the right first tool.
              </p>
              <div className="mt-5 grid gap-3">
                {GOALS.map((g) => (
                  <ChoiceCard key={g.value} title={g.title} detail={g.detail} selected={goal === g.value} onSelect={() => setGoal(g.value)} />
                ))}
              </div>

              {error ? <p className="alert-base alert-error mt-4">{error}</p> : null}

              <div className="mt-6 flex items-center justify-between gap-3">
                <button type="button" className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]" onClick={() => setStep(2)}>
                  Back
                </button>
                {askDone ? (
                  <button type="button" className="btn btn-primary" onClick={() => setStep(goalStep + 1)}>
                    Next
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => void finish()} disabled={saving}>
                    {saving ? "Setting up…" : mos.trim() ? "Finish and see my first result" : "Finish setup"}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ── Step 5 (optional): already done ─────────────────── */}
          {askDone && step === lastStep && (
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">What have you already done?</h1>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Optional. Check anything that&apos;s behind you and we&apos;ll check it off on your plan. You can change it any time on My Plan.
              </p>
              <div className="mt-5">
                <AlreadyDoneChecklist questions={questionsFor(separationType)} selected={alreadyDone} onChange={setAlreadyDone} />
              </div>

              {error ? <p className="alert-base alert-error mt-4">{error}</p> : null}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <button type="button" className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]" onClick={() => setStep(goalStep)}>
                  Back
                </button>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className="btn btn-secondary" onClick={() => void finish()} disabled={saving}>
                    Skip for now
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => void finish([...alreadyDone])} disabled={saving || alreadyDone.size === 0}>
                    {saving ? "Setting up…" : "Finish setup"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        <p className="mt-4 text-center text-xs text-[var(--muted)]">
          Everything here is optional and stays private to your account. You can change it any time in your Profile.
        </p>
      </div>
    </main>
  );
}

function ChoiceCard({ title, detail, selected, onSelect }: { title: string; detail?: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="rounded-xl border p-4 text-left transition-colors"
      style={{
        borderColor: selected ? "var(--accent)" : "var(--line)",
        background: selected ? "var(--accent-soft)" : "var(--surface)",
      }}
      aria-pressed={selected}
    >
      <p className="font-bold">{title}</p>
      {detail ? <p className="mt-0.5 text-sm text-[var(--muted)]">{detail}</p> : null}
    </button>
  );
}

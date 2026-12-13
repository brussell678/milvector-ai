"use client";

import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { DeleteAccount } from "@/components/account/delete-account";
import { ReminderSetting } from "@/components/profile/reminder-setting";
import { ChipInput } from "@/components/ui/chip-input";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PageHeader } from "@/components/layout/page-header";
import { CAREER_STAGES, SEPARATION_TYPES, SERVICE_COMPONENTS, type CareerStage, type SeparationType, type ServiceComponent } from "@/lib/career-stage";

type ProfileForm = {
  full_name: string;
  branch: string;
  // "" means the member has not said; never assume Active.
  service_component: ServiceComponent | "";
  career_stage: CareerStage | "";
  separation_type: SeparationType | "";
  mos: string;
  rank: string;
  years_service_at_eas: string;
  eas_date: string;
  terminal_leave_start: string;
  ptad_start: string;
  retirement_ceremony_date: string;
  security_clearance: string;
  career_interests: string[];
  location_pref: string;
  phone_number: string;
  professional_email: string;
  linkedin_url: string;
  location: string;
  off_duty_education: string[];
  civilian_certifications: string[];
  additional_training: string[];
};

const initialState: ProfileForm = {
  full_name: "",
  branch: "USMC",
  service_component: "",
  career_stage: "",
  separation_type: "",
  mos: "",
  rank: "",
  years_service_at_eas: "",
  eas_date: "",
  terminal_leave_start: "",
  ptad_start: "",
  retirement_ceremony_date: "",
  security_clearance: "",
  career_interests: [],
  location_pref: "",
  phone_number: "",
  professional_email: "",
  linkedin_url: "",
  location: "",
  off_duty_education: [],
  civilian_certifications: [],
  additional_training: [],
};

const BRANCHES = ["USMC", "Army", "Navy", "Air Force", "Coast Guard", "Space Force"];

type SectionId = "service" | "contact" | "goals" | "education";

function sectionsDoneOf(form: ProfileForm): Record<SectionId, boolean> {
  return {
    service: !!(form.branch && form.mos && form.rank && form.eas_date),
    contact: !!(form.full_name && form.professional_email),
    goals: form.career_interests.length > 0,
    education: form.off_duty_education.length > 0 || form.civilian_certifications.length > 0 || form.additional_training.length > 0,
  };
}

function shortDate(value: string) {
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

// What a folded section says about itself, so a member can check it at a glance.
function sectionSummary(id: SectionId, form: ProfileForm) {
  const join = (parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" · ");
  if (id === "service") return join([form.branch, form.rank, form.mos, form.eas_date && `EAS ${shortDate(form.eas_date)}`]);
  if (id === "contact") return join([form.full_name, form.professional_email, form.location]);
  if (id === "goals") return join([form.career_interests.slice(0, 3).join(", "), form.location_pref]);
  const count = form.off_duty_education.length + form.civilian_certifications.length + form.additional_training.length;
  return `${count} item${count === 1 ? "" : "s"}`;
}

function SectionCard({
  id,
  title,
  unlocks,
  done,
  folded,
  summary,
  savedId,
  saving,
  onSave,
  children,
}: {
  id: SectionId;
  title: string;
  unlocks: string;
  done: boolean;
  /** Folded when the page loaded with this section already filled. */
  folded: boolean;
  summary: string;
  savedId: SectionId | null;
  saving: boolean;
  onSave: (id: SectionId) => void;
  children: ReactNode;
}) {
  return (
    <details className="section-card group" open={!folded}>
      {/* Title, badge and arrow on one row; the line under them takes the full width. */}
      <summary className="mv-summary mv-summary-plain grid grid-cols-[1fr_auto] items-start gap-x-3">
        <h2 className="section-title min-w-0">{title}</h2>
        <span className="flex flex-none items-center gap-2 pt-1">
          <span className={`tool-badge ${done ? "tool-badge-success" : "tool-badge-warn"}`} style={{ fontSize: "0.65rem" }}>
            {done ? "Complete" : "Add when ready"}
          </span>
          <ChevronDown className="h-5 w-5 text-[var(--muted)] transition-transform group-open:rotate-180" aria-hidden />
        </span>
        <p className="section-description col-span-2 hidden group-open:block">{unlocks}</p>
        {done && summary ? <p className="section-description col-span-2 break-words group-open:hidden">{summary}</p> : null}
      </summary>
      <div className="mt-5 grid gap-4 md:grid-cols-2">{children}</div>
      <div className="mt-5 flex items-center gap-3">
        <button className="btn btn-primary text-sm" type="button" disabled={saving} onClick={() => onSave(id)}>
          {saving ? "Saving…" : "Save"}
        </button>
        {savedId === id && (
          <span className="text-sm font-semibold text-[var(--accent)]" role="status">
            ✓ Saved
          </span>
        )}
      </div>
    </details>
  );
}

export default function ProfilePage() {
  const [form, setForm] = useState<ProfileForm>(initialState);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSection, setSavedSection] = useState<SectionId | null>(null);
  // Sections already filled when the page loaded start folded. Decided once,
  // so a section never folds while the member is typing in it.
  const [foldedAtLoad, setFoldedAtLoad] = useState<Set<SectionId>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [passwordStatusKind, setPasswordStatusKind] = useState<"success" | "error" | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/profile");
        if (!res.ok) return;
        const data = await res.json();
        if (!data.profile) return;
        const p = data.profile;
        const loaded: ProfileForm = {
          full_name: p.full_name ?? "",
          branch: p.branch ?? "USMC",
          service_component: p.service_component ?? "",
          career_stage: p.career_stage ?? "",
          separation_type: p.separation_type ?? "",
          mos: p.mos ?? "",
          rank: p.rank ?? "",
          years_service_at_eas:
            p.years_service_at_eas === null || p.years_service_at_eas === undefined
              ? ""
              : String(p.years_service_at_eas),
          eas_date: p.eas_date ?? p.separation_date ?? "",
          terminal_leave_start: p.terminal_leave_start ?? "",
          ptad_start: p.ptad_start ?? "",
          retirement_ceremony_date: p.retirement_ceremony_date ?? "",
          security_clearance: p.security_clearance ?? "",
          career_interests: p.career_interests ?? [],
          location_pref: p.location_pref ?? "",
          phone_number: p.phone_number ?? "",
          professional_email: p.professional_email ?? "",
          linkedin_url: p.linkedin_url ?? "",
          location: p.location ?? "",
          off_duty_education: p.off_duty_education ?? [],
          civilian_certifications: p.civilian_certifications ?? [],
          additional_training: p.additional_training ?? [],
        };
        setForm(loaded);
        const done = sectionsDoneOf(loaded);
        setFoldedAtLoad(new Set((Object.keys(done) as SectionId[]).filter((id) => done[id])));
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  async function saveSection(sectionId: SectionId) {
    setSaving(true);
    setError(null);
    if (savedTimer.current) clearTimeout(savedTimer.current);

    const payload = {
      full_name: form.full_name || null,
      branch: form.branch || "USMC",
      service_component: form.service_component || null,
      career_stage: form.career_stage || null,
      separation_type: form.separation_type || null,
      mos: form.mos || null,
      rank: form.rank || null,
      years_service_at_eas: form.years_service_at_eas ? Number(form.years_service_at_eas) : null,
      eas_date: form.eas_date || null,
      terminal_leave_start: form.terminal_leave_start || null,
      ptad_start: form.ptad_start || null,
      retirement_ceremony_date: form.retirement_ceremony_date || null,
      security_clearance: form.security_clearance || null,
      career_interests: form.career_interests,
      location_pref: form.location_pref || null,
      phone_number: form.phone_number || null,
      professional_email: form.professional_email || null,
      linkedin_url: form.linkedin_url || null,
      location: form.location || null,
      off_duty_education: form.off_duty_education,
      civilian_certifications: form.civilian_certifications,
      additional_training: form.additional_training,
    };

    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "That didn't save. Check the fields and try again.");
        return;
      }
      setSavedSection(sectionId);
      savedTimer.current = setTimeout(() => setSavedSection(null), 3000);
    } catch {
      setError("That didn't go through. Check your connection and try again. Nothing you typed is lost.");
    } finally {
      setSaving(false);
    }
  }

  async function updatePassword(e: FormEvent) {
    e.preventDefault();
    setSavingPassword(true);
    setPasswordStatus(null);
    setPasswordStatusKind(null);

    if (password.length < 8) {
      setPasswordStatus("Password must be at least 8 characters.");
      setPasswordStatusKind("error");
      setSavingPassword(false);
      return;
    }
    if (password !== confirmPassword) {
      setPasswordStatus("Password and confirm password must match.");
      setPasswordStatusKind("error");
      setSavingPassword(false);
      return;
    }

    try {
      const supabase = supabaseBrowser();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setPasswordStatus(updateError.message);
        setPasswordStatusKind("error");
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setPasswordStatus("Password updated. You can now sign in with password or magic link.");
      setPasswordStatusKind("success");
    } catch (err) {
      setPasswordStatus(err instanceof Error ? err.message : "Unable to update password.");
      setPasswordStatusKind("error");
    } finally {
      setSavingPassword(false);
    }
  }

  // Section completion: drives the meter and the per-section badges
  const {
    service: serviceDone,
    contact: contactDone,
    goals: goalsDone,
    education: educationDone,
  } = sectionsDoneOf(form);
  const sectionsDone = [serviceDone, contactDone, goalsDone, educationDone].filter(Boolean).length;

  return (
    <main className="page-shell">
      <PageHeader title="Profile" line="Tell us once. Every tool uses it." aside={<span className="text-sm font-semibold text-[var(--muted)]">{sectionsDone} of 4 sections filled</span>} />

      <section className="rounded-md border border-[var(--line)] bg-[var(--accent-soft)] p-4">
        <p className="text-sm font-semibold text-[var(--accent)]">Private to you</p>
        <p className="mt-1 text-sm text-[var(--foreground)]">
          Nothing here is shared publicly or sold. It&apos;s used only to make your resumes, timeline, and tool results better.
        </p>
      </section>

      {error ? <div className="alert-base alert-error">{error}</div> : null}
      {loading ? <p className="text-sm text-[var(--muted)]">Loading your profile…</p> : null}

      {/* ── Service ─────────────────────────────────────────────── */}
      <SectionCard
        id="service"
        title="Your service"
        folded={foldedAtLoad.has("service")}
        summary={sectionSummary("service", form)}
        unlocks="Drives your EAS countdown, your timeline plan, and how the tools translate your experience."
        done={serviceDone}
        savedId={savedSection}
        saving={saving}
        onSave={(id) => void saveSection(id)}
      >
        <label className="space-y-1">
          <span className="text-sm font-medium">Branch</span>
          <select
            className="input"
            value={form.branch}
            onChange={(e) => setForm((f) => ({ ...f, branch: e.target.value }))}
          >
            {(BRANCHES.includes(form.branch) ? BRANCHES : [form.branch, ...BRANCHES]).map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">Component</span>
          <select
            className="input"
            value={form.service_component}
            onChange={(e) =>
              setForm((f) => ({ ...f, service_component: e.target.value as ProfileForm["service_component"] }))
            }
          >
            <option value="">Not set</option>
            {SERVICE_COMPONENTS.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">Where you are in your career</span>
          <select
            className="input"
            value={form.career_stage}
            onChange={(e) => setForm((f) => ({ ...f, career_stage: e.target.value as ProfileForm["career_stage"] }))}
          >
            <option value="">Not set</option>
            {CAREER_STAGES.map((stage) => (
              <option key={stage.value} value={stage.value}>{stage.label}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">Retiring or separating</span>
          <select
            className="input"
            value={form.separation_type}
            onChange={(e) => setForm((f) => ({ ...f, separation_type: e.target.value as ProfileForm["separation_type"] }))}
          >
            <option value="">Not set</option>
            {SEPARATION_TYPES.map((type) => (
              <option key={type.value} value={type.value}>{type.label}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">Rank</span>
          <input
            className="input"
            value={form.rank}
            onChange={(e) => setForm((f) => ({ ...f, rank: e.target.value }))}
            placeholder="e.g. Sgt, SSgt, Capt"
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">MOS / rate / AFSC</span>
          <input
            className="input"
            value={form.mos}
            onChange={(e) => setForm((f) => ({ ...f, mos: e.target.value }))}
            placeholder="e.g. 0311, 3531, 25B"
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">EAS / retirement date</span>
          <input
            className="input"
            type="date"
            value={form.eas_date}
            onChange={(e) => setForm((f) => ({ ...f, eas_date: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">Years of service at EAS <span className="font-normal text-[var(--muted)]">(optional)</span></span>
          <input
            className="input"
            type="number"
            min="0"
            max="50"
            step="0.5"
            value={form.years_service_at_eas}
            onChange={(e) => setForm((f) => ({ ...f, years_service_at_eas: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">Security clearance <span className="font-normal text-[var(--muted)]">(optional)</span></span>
          <input
            className="input"
            value={form.security_clearance}
            onChange={(e) => setForm((f) => ({ ...f, security_clearance: e.target.value }))}
            placeholder="e.g. Secret, TS/SCI"
          />
        </label>
        <details className="md:col-span-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-1.5">
          <summary className="mv-summary text-sm font-semibold">More dates: terminal leave, PTAD, ceremony (optional)</summary>
          <p className="mt-1 text-sm text-[var(--muted)]">These sharpen your plan as your dates firm up. Add them whenever you know them.</p>
          <div className="mb-3 mt-4 grid gap-4 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="text-sm font-medium">Terminal leave starts</span>
              <input
                className="input"
                type="date"
                value={form.terminal_leave_start}
                onChange={(e) => setForm((f) => ({ ...f, terminal_leave_start: e.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="text-sm font-medium">PTAD starts</span>
              <input
                className="input"
                type="date"
                value={form.ptad_start}
                onChange={(e) => setForm((f) => ({ ...f, ptad_start: e.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="text-sm font-medium">Retirement ceremony</span>
              <input
                className="input"
                type="date"
                value={form.retirement_ceremony_date}
                onChange={(e) => setForm((f) => ({ ...f, retirement_ceremony_date: e.target.value }))}
              />
            </label>
          </div>
        </details>
      </SectionCard>

      {/* ── Contact ─────────────────────────────────────────────── */}
      <SectionCard
        id="contact"
        title="Your contact info"
        folded={foldedAtLoad.has("contact")}
        summary={sectionSummary("contact", form)}
        unlocks="Goes at the top of every resume MilVector builds for you: name, email, phone, location."
        done={contactDone}
        savedId={savedSection}
        saving={saving}
        onSave={(id) => void saveSection(id)}
      >
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm font-medium">Full name</span>
          <input
            className="input"
            value={form.full_name}
            onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
            placeholder="As you want it to appear on your resume"
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">Email for employers</span>
          <input
            className="input"
            type="email"
            value={form.professional_email}
            onChange={(e) => setForm((f) => ({ ...f, professional_email: e.target.value }))}
            placeholder="A civilian address you check often"
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">Phone</span>
          <input
            className="input"
            value={form.phone_number}
            onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">Where you live now</span>
          <input
            className="input"
            value={form.location}
            onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
            placeholder="City, State"
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">LinkedIn URL <span className="font-normal text-[var(--muted)]">(optional)</span></span>
          <input
            className="input"
            value={form.linkedin_url}
            onChange={(e) => setForm((f) => ({ ...f, linkedin_url: e.target.value }))}
            placeholder="linkedin.com/in/yourname"
          />
        </label>
      </SectionCard>

      {/* ── Goals ───────────────────────────────────────────────── */}
      <SectionCard
        id="goals"
        title="Your goals"
        folded={foldedAtLoad.has("goals")}
        summary={sectionSummary("goals", form)}
        unlocks="Aims the job matching and resume tools at the work you actually want, where you want it."
        done={goalsDone}
        savedId={savedSection}
        saving={saving}
        onSave={(id) => void saveSection(id)}
      >
        <div className="space-y-1 md:col-span-2">
          <span className="text-sm font-medium">Career interests</span>
          <ChipInput
            value={form.career_interests}
            onChange={(next) => setForm((f) => ({ ...f, career_interests: next }))}
            placeholder="e.g. Project Management"
          />
        </div>
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm font-medium">Where do you want to work?</span>
          <input
            className="input"
            value={form.location_pref}
            onChange={(e) => setForm((f) => ({ ...f, location_pref: e.target.value }))}
            placeholder="e.g. Dallas-Fort Worth, remote, or open to anywhere"
          />
        </label>
      </SectionCard>

      {/* ── Education & Certifications ──────────────────────────── */}
      <SectionCard
        id="education"
        title="Your education and certifications"
        folded={foldedAtLoad.has("education")}
        summary={sectionSummary("education", form)}
        unlocks="Gets your degrees, certs, and training onto your resumes and LinkedIn profile automatically."
        done={educationDone}
        savedId={savedSection}
        saving={saving}
        onSave={(id) => void saveSection(id)}
      >
        <div className="space-y-1 md:col-span-2">
          <span className="text-sm font-medium">Degrees & off-duty education</span>
          <ChipInput
            value={form.off_duty_education}
            onChange={(next) => setForm((f) => ({ ...f, off_duty_education: next }))}
            commaSeparates={false}
            placeholder="e.g. B.S. Business Administration, UNC (2025)"
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <span className="text-sm font-medium">Civilian certifications</span>
          <ChipInput
            value={form.civilian_certifications}
            onChange={(next) => setForm((f) => ({ ...f, civilian_certifications: next }))}
            placeholder="e.g. PMP"
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <span className="text-sm font-medium">Other training</span>
          <ChipInput
            value={form.additional_training}
            onChange={(next) => setForm((f) => ({ ...f, additional_training: next }))}
            commaSeparates={false}
            placeholder="e.g. Google Project Management Certificate"
          />
        </div>
      </SectionCard>

      <ReminderSetting />

      {/* ── Account security ────────────────────────────────────── */}
      <details className="section-card group">
        <summary className="mv-summary mv-summary-plain items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="section-title">Password</h2>
            <p className="section-description">Add or change a password if you started with emailed sign-in links and want another way in.</p>
          </div>
          <ChevronDown className="h-5 w-5 flex-none text-[var(--muted)] transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={updatePassword}>
          <label className="space-y-1">
            <span className="text-sm font-medium">New password</span>
            <input
              className="input"
              type={showPassword ? "text" : "password"}
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">Confirm password</span>
            <input
              className="input"
              type={showPassword ? "text" : "password"}
              minLength={8}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-[var(--muted)] md:col-span-2">
            <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
            Show password
          </label>
          <div className="md:col-span-2">
            <button className="btn btn-primary w-full sm:w-auto" disabled={savingPassword} type="submit">
              {savingPassword ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
        {passwordStatus ? (
          <div className={`alert-base mt-4 ${passwordStatusKind === "error" ? "alert-error" : "alert-success"}`}>
            {passwordStatus}
          </div>
        ) : null}
      </details>

      <DeleteAccount />
    </main>
  );
}

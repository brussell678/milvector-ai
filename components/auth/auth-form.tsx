"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";

type AuthMode = "password" | "signup" | "magic" | "forgot" | "update-password";

type AuthFormProps = {
  initialError?: string;
  initialMode?: string;
  // Where to land once signed in; already checked to be a path on this site.
  next?: string;
};

type SignupFields = {
  email: string;
  password: string;
  confirmPassword: string;
};

const initialSignup: SignupFields = {
  email: "",
  password: "",
  confirmPassword: "",
};

function normalizeMode(value?: string): AuthMode {
  if (value === "signup" || value === "magic" || value === "forgot" || value === "update-password") {
    return value;
  }
  return "password";
}

function cooldownMsFromRateLimitMessage(msg: string) {
  const lower = msg.toLowerCase();
  const secMatch = lower.match(/(\d+)\s*seconds?/);
  if (secMatch) return Number(secMatch[1]) * 1000;
  const minMatch = lower.match(/(\d+)\s*minutes?/);
  if (minMatch) return Number(minMatch[1]) * 60_000;
  return 5 * 60_000;
}

async function syncProfile(fields?: Record<string, string | null>) {
  const res = await fetch("/api/auth/sync-profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Profile sync failed");
}

export function AuthForm({ initialError, initialMode, next = "/app" }: AuthFormProps) {
  const confirmNext = encodeURIComponent(next);
  const [mode, setMode] = useState<AuthMode>(() => normalizeMode(initialMode));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signup, setSignup] = useState<SignupFields>(initialSignup);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [now, setNow] = useState<number>(() => Date.now());
  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const origin = useMemo(() => {
    if (typeof window === "undefined") return "";
    return window.location.origin;
  }, []);

  function beginMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
    setMessage(null);
  }

  function validatePasswordPair(pass: string, confirmPass?: string) {
    if (pass.length < 8) return "Password must be at least 8 characters.";
    if (confirmPass !== undefined && pass !== confirmPass) return "Password and confirm password must match.";
    return null;
  }

  async function handlePasswordLogin(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const validation = validatePasswordPair(password);
      if (validation) {
        setError(validation);
        return;
      }

      const supabase = supabaseBrowser();
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) {
        setError(authError.message);
        return;
      }
      await syncProfile();
      window.location.assign(next);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const validation = validatePasswordPair(signup.password, signup.confirmPassword);
      if (validation) {
        setError(validation);
        return;
      }

      const redirectTo = `${origin}/auth/confirm?next=${confirmNext}`;
      const supabase = supabaseBrowser();
      const { data, error: authError } = await supabase.auth.signUp({
        email: signup.email,
        password: signup.password,
        options: {
          emailRedirectTo: redirectTo,
        },
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      if (data.session) {
        await syncProfile();
        // A full page load, so the server sees the new session cookie.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/welcome");
        return;
      }

      setMessage("Account created. Check your email to confirm access, then return to MilVector.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to create account.");
    } finally {
      setLoading(false);
    }
  }

  async function handleMagicLink(e: FormEvent) {
    e.preventDefault();
    if (cooldownSeconds > 0) return;
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = supabaseBrowser();
      const { error: authError } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${origin}/auth/confirm?next=${confirmNext}` },
      });

      if (authError) {
        if (authError.message.toLowerCase().includes("rate")) {
          const ms = cooldownMsFromRateLimitMessage(authError.message);
          setCooldownUntil(Date.now() + ms);
          setError(`Email rate limit exceeded. Please wait about ${Math.ceil(ms / 1000)} seconds and try again.`);
          return;
        }
        setError(authError.message);
        return;
      }
      setCooldownUntil(Date.now() + 60_000);
      setMessage("Check your email for the sign-in link.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to send sign-in link.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: FormEvent) {
    e.preventDefault();
    if (cooldownSeconds > 0) return;
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const resetNext = encodeURIComponent("/auth?mode=update-password");
      const supabase = supabaseBrowser();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/auth/confirm?next=${resetNext}`,
      });

      if (resetError) {
        if (resetError.message.toLowerCase().includes("rate")) {
          const ms = cooldownMsFromRateLimitMessage(resetError.message);
          setCooldownUntil(Date.now() + ms);
          setError(`Email rate limit exceeded. Please wait about ${Math.ceil(ms / 1000)} seconds and try again.`);
          return;
        }
        setError(resetError.message);
        return;
      }

      setCooldownUntil(Date.now() + 60_000);
      setMessage("Check your email for the password reset link.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to request password reset.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdatePassword(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const validation = validatePasswordPair(newPassword);
      if (validation) {
        setError(validation);
        return;
      }

      const supabase = supabaseBrowser();
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      await syncProfile();
      setMessage("Password updated. Redirecting to your workspace...");
      // A full page load, so the server sees the updated session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.setTimeout(() => window.location.assign("/app"), 600);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to update password.");
    } finally {
      setLoading(false);
    }
  }

  const notificationText = error ?? message;
  const notificationClass = error ? "alert-base alert-error" : "alert-base alert-success";

  return (
    <section className="panel w-full overflow-hidden p-0">
      <div className="grid gap-0 md:grid-cols-[1.05fr_0.95fr]">
        {/* ── Dark left panel, matches site-wide hero palette ── */}
        <div
          className="relative order-2 overflow-hidden border-t border-[rgba(255,255,255,0.08)] p-6 sm:p-8 md:order-1 md:border-r md:border-t-0 md:border-r-[rgba(255,255,255,0.08)] md:p-10"
          style={{
            background: "linear-gradient(-45deg, #061209, #0a1c10, #06120a, #081510)",
            backgroundSize: "400% 400%",
            animation: "hero-bg-shift 18s ease infinite",
          }}
        >
          {/* Dot-grid overlay */}
          <div
            className="absolute inset-0 z-0 pointer-events-none"
            style={{
              backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
            aria-hidden="true"
          />
          {/* Glow orb */}
          <div
            className="absolute z-0 pointer-events-none"
            style={{
              top: "-15%",
              right: "-8%",
              width: "65%",
              height: "120%",
              background: "radial-gradient(ellipse at center, rgba(57,166,127,0.22) 0%, transparent 65%)",
            }}
            aria-hidden="true"
          />

          {/* Panel content */}
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <Image
                src="/assets/milvector-ai-logo-transparent.png"
                alt="MILVECTOR AI logo"
                width={56}
                height={56}
                className="object-contain opacity-90"
              />
              <div>
                <p className="text-xs font-semibold tracking-[0.24em]" style={{ color: "#39a67f" }}>
                  MILVECTOR AI
                </p>
                <p className="mt-1 text-xs" style={{ color: "rgba(255,255,255,0.45)" }}>
                  Built by Marines for service members
                </p>
              </div>
            </div>

            <h1
              className="mt-8 max-w-md text-3xl font-extrabold text-white md:text-4xl"
              style={{ letterSpacing: "-0.028em", lineHeight: "1.08" }}
            >
              Start with a workspace built for transition,{" "}
              <span className="gradient-text">not guesswork.</span>
            </h1>

            <p
              className="mt-4 max-w-xl text-sm leading-6 md:text-base"
              style={{ color: "rgba(255,255,255,0.62)" }}
            >
              Access your tools, saved documents, timelines, and transition support in one place. Password login improves access on restricted networks while magic links remain available as a backup.
            </p>

            <div
              className="mt-8 rounded-xl border p-5"
              style={{
                background: "rgba(255,255,255,0.04)",
                borderColor: "rgba(255,255,255,0.09)",
              }}
            >
              <p
                className="text-xs font-semibold tracking-[0.18em]"
                style={{ color: "rgba(255,255,255,0.38)" }}
              >
                INSIDE YOUR WORKSPACE
              </p>
              <div className="mt-4 space-y-4">
                <div className="border-l-2 pl-4" style={{ borderColor: "#39a67f" }}>
                  <p className="text-sm font-semibold text-white">Translate your record</p>
                  <p className="mt-1 text-sm" style={{ color: "rgba(255,255,255,0.62)" }}>
                    Turn military documents and experience into civilian-ready materials.
                  </p>
                </div>
                <div className="border-l-2 pl-4" style={{ borderColor: "#39a67f" }}>
                  <p className="text-sm font-semibold text-white">Plan the process</p>
                  <p className="mt-1 text-sm" style={{ color: "rgba(255,255,255,0.62)" }}>
                    Keep milestones, source documents, and job-targeting work organized in one place.
                  </p>
                </div>
                <div className="border-l-2 pl-4" style={{ borderColor: "#39a67f" }}>
                  <p className="text-sm font-semibold text-white">Move with confidence</p>
                  <p className="mt-1 text-sm" style={{ color: "rgba(255,255,255,0.62)" }}>
                    Use decision, application, and support tools built for the next step.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* On a phone the form comes first; the pitch sits below it. */}
        <div className="order-1 p-6 sm:p-8 md:order-2 md:p-10">
          <p className="text-xs font-semibold tracking-[0.22em] text-[var(--accent)]">SECURE ACCESS</p>
          {mode === "signup" ? (
            <>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight">Create your free account</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Free for service members. All you need is an email and a password.
              </p>
            </>
          ) : mode === "magic" ? (
            <>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight">Sign in with an email link</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">No password needed. We&apos;ll email you a link that signs you in.</p>
            </>
          ) : mode === "forgot" ? (
            <>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight">Reset your password</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">We&apos;ll email you a link to set a new one.</p>
            </>
          ) : mode === "update-password" ? (
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight">Set a new password</h2>
          ) : (
            <>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight">Sign in</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">Welcome back. Pick up where you left off.</p>
            </>
          )}

          {mode === "password" ? (
            <form onSubmit={handlePasswordLogin} className="mt-6 space-y-4">
              <label className="block space-y-1">
                <span className="text-sm font-medium">Email</span>
                <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-medium">Password</span>
                <input className="input" type={showPassword ? "text" : "password"} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
              <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
                <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
                Show password
              </label>
              <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                {loading ? "Signing in..." : "Sign in"}
              </button>
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
                <button type="button" className="auth-link" onClick={() => beginMode("forgot")}>
                  Forgot password?
                </button>
                <button type="button" className="auth-link" onClick={() => beginMode("magic")}>
                  Email me a sign-in link instead
                </button>
              </div>
            </form>
          ) : null}

          {mode === "signup" ? (
            <form onSubmit={handleSignup} className="mt-6 space-y-4">
              <label className="block space-y-1">
                <span className="text-sm font-medium">Email</span>
                <input className="input" type="email" required value={signup.email} onChange={(e) => setSignup((s) => ({ ...s, email: e.target.value }))} placeholder="you@example.com" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-sm font-medium">Password</span>
                  <input className="input" type={showPassword ? "text" : "password"} required minLength={8} value={signup.password} onChange={(e) => setSignup((s) => ({ ...s, password: e.target.value }))} />
                </label>
                <label className="block space-y-1">
                  <span className="text-sm font-medium">Confirm Password</span>
                  <input className="input" type={showPassword ? "text" : "password"} required minLength={8} value={signup.confirmPassword} onChange={(e) => setSignup((s) => ({ ...s, confirmPassword: e.target.value }))} />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
                <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
                Show passwords
              </label>
              <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                {loading ? "Creating account..." : "Create account"}
              </button>
              <p className="text-xs text-[var(--muted)]">
                That&apos;s all we need to start. We&apos;ll ask about your service after you&apos;re in. It takes about a minute.
              </p>
            </form>
          ) : null}

          {mode === "magic" ? (
            <form onSubmit={handleMagicLink} className="mt-6 space-y-4">
              <div className="alert-base alert-info">
                Email links may not open on some restricted networks, like a government computer. If the link doesn&apos;t work, sign in with your password.
              </div>
              <label className="block space-y-1">
                <span className="text-sm font-medium">Email</span>
                <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </label>
              <button type="submit" className="btn btn-primary w-full" disabled={loading || cooldownSeconds > 0}>
                {loading ? "Sending..." : cooldownSeconds > 0 ? `Retry in ${cooldownSeconds}s` : "Email me the link"}
              </button>
            </form>
          ) : null}

          {mode === "forgot" ? (
            <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
                            <label className="block space-y-1">
                <span className="text-sm font-medium">Email</span>
                <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </label>
              <button type="submit" className="btn btn-primary w-full" disabled={loading || cooldownSeconds > 0}>
                {loading ? "Sending..." : cooldownSeconds > 0 ? `Retry in ${cooldownSeconds}s` : "Email me a reset link"}
              </button>
            </form>
          ) : null}

          {mode === "update-password" ? (
            <form onSubmit={handleUpdatePassword} className="mt-6 space-y-4">
              <p className="text-sm text-[var(--muted)]">Enter a new password for your MilVector account.</p>
              <label className="block space-y-1">
                <span className="text-sm font-medium">New Password</span>
                <input className="input" type={showPassword ? "text" : "password"} required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </label>
              <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
                <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
                Show password
              </label>
              <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                {loading ? "Updating..." : "Update Password"}
              </button>
            </form>
          ) : null}

          {notificationText && <p className={`mt-4 ${notificationClass}`}>{notificationText}</p>}

          {mode === "password" ? (
            <p className="auth-switch">
              New to MilVector?{" "}
              <button type="button" className="auth-link" onClick={() => beginMode("signup")}>
                Create your free account
              </button>
            </p>
          ) : mode === "signup" ? (
            <p className="auth-switch">
              Already have an account?{" "}
              <button type="button" className="auth-link" onClick={() => beginMode("password")}>
                Sign in
              </button>
            </p>
          ) : mode === "magic" || mode === "forgot" ? (
            <p className="auth-switch">
              <button type="button" className="auth-link" onClick={() => beginMode("password")}>
                Back to sign in with a password
              </button>
            </p>
          ) : null}

          <p className="mt-6 text-sm text-[var(--muted)]">
            Need context first? <Link href="/platform" className="font-semibold text-[var(--accent)]">See how MilVector works</Link>
          </p>
        </div>
      </div>
    </section>
  );
}

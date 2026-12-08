"use client";

import { useEffect, useState } from "react";
import { FREQUENCIES, type Frequency } from "@/lib/reminder-frequency";

// Profile: how often MilVector may email reminders. Off unless the member
// picks Monthly or Weekly; it saves as soon as they pick.

export function ReminderSetting() {
  const [frequency, setFrequency] = useState<Frequency | null>(null);
  const [ready, setReady] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    void fetch("/api/reminders", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setReady(data?.ready !== false);
        setFrequency((data?.frequency as Frequency) ?? "off");
      })
      .catch(() => setFrequency("off"));
  }, []);

  async function choose(next: Frequency) {
    if (next === frequency || saving) return;
    const before = frequency;
    setFrequency(next);
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frequency: next }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSaving(false);
    if (!res?.ok) {
      setFrequency(before);
      setMessage({ kind: "error", text: typeof data?.error === "string" ? data.error : "That didn't save. Try again." });
      return;
    }
    setMessage({ kind: "ok", text: next === "off" ? "Reminder emails are off." : `Saved. You'll hear from us at most ${next === "weekly" ? "once a week" : "once a month"}, and only when something is new.` });
  }

  return (
    <section id="reminders" className="section-card scroll-mt-24">
      <h2 className="section-title">Reminder emails</h2>
      <p className="section-description">
        An email when items open on your plan, with a few articles that fit where you are. Nothing is sent in a week or month with nothing new.
      </p>
      {!ready ? (
        <p className="alert-base alert-info mt-4 text-sm">Reminder emails aren&apos;t switched on yet. Check back soon.</p>
      ) : (
        <div role="radiogroup" aria-label="How often" className="mt-4 grid gap-2 sm:grid-cols-3">
          {FREQUENCIES.map((f) => {
            const on = frequency === f.value;
            return (
              <button
                key={f.value}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={frequency === null || saving}
                onClick={() => void choose(f.value)}
                className="rounded-xl border p-4 text-left transition-colors"
                style={{ borderColor: on ? "var(--accent)" : "var(--line)", background: on ? "var(--accent-soft)" : "var(--surface)" }}
              >
                <p className="font-bold">{f.label}</p>
                <p className="mt-0.5 text-sm text-[var(--muted)]">{f.detail}</p>
              </button>
            );
          })}
        </div>
      )}
      {message ? (
        <p role={message.kind === "error" ? "alert" : "status"} className={`mt-3 text-sm ${message.kind === "error" ? "text-[var(--warn)]" : "text-[var(--accent)]"}`}>
          {message.text}
        </p>
      ) : null}
    </section>
  );
}

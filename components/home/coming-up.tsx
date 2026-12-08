"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useState } from "react";

// The next three dated items on the member's plan. Checking one off saves it
// the same way My Plan does; it stays on screen, checked, until the next visit.

export type ComingUpItem = { id: string; title: string; description: string | null; month: string };

export function ComingUp({ items, hasDate }: { items: ComingUpItem[]; hasDate: boolean }) {
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(id: string) {
    const completed = !done.has(id);
    const before = done;
    const next = new Set(done);
    if (completed) next.add(id);
    else next.delete(id);
    setDone(next);
    setSaving(id);
    setError(null);
    const res = await fetch("/api/transition-tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: id, completed }),
    }).catch(() => null);
    if (!res?.ok) {
      setDone(before);
      setError("That didn't save. Try again, or check it off on My Plan.");
    }
    setSaving(null);
  }

  return (
    <section aria-labelledby="home-coming-title" className="home-card home-coming">
      <div className="home-section-head home-coming-head">
        <h2 id="home-coming-title" className="home-h2">
          <span className="home-wide-only">Coming up on your plan</span>
          <span className="home-phone-only">Coming up</span>
        </h2>
        <Link href="/app/timeline" className="home-more-link">
          <span className="home-wide-only">See the whole plan</span>
          <span className="home-phone-only">Whole plan</span>
        </Link>
      </div>

      {!hasDate && !items.length ? (
        <p className="home-coming-empty">
          <Link href="/app/profile">Set your EAS date</Link> and the next items on your plan show here with real dates.
        </p>
      ) : !items.length ? (
        <p className="home-coming-empty">Nothing dated is left ahead of you. Open your plan to see what&apos;s still open.</p>
      ) : (
        <ul className="home-coming-list">
          {items.map((item) => {
            const checked = done.has(item.id);
            const canSave = !item.id.startsWith("fallback:");
            return (
              <li key={item.id} className="home-coming-item" data-done={checked || undefined}>
                {canSave ? (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    aria-label={`Done: ${item.title}`}
                    className="home-check"
                    onClick={() => toggle(item.id)}
                    disabled={saving === item.id}
                  >
                    {checked ? <Check size={14} strokeWidth={3} aria-hidden /> : null}
                  </button>
                ) : (
                  <span className="home-check" aria-hidden />
                )}
                <span className="home-coming-month">{item.month}</span>
                <span className="home-coming-text">
                  <span className="home-coming-title">{item.title}</span>
                  {item.description ? <span className="home-coming-desc">{item.description}</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {error ? (
        <p className="home-coming-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

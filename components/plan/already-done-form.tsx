"use client";

import { Check } from "lucide-react";
import { useState } from "react";

// The "What have you already done?" checklist. Sign-up shows it as its last,
// optional step; My Plan opens it in a sheet. It only checks boxes: nothing
// saves until the member presses the button.

export type AlreadyDoneOption = { id: string; label: string };

export function AlreadyDoneChecklist({
  questions,
  selected,
  onChange,
}: {
  questions: AlreadyDoneOption[];
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
}) {
  return (
    <ul className="already-done-list">
      {questions.map((q) => {
        const on = selected.has(q.id);
        return (
          <li key={q.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              className="already-done-item"
              data-on={on || undefined}
              onClick={() => {
                const next = new Set(selected);
                if (on) next.delete(q.id);
                else next.add(q.id);
                onChange(next);
              }}
            >
              <span className="plan-check" aria-hidden>
                {on ? <Check size={13} strokeWidth={3} /> : null}
              </span>
              <span>{q.label}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Saves answers; resolves to the new count of items checked off by the checklist, or an error message. */
export async function saveAlreadyDone(answers: string[]): Promise<{ ok: true; signupCount: number } | { ok: false; error: string }> {
  const res = await fetch("/api/plan/already-done", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers }),
  }).catch(() => null);
  const data = await res?.json().catch(() => ({}));
  if (!res?.ok) return { ok: false, error: typeof data?.error === "string" ? data.error : "That didn't save. Check your connection and try again." };
  return { ok: true, signupCount: Number(data?.signupCount ?? 0) };
}

/** My Plan's version: loads the current answers, saves, then reloads the plan. */
export function AlreadyDoneEditor({ questions, initial, onDone }: { questions: AlreadyDoneOption[]; initial: string[]; onDone: () => void }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    const result = await saveAlreadyDone([...selected]);
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onDone();
  }

  return (
    <div className="already-done">
      <p className="already-done-lead">Check what&apos;s behind you and those items get checked off on your plan. Uncheck one to put its items back.</p>
      <AlreadyDoneChecklist questions={questions} selected={selected} onChange={setSelected} />
      {error ? (
        <p className="plan-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="already-done-actions">
        <button type="button" className="plan-action-primary" onClick={() => void save()} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}

"use client";

import { useId, useState } from "react";

// The day a FITREP or EVAL's reporting period ends. MilVector reads it from
// the report at upload (lib/report-period.ts); the member checks it or fills it
// in here. My Plan's Service record lane is built from these dates.

export function ReportPeriodField({ documentId, value, onSaved }: { documentId: string; value: string | null; onSaved: (value: string | null) => void }) {
  const inputId = useId();
  const [draft, setDraft] = useState(value ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const changed = draft !== (value ?? "");

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/documents/${documentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period_end: draft || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error ?? "That date didn't save. Try again.");
        return;
      }
      onSaved(draft || null);
      setMessage("Saved. My Plan uses this date.");
    } catch {
      setMessage("That date didn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="report-period">
      <label htmlFor={inputId} className="report-period-label">
        {value ? "Period ended" : "When did this report's period end?"}
      </label>
      <div className="report-period-row">
        <input id={inputId} type="date" className="input h-9 w-auto text-sm" value={draft} onChange={(e) => setDraft(e.target.value)} />
        {changed ? (
          <button type="button" className="btn btn-primary !min-h-9 !py-1 text-xs" onClick={() => void save()} disabled={saving}>
            {saving ? "Saving…" : "Save date"}
          </button>
        ) : null}
      </div>
      <p className="report-period-hint" role={message ? "status" : undefined}>
        {message ?? (value ? "Read from the report's “To” date. Check it matches." : "It's the “To” date on the report. My Plan uses it to show gaps in your record.")}
      </p>
    </div>
  );
}

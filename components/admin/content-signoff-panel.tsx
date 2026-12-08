"use client";

import Link from "next/link";
import { useState } from "react";
import { CONTENT_LABELS, CONTENT_VERSIONS, type ContentKey, type SignoffRow } from "@/lib/content-signoff";

// Admin: content sign-off (docs/SHELL_REDESIGN_PRD.md, section 9). Content
// that makes a factual or legal claim is built hidden. Read the review sheet
// and the page itself, then turn it on here; that is the sign-off, recorded
// with your email, the time and the version.

const day = (iso: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));

function SignoffRowView({ initial }: { initial: SignoffRow }) {
  const meta = CONTENT_LABELS[initial.content_key];
  const built = CONTENT_VERSIONS[initial.content_key] !== "not-built";
  const [row, setRow] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [counsel, setCounsel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function flip(live: boolean) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/content-signoff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: row.content_key, live, counselReviewed: counsel }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "That did not save. Try again.");
        return;
      }
      setRow({ ...row, ...(data.row as Partial<SignoffRow>) });
      setConfirming(false);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold">{meta.title}</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">{meta.detail}</p>
          <p className="mt-1 text-sm">
            {!built ? (
              "Not built yet."
            ) : row.live ? (
              <>
                <strong>Live.</strong> Signed off
                {row.signed_off_at ? <span suppressHydrationWarning> {day(row.signed_off_at)}</span> : null}
                {row.version ? ` (version ${row.version})` : null}
                {meta.needsCounsel ? (row.counsel_reviewed ? ", counsel reviewed." : ", counsel review not recorded.") : "."}
              </>
            ) : (
              <>
                <strong>Hidden.</strong> Only you see it. Review sheet: <code className="text-xs">{meta.reviewSheet}</code>
              </>
            )}
          </p>
        </div>
        {built && !confirming ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href={meta.preview} className="btn btn-secondary text-sm">
              Read it
            </Link>
            {row.live ? (
              <button type="button" className="btn btn-secondary text-sm" disabled={busy} onClick={() => void flip(false)}>
                {busy ? "Hiding…" : "Hide again"}
              </button>
            ) : (
              <button type="button" className="btn btn-primary text-sm" disabled={busy} onClick={() => setConfirming(true)}>
                Sign off and publish
              </button>
            )}
          </div>
        ) : null}
      </div>
      {confirming ? (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-sm font-medium">Publish version {CONTENT_VERSIONS[row.content_key]} of the {meta.title} to everyone? This records you as signing it off.</p>
          {meta.needsCounsel ? (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={counsel} onChange={(e) => setCounsel(e.target.checked)} />
              Counsel has reviewed this version.
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary text-sm" disabled={busy || (meta.needsCounsel && !counsel)} onClick={() => void flip(true)}>
              {busy ? "Publishing…" : "Yes, sign off"}
            </button>
            <button type="button" className="btn btn-secondary text-sm" disabled={busy} onClick={() => setConfirming(false)}>
              Not yet
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p className="alert-base alert-error mt-3" role="alert">
          {error}
        </p>
      ) : null}
    </li>
  );
}

export function ContentSignoffPanel({ rows }: { rows: SignoffRow[] | null }) {
  const order: ContentKey[] = ["terms", "while_you_serve"];
  return (
    <section className="section-card" aria-labelledby="content-signoff-title">
      <h2 id="content-signoff-title" className="section-title">
        Content sign-off
      </h2>
      {rows ? (
        <>
          <p className="section-description">
            Pages that make a factual or legal claim stay hidden until you publish them here. Read the review sheet and the page itself first.
          </p>
          <ul className="mt-4 grid gap-3">
            {order.flatMap((key) => {
              const row = rows.find((entry) => entry.content_key === key);
              return row ? [<SignoffRowView key={key} initial={row} />] : [];
            })}
          </ul>
        </>
      ) : (
        <p className="section-description">The sign-off switches need migration 0047 run in Supabase first. Until then the Terms of Use stay hidden.</p>
      )}
    </section>
  );
}

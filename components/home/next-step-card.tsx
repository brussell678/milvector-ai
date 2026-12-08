"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { FITREP_SNOOZE_COOKIE, FITREP_SNOOZE_DAYS } from "@/lib/next-step";

// The one glowing card on Home. A deadline offers "Already done?"; the FITREP
// prompt offers "Nothing new yet", which hides it for 30 days on this device.

export function NextStepCard({
  label,
  detail,
  href,
  deadline,
  snooze,
}: {
  label: string;
  detail?: string;
  href: string;
  deadline?: boolean;
  snooze?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function snoozePrompt() {
    document.cookie = `${FITREP_SNOOZE_COOKIE}=1; Max-Age=${FITREP_SNOOZE_DAYS * 86_400}; Path=/; SameSite=Lax`;
    startTransition(() => router.refresh());
  }

  return (
    <section aria-labelledby="home-next-title" className="home-next">
      <p className="home-next-kicker">{deadline ? "TIME-SENSITIVE" : "DO THIS NEXT"}</p>
      <h2 id="home-next-title" className="home-next-title">
        {label}
      </h2>
      {detail ? <p className="home-next-detail">{detail}</p> : null}
      <div className="home-next-actions">
        <Link href={href} className="home-next-primary">
          {snooze ? label.replace(/^Add your latest /, "Upload ") : label}
        </Link>
        {snooze ? (
          <button type="button" className="home-next-secondary" onClick={snoozePrompt} disabled={pending}>
            Nothing new yet
          </button>
        ) : deadline ? (
          <Link href="/app/timeline" className="home-next-secondary">
            Already done? Check it off on your plan
          </Link>
        ) : null}
      </div>
    </section>
  );
}

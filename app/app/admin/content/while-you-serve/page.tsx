import { redirect } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { isAdminEmail } from "@/lib/auth";
import { LANES, laneOf } from "@/lib/plan";
import { supabaseServer } from "@/lib/supabase/server";
import { toolTitleFor } from "@/lib/tools/registry";
import content from "@/data/while-you-serve-tasks.json";

// The "While you serve" items as one page to read before signing them off.
// It renders the same file My Plan does, so what you read is what members get.

type Item = (typeof content.tasks)[number] & { action_href?: string; action_label?: string };
type Source = { label: string; url?: string; file?: string };

function appears(item: Item) {
  const start = item.days_after_start === 0 ? "the day the plan starts" : `${item.days_after_start} days after the plan starts`;
  return item.window_days ? `Opens ${start} and stays open ${item.window_days} days.` : `Dated ${start}.`;
}

function button(item: Item): { label: string; href: string } | null {
  if (item.tool_link) {
    const title = toolTitleFor(item.tool_link);
    return title ? { label: `Open ${title}`, href: item.tool_link } : null;
  }
  return item.action_href && item.action_label ? { label: item.action_label, href: item.action_href } : null;
}

export default async function WhileYouServeReview() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  if (!isAdminEmail(user.email)) redirect("/app");

  const items = content.tasks as Item[];

  return (
    <main className="page-shell">
      <PageHeader
        title="While you serve: review"
        line={`Version ${content.version}. The ${items.length} plan items exactly as members will read them.`}
        actions={[
          { href: "/app/admin", label: "Back to admin" },
          { href: "/app/timeline", label: "See them on My Plan" },
        ]}
      />

      <section className="section-card space-y-3">
        <h2 className="section-title">Who sees them, and when</h2>
        <p className="text-sm leading-6 text-[var(--text-2)]">{content.howDatesWork}</p>
        <p className="alert-base alert-info text-sm">
          Known issue, tabled for the plan dates review: these dates don&apos;t yet check EAS or the order of other tasks. Members more than two years out have
          room for all seven before EAS. The admin preview is dated from today, so an admin close to EAS sees some land after it.
        </p>
      </section>

      <ol className="space-y-4">
        {items.map((item, index) => {
          const lane = LANES.find((l) => l.id === laneOf(item.category));
          const action = button(item);
          const sources = (item.sources ?? []) as Source[];
          return (
            <li key={item.external_id} className="section-card space-y-3" style={{ ["--lane" as string]: lane?.color }}>
              <p className="plan-detail-lane">
                <span className="plan-lane-dot" aria-hidden />
                {index + 1}. {lane?.label}
              </p>
              <h2 className="text-xl font-bold">{item.title}</h2>
              <p className="text-base leading-7">{item.description}</p>
              <dl className="grid gap-2 text-sm sm:grid-cols-[9rem_1fr]">
                <dt className="font-semibold text-[var(--muted)]">When</dt>
                <dd>{appears(item)}</dd>
                <dt className="font-semibold text-[var(--muted)]">Button</dt>
                <dd>
                  {action ? (
                    <Link href={action.href} className="font-semibold text-[var(--accent)] underline" target={/^https?:/.test(action.href) ? "_blank" : undefined}>
                      {action.label}
                    </Link>
                  ) : (
                    "None. The sources are the next step."
                  )}
                </dd>
                <dt className="font-semibold text-[var(--muted)]">Sources</dt>
                <dd>
                  {sources.length ? (
                    <ul className="space-y-1">
                      {sources.map((source) => (
                        <li key={source.label}>
                          {source.url ? (
                            <a href={source.url} target="_blank" rel="noreferrer" className="text-[var(--accent)] underline">
                              {source.label}
                            </a>
                          ) : (
                            <span>
                              {source.label}
                              {source.file ? <span className="text-[var(--muted)]"> (on file: {source.file})</span> : null}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    "None needed: no factual claim."
                  )}
                </dd>
              </dl>
            </li>
          );
        })}
      </ol>
    </main>
  );
}

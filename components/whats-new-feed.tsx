import type { SupabaseClient } from "@supabase/supabase-js";

// The What's New feed, shared by the public page (/whats-new) and the member
// page (/app/whats-new). Published rows are readable by anyone (0027 policy
// product_updates_read_published), so the public page needs no sign-in.

export type UpdateRow = {
  id: string;
  title: string;
  body: string;
  category: "new" | "improvement" | "fix" | string;
  is_user_requested: boolean;
  published_at: string;
};

const CATEGORY_LABEL: Record<string, string> = {
  new: "New",
  improvement: "Improved",
  fix: "Fixed",
};

export function formatUpdateDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric" }).format(new Date(iso));
}

export async function loadPublishedUpdates(supabase: SupabaseClient): Promise<UpdateRow[]> {
  const { data } = await supabase
    .from("product_updates")
    .select("id,title,body,category,is_user_requested,published_at")
    .eq("published", true)
    .order("published_at", { ascending: false })
    .limit(100);
  return (data ?? []) as UpdateRow[];
}

// One plain dated list in one card: date and labels, the title, what changed.
export function WhatsNewFeed({ updates }: { updates: UpdateRow[] }) {
  if (updates.length === 0) {
    return (
      <div className="tool-empty">
        <p className="font-medium">No updates posted yet</p>
        <p className="text-sm">Check back soon, or send an idea to help shape what comes next.</p>
      </div>
    );
  }
  return (
    <section className="section-card">
      <ol className="divide-y divide-[var(--line-soft)]">
        {updates.map((update) => (
          <li key={update.id} className="py-5 first:pt-0 last:pb-0">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted)]">
              <time dateTime={update.published_at}>{formatUpdateDate(update.published_at)}</time>
              <span className="tool-badge tool-badge-success" style={{ fontSize: "0.62rem" }}>
                {CATEGORY_LABEL[update.category] ?? "Update"}
              </span>
              {update.is_user_requested && (
                <span className="rounded-full border border-[var(--accent)] px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-wide text-[var(--accent)]">
                  Requested by a user
                </span>
              )}
            </p>
            <h2 className="mt-1.5 text-base font-bold leading-tight">{update.title}</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--muted)]">{update.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

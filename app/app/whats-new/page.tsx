import { WhatsNewFeed, formatUpdateDate, loadPublishedUpdates } from "@/components/whats-new-feed";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";

// The member view of What's New. The same feed is public at /whats-new.
export default async function WhatsNewPage() {
  const supabase = await supabaseServer();
  const updates = await loadPublishedUpdates(supabase);
  const latest = updates[0];

  return (
    <main className="page-shell">
      <PageHeader title="What's New" line={latest ? `Every change we ship to MilVector, dated and in plain terms. Last update: ${formatUpdateDate(latest.published_at)}.` : "Every change we ship to MilVector, dated and in plain terms."} actions={[{ href: "/app/feedback", label: "Send an idea or issue" }]} />

      <section className="tool-section">
        <WhatsNewFeed updates={updates} />
      </section>
    </main>
  );
}

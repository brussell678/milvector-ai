import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { isAdminEmail } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { UpdatesManager, type ExistingUpdate, type FeedbackOption } from "@/components/admin/updates-manager";

export default async function AdminUpdatesPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth");
  if (!isAdminEmail(user.email)) redirect("/app");

  const [{ data: updates }, { data: feedback }] = await Promise.all([
    supabase
      .from("product_updates")
      .select("id,title,body,category,is_user_requested,linked_feedback_id,published,published_at,created_at")
      .order("published_at", { ascending: false })
      // Posted updates fold by month, so a long history stays short on screen.
      .limit(300),
    supabase
      .from("feedback")
      .select("id,message,feedback_type,email,status,created_at")
      .neq("status", "archived")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const feedbackOptions: FeedbackOption[] = ((feedback ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    label: `${String(row.feedback_type ?? "general")} · ${String(row.message ?? "").slice(0, 70)}${
      String(row.message ?? "").length > 70 ? "…" : ""
    }`,
    hasEmail: !!row.email,
    status: String(row.status ?? "new"),
  }));

  return (
    <main className="page-shell">
      <PageHeader
        title="What's New"
        line="Publish the drafts waiting for you, look back at what members have seen, or write a new update. Linking a support case marks it resolved and emails the reporter that their request is live."
        actions={[{ href: "/app/admin", label: "Back to admin" }]}
      />
      <section className="section-card">

        <UpdatesManager
          initialUpdates={(updates ?? []) as ExistingUpdate[]}
          feedbackOptions={feedbackOptions}
          now={new Date().toISOString()}
        />
      </section>
    </main>
  );
}

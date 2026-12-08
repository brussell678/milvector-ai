import { notFound } from "next/navigation";
import { RetirementInvitationBuilder } from "@/components/retirement-invitation-builder";
import { inviteBuilderEnabled } from "@/lib/invites/access";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";

export default async function RetirementInvitationPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !inviteBuilderEnabled(user.email)) notFound();

  // The full introduction is for someone deciding whether to start. Once a
  // page exists it would push the builder a screen down on every visit, so a
  // returning host gets a one-line header instead. A failed lookup shows the
  // introduction, which is harmless.
  const { count } = await supabase.from("retirement_invites").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  const returning = (count ?? 0) > 0;

  return (
    <main className="page-shell">
      {returning ? (
        <PageHeader title="Your retirement invitation" />
      ) : (
        <PageHeader title="Retirement Invitation Builder" line="One page for your retirement, shared with a link or a scan." />
      )}

      <RetirementInvitationBuilder />
    </main>
  );
}

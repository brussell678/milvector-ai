import { notFound } from "next/navigation";
import { BusinessCardBuilder } from "@/components/business-card-builder";
import { cardBuilderEnabled } from "@/lib/cards/access";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";

export default async function BusinessCardPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !cardBuilderEnabled(user.email)) notFound();

  return (
    <main className="page-shell">
      <PageHeader title="Digital Business Card" line="One card you never run out of, shared with a scan or a tap." />

      <BusinessCardBuilder />
    </main>
  );
}

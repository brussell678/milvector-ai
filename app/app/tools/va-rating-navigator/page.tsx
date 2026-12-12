import { redirect } from "next/navigation";
import { VaChat } from "@/components/chat/va-chat";
import { DecisionGate } from "@/components/tools/decision-notice";
import { ackStatus } from "@/lib/legal/acknowledgments";
import { supabaseServer } from "@/lib/supabase/server";

// The VA Rating Navigator, a chat (docs/CHAT_TOOLS_PLAN.md, 4.1; its classic
// page retired in AI Tools Phase 7). A member confirms the Decide notice once
// first (lib/legal/decision-notice.ts).
export default async function VaRatingNavigatorPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const required = (await ackStatus(supabase, user.id, "va")) === "needed";
  return (
    <DecisionGate tool="va" kicker="VA RATING NAVIGATOR" title="How VA would rate each condition you claim" required={required}>
      <VaChat userId={user.id} />
    </DecisionGate>
  );
}

import { redirect } from "next/navigation";
import { SbpChat } from "@/components/chat/sbp-chat";
import { DecisionGate } from "@/components/tools/decision-notice";
import { ackStatus } from "@/lib/legal/acknowledgments";
import { supabaseServer } from "@/lib/supabase/server";

// The SBP Decision Advisor, a chat (docs/CHAT_TOOLS_PLAN.md, Phase 5; its
// classic page retired in AI Tools Phase 7). A member confirms the Decide
// notice once first (lib/legal/decision-notice.ts).
export default async function SbpAdvisorPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const required = (await ackStatus(supabase, user.id, "sbp")) === "needed";
  return (
    <DecisionGate tool="sbp" kicker="SBP DECISION ADVISOR" title="The Survivor Benefit Plan, with your real numbers" required={required}>
      <SbpChat userId={user.id} />
    </DecisionGate>
  );
}

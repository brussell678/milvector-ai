// What the member has already done in MilVector's tools, for the plan items
// those tools check off (lib/plan-auto.ts). Counts only, one query each.

import type { SupabaseClient } from "@supabase/supabase-js";
import { NO_SIGNALS, type ToolSignals } from "@/lib/plan-auto";

async function has(query: PromiseLike<{ count: number | null; error: unknown }>): Promise<boolean> {
  const { count, error } = await query;
  return !error && (count ?? 0) > 0;
}

export async function loadToolSignals(client: SupabaseClient, userId: string): Promise<ToolSignals> {
  const head = { count: "exact" as const, head: true };
  try {
    const [draft, uploaded, linkedin, mos, card, invite] = await Promise.all([
      // A master resume MilVector built, or one the member uploaded (the same rule as Home).
      has(client.from("resume_artifacts").select("*", head).eq("user_id", userId).in("artifact_type", ["master_resume", "master_bullets"])),
      has(client.from("documents").select("*", head).eq("user_id", userId).eq("doc_type", "MASTER_RESUME").eq("text_extracted", true)),
      has(client.from("linkedin_profiles").select("*", head).eq("user_id", userId)),
      has(
        client
          .from("tool_runs")
          .select("*", head)
          .eq("user_id", userId)
          .eq("tool_name", "mos_translator")
          .eq("status", "success")
          .is("input_json->>_refunded", null)
          .is("input_json->>_intake", null)
      ),
      has(client.from("business_cards").select("*", head).eq("user_id", userId).eq("published", true).eq("suspended", false)),
      has(client.from("retirement_invites").select("*", head).eq("user_id", userId).eq("published", true).eq("suspended", false)),
    ]);
    return { masterResume: draft || uploaded, linkedinProfile: linkedin, mosRun: mos, businessCard: card, invitation: invite };
  } catch {
    return NO_SIGNALS;
  }
}

/**
 * Tasks the member marked not done after a tool checked them off. Null when
 * migration 0052 has not run, which turns the tool check-offs off.
 */
export async function loadDismissals(client: SupabaseClient, userId: string): Promise<Set<string> | null> {
  const { data, error } = await client.from("plan_auto_check_dismissals").select("task_id").eq("user_id", userId);
  if (error) return null;
  return new Set(((data ?? []) as { task_id: string }[]).map((row) => row.task_id));
}

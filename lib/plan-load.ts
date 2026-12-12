// Everything a member's plan is built from (lib/tools/member-plan.ts), loaded
// the same way for Home, My Plan and the AI Tools page.

import type { SupabaseClient } from "@supabase/supabase-js";
import { getTransitionTaskFallbacks } from "@/lib/transition-data";
import { readSignoffs } from "@/lib/content-signoff";
import { loadDismissals, loadToolSignals } from "@/lib/plan-signals";
import type { DashboardTask } from "@/components/dashboard/types";

export const PLAN_TASK_COLUMNS =
  "id,external_id,title,description,category,phase_month,days_before_event,tool_link,knowledge_article,assistance_type,assistance_ref,assistance_notes,transition_supporting_tasks(id,title,description,order_index)";

export async function loadPlanInputs(supabase: SupabaseClient, userId: string) {
  const [tasksRes, completedRes, fallbacks, signoffs, signals, dismissed] = await Promise.all([
    supabase.from("transition_tasks").select(PLAN_TASK_COLUMNS).eq("task_type", "milestone").order("days_before_event", { ascending: false, nullsFirst: false }),
    supabase.from("transition_task_completions").select("task_id").eq("user_id", userId),
    getTransitionTaskFallbacks(),
    readSignoffs(),
    loadToolSignals(supabase, userId),
    loadDismissals(supabase, userId),
  ]);
  return {
    tasks: (tasksRes.data ?? []) as DashboardTask[],
    /** Checked by hand or at sign-up; the tool check-offs are added by memberPlan. */
    completedTaskIds: ((completedRes.data ?? []) as { task_id: string }[]).map((row) => row.task_id),
    fallbacks,
    signoffs,
    wys: signoffs?.find((row) => row.content_key === "while_you_serve"),
    signals,
    dismissed,
  };
}

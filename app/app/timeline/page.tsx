import { supabaseServer } from "@/lib/supabase/server";
import { getTransitionTaskFallbacks, mergeDashboardTasks } from "@/lib/transition-data";
import { toolLinkVisible } from "@/lib/tools/preview";
import { isAdminEmail } from "@/lib/auth";
import { readSignoffs } from "@/lib/content-signoff";
import { isMissingColumn } from "@/lib/db-errors";
import { planVisibility, visiblePlanTasks } from "@/lib/plan";
import { buildPlan, type ReportInput } from "@/lib/plan-teep";
import { PlanTeep } from "@/components/plan/plan-teep";
import type { DashboardTask } from "@/components/dashboard/types";

export default async function TimelinePage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const reportsQuery = (fields: string) =>
    supabase.from("documents").select(fields).eq("user_id", user.id).in("doc_type", ["FITREP", "EVAL"]);

  const [profileRes, tasksRes, completedRes, taskFallbacks, signoffs, reportsFirst] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("transition_tasks")
      .select(
        "id,external_id,title,description,category,phase_month,days_before_event,tool_link,knowledge_article,assistance_type,assistance_ref,assistance_notes,transition_supporting_tasks(id,title,description,order_index)"
      )
      .eq("task_type", "milestone"),
    supabase.from("transition_task_completions").select("task_id").eq("user_id", user.id),
    getTransitionTaskFallbacks(),
    readSignoffs(),
    reportsQuery("id,doc_type,period_end,created_at"),
  ]);

  // period_end arrives with migration 0048; until then, place reports by upload date.
  let reports = (reportsFirst.data ?? []) as unknown as ReportInput[];
  if (isMissingColumn(reportsFirst.error, "period_end")) {
    const { data } = await reportsQuery("id,doc_type,created_at");
    reports = ((data ?? []) as unknown as Omit<ReportInput, "period_end">[]).map((r) => ({ ...r, period_end: null }));
  }

  const profile = profileRes.data;
  const easDate: string | null = profile?.eas_date ?? profile?.separation_date ?? null;
  const wys = signoffs?.find((row) => row.content_key === "while_you_serve");
  const visibility = planVisibility({
    isAdmin: isAdminEmail(user.email),
    wysLive: wys?.live === true,
    wysSignedOffAt: wys?.signed_off_at,
    joinedAt: profile?.created_at ?? user.created_at,
    easDate,
  });

  const tasks = visiblePlanTasks(
    mergeDashboardTasks((tasksRes.data ?? []) as DashboardTask[], taskFallbacks, (href) => toolLinkVisible(href, user.email)),
    visibility.showWhileYouServe
  );

  const model = buildPlan({
    tasks,
    completedIds: new Set((completedRes.data ?? []).map((x) => x.task_id as string)),
    ctx: { easDate, planStart: visibility.planStart },
    reports,
    profile: { branch: profile?.branch ?? null, rank: profile?.rank ?? null, component: profile?.service_component ?? null },
    preview: visibility.preview,
  });

  return (
    <main className="page-shell">
      <PlanTeep model={model} initialCompleted={(completedRes.data ?? []).map((x) => x.task_id as string)} />
    </main>
  );
}

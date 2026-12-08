import { supabaseServer } from "@/lib/supabase/server";
import { getLibraryLinkFallbacks, getTransitionTaskFallbacks, mergeDashboardTasks, mergeLibraryLinks } from "@/lib/transition-data";
import { toolLinkVisible } from "@/lib/tools/preview";
import { daysUntilDate, phaseMonthFromDays } from "@/lib/timeline";
import { TimelinePhaseBoard } from "@/components/dashboard/TimelinePhaseBoard";
import type { DashboardLink, DashboardTask } from "@/components/dashboard/types";
import { PageHeader } from "@/components/layout/page-header";

export default async function TimelinePage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [profileRes, tasksRes, completedRes, linksRes, taskFallbacks, linkFallbacks] = await Promise.all([
    supabase.from("profiles").select("eas_date,separation_date").eq("id", user.id).maybeSingle(),
    supabase
      .from("transition_tasks")
      .select(
        "id,external_id,title,description,category,phase_month,days_before_event,tool_link,knowledge_article,assistance_type,assistance_ref,assistance_notes,transition_supporting_tasks(id,title,description,order_index)"
      )
      .eq("task_type", "milestone")
      .order("phase_month", { ascending: false })
      .order("days_before_event", { ascending: false, nullsFirst: false })
      .order("title", { ascending: true }),
    supabase.from("transition_task_completions").select("task_id").eq("user_id", user.id),
    supabase.from("library_links").select("id,external_id,title,category,description,url,source").eq("review_status", "ready").order("title", { ascending: true }),
    getTransitionTaskFallbacks(),
    getLibraryLinkFallbacks(),
  ]);

  const tasks = mergeDashboardTasks((tasksRes.data ?? []) as DashboardTask[], taskFallbacks, (href) => toolLinkVisible(href, user.email));
  const completedTaskIds = (completedRes.data ?? []).map((x) => x.task_id);
  const links = mergeLibraryLinks((linksRes.data ?? []) as DashboardLink[], linkFallbacks);
  const easDate = profileRes.data?.eas_date ?? profileRes.data?.separation_date ?? null;
  const currentPhaseMonth = phaseMonthFromDays(daysUntilDate(easDate));

  return (
    <main className="page-shell">
      <PageHeader title="My Plan" line="Every milestone on the road to your date. Check tasks off as you go." />

      <TimelinePhaseBoard
        tasks={tasks}
        initialCompletedTaskIds={completedTaskIds}
        links={links}
        currentPhaseMonth={currentPhaseMonth}
      />
    </main>
  );
}

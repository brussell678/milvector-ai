import { supabaseServer } from "@/lib/supabase/server";
import { toolLinkVisible } from "@/lib/tools/preview";
import { isAdminEmail } from "@/lib/auth";
import { isMissingColumn } from "@/lib/db-errors";
import { loadPlanInputs } from "@/lib/plan-load";
import { loadKnowledgeIndex } from "@/lib/knowledge/load";
import { memberPlan } from "@/lib/tools/member-plan";
import { buildPlan, type ReportInput } from "@/lib/plan-teep";
import { PlanTeep, type AlreadyDoneProps } from "@/components/plan/plan-teep";
import { answersFromCompletions, offersAlreadyDone, questionsFor } from "@/lib/already-done";

export default async function TimelinePage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const reportsQuery = (fields: string) =>
    supabase.from("documents").select(fields).eq("user_id", user.id).in("doc_type", ["FITREP", "EVAL"]);

  const [profileRes, planInputs, reportsFirst, signupRes, knowledge] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    loadPlanInputs(supabase, user.id),
    reportsQuery("id,doc_type,period_end,created_at"),
    // Before migration 0049 there is no source column; this errors and counts nothing.
    supabase.from("transition_task_completions").select("task_id").eq("user_id", user.id).eq("source", "signup"),
    loadKnowledgeIndex(supabase),
  ]);

  // period_end arrives with migration 0048; until then, place reports by upload date.
  let reports = (reportsFirst.data ?? []) as unknown as ReportInput[];
  if (isMissingColumn(reportsFirst.error, "period_end")) {
    const { data } = await reportsQuery("id,doc_type,created_at");
    reports = ((data ?? []) as unknown as Omit<ReportInput, "period_end">[]).map((r) => ({ ...r, period_end: null }));
  }

  const profile = profileRes.data;
  const plan = memberPlan({
    profile,
    isAdmin: isAdminEmail(user.email),
    wys: planInputs.wys,
    userCreatedAt: user.created_at,
    tasks: planInputs.tasks,
    fallbacks: planInputs.fallbacks,
    completedTaskIds: planInputs.completedTaskIds,
    signals: planInputs.signals,
    dismissed: planInputs.dismissed,
    canOpen: (href) => toolLinkVisible(href, user.email),
    now: new Date(),
  });

  const model = buildPlan({
    tasks: plan.allMilestoneTasks,
    completedIds: plan.completedIds,
    autoChecked: plan.autoChecked,
    ctx: plan.ctx,
    reports,
    profile: { branch: profile?.branch ?? null, rank: profile?.rank ?? null, component: profile?.service_component ?? null },
    preview: plan.visibility.preview,
    knowledge,
  });

  // "What have you already done?" (lib/already-done.ts)
  const externalById = new Map(planInputs.tasks.map((t) => [t.id, t.external_id ?? ""]));
  const signupTasks = new Set(((signupRes.data ?? []) as { task_id: string }[]).map((r) => externalById.get(r.task_id) ?? "").filter(Boolean));
  const asked = questionsFor(profile?.separation_type);
  const alreadyDone: AlreadyDoneProps = {
    offered: offersAlreadyDone(profile?.career_stage),
    questions: asked.map(({ id, label }) => ({ id, label })),
    answers: answersFromCompletions(signupTasks, asked),
    signupCount: signupTasks.size,
  };
  const completedIds = [...plan.completedIds];

  return (
    <main className="page-shell">
      {/* Keyed so a saved checklist (router.refresh) starts from the new completions. */}
      <PlanTeep key={`${completedIds.length}:${signupTasks.size}`} model={model} initialCompleted={completedIds} alreadyDone={alreadyDone} />
    </main>
  );
}

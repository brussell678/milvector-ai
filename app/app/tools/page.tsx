import { supabaseServer } from "@/lib/supabase/server";
import { toolLinkVisible, toolVisible } from "@/lib/tools/preview";
import { toolGroups, type ChecksState } from "@/lib/tools/registry";
import { ToolGroup } from "@/components/tools/tool-group";
import { memberPicks, memberPlan } from "@/lib/tools/member-plan";
import { aiToolsNav } from "@/lib/nav";
import { isAdminEmail } from "@/lib/auth";
import { readSignoffs } from "@/lib/content-signoff";
import { getTransitionTaskFallbacks } from "@/lib/transition-data";
import { chatEnabled } from "@/lib/chat/access";
import { CHAT_TOOLS } from "@/lib/chat/tools";
import { ACCOUNT_CHAT_TOOLS, keptSince, RECENT_LIST, SUMMARY_COLUMNS, toSummary, type ConversationSummary } from "@/lib/chat/conversations";
import { JOB_COLUMNS, jobList, JOBS_LIST } from "@/lib/jobs/list";
import type { DashboardTask } from "@/components/dashboard/types";
import { PageHeader } from "@/components/layout/page-header";
import { SavedChatList } from "@/components/chat/saved-chats";
import { ToolPicks } from "@/components/home/tool-picks";
import { StartBox } from "@/components/tools/start-box";
import { JobList } from "@/components/tools/job-list";

// The AI Tools page (docs/AI_TOOLS_PRD.md, Phase 4): one box that routes a job
// or an MOS with no AI, the start tools for where the member is (the same
// three as Home), their jobs, their other chats, then every tool by moment.

type ArtifactRow = { artifact_type: string };

// ─── Page ─────────────────────────────────────────────────────────────

export default async function ToolsPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const now = new Date();

  const [artifactsRes, docsRes, profileRes, uploadedMasterRes, chatsRes, jobsRes, evalsRes, tasksRes, completedRes, taskFallbacks, signoffs, jdChat, resumeChat] = await Promise.all([
    supabase.from("resume_artifacts").select("artifact_type").eq("user_id", user.id),
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("text_extracted", true)
      // A chat saved to My Files is not a record
      .neq("doc_type", "CHAT_TRANSCRIPT"),
    supabase.from("profiles").select("id, eas_date, separation_date, separation_type, career_stage, branch, rank, created_at").eq("id", user.id).maybeSingle(),
    // An uploaded master resume counts the same as one MilVector built
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("doc_type", "MASTER_RESUME")
      .eq("text_extracted", true),
    // Chats saved on the account that are not about a job (a job's chats open from Your jobs). None until 0050 runs.
    supabase
      .from("tool_conversations")
      .select(SUMMARY_COLUMNS)
      .eq("user_id", user.id)
      .in("tool", [...ACCOUNT_CHAT_TOOLS])
      .is("job_id", null)
      .gte("updated_at", keptSince())
      .order("updated_at", { ascending: false })
      .limit(RECENT_LIST),
    // The member's jobs, with each one's chats (0050).
    supabase
      .from("jobs")
      .select(`${JOB_COLUMNS}, chats:tool_conversations(id, tool, job_id, updated_at)`)
      .eq("user_id", user.id)
      .order("last_seen_at", { ascending: false })
      .limit(JOBS_LIST),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("user_id", user.id).in("doc_type", ["FITREP", "EVAL"]),
    supabase
      .from("transition_tasks")
      .select("id,external_id,title,description,category,phase_month,days_before_event,tool_link,knowledge_article,assistance_type,assistance_ref,assistance_notes,transition_supporting_tasks(id,title,description,order_index)")
      .eq("task_type", "milestone")
      .order("days_before_event", { ascending: false, nullsFirst: false }),
    supabase.from("transition_task_completions").select("task_id").eq("user_id", user.id),
    getTransitionTaskFallbacks(),
    readSignoffs(),
    chatEnabled(CHAT_TOOLS.jd_decoder.key, user.email),
    chatEnabled(CHAT_TOOLS.resume_targeter.key, user.email),
  ]);

  const savedChats: ConversationSummary[] = (chatsRes.data ?? []).flatMap((row) => toSummary(row) ?? []);
  type JobWithChats = Parameters<typeof jobList>[0][number] & { chats?: Parameters<typeof jobList>[1] | null };
  const jobRows = (jobsRes.data ?? []) as unknown as JobWithChats[];
  const jobs = jobList(jobRows, jobRows.flatMap((job) => job.chats ?? []).filter((chat) => chat.updated_at >= keptSince(now.getTime())));

  const canOpen = (href: string) => toolLinkVisible(href, user.email);
  const plan = memberPlan({
    profile: profileRes.data,
    isAdmin: isAdminEmail(user.email),
    wys: signoffs?.find((row) => row.content_key === "while_you_serve"),
    userCreatedAt: user.created_at,
    tasks: (tasksRes.data ?? []) as DashboardTask[],
    fallbacks: taskFallbacks,
    completedTaskIds: (completedRes.data ?? []).map((x) => x.task_id as string),
    canOpen,
    now,
  });
  const picks = memberPicks(plan, evalsRes.count ?? 0, canOpen);
  const toolCount = aiToolsNav((tool) => toolVisible(tool, user.email)).count;

  const artifacts: ArtifactRow[] = artifactsRes.data ?? [];
  const masterResumeCount =
    artifacts.filter((a) => a.artifact_type === "master_resume" || a.artifact_type === "master_bullets").length + (uploadedMasterRes.count ?? 0);
  const checks: ChecksState = {
    sources: (docsRes.count ?? 0) > 0,
    master: masterResumeCount > 0,
    profile: !!profileRes.data,
  };

  return (
    <main className="page-shell">
      <PageHeader title="AI Tools" line="Every tool works from your own record. Build your master resume first; the rest build on it." actions={[{ href: "/app/tools/fitrep-bullets", label: "Build Master Resume" }, { href: "/app/documents", label: "Upload Records" }]} />

      <StartBox
        jd={jdChat && canOpen("/app/tools/jd-decoder")}
        resume={resumeChat && canOpen("/app/tools/resume-targeter")}
        mos={canOpen("/app/tools/mos-translator")}
      />

      <ToolPicks picks={picks} toolCount={toolCount} title="Start here" allHref="#all-tools" />

      <JobList jobs={jobs} />

      <SavedChatList userId={user.id} initial={savedChats} />

      {/* ── Every tool, by career moment ──────────────────────────── */}
      <div id="all-tools" className="grid scroll-mt-20 gap-6">
        {toolGroups.map((group) => (
          <ToolGroup key={group.kicker} {...group} tools={group.tools.filter((tool) => toolVisible(tool, user.email))} checks={checks} />
        ))}
      </div>
    </main>
  );
}

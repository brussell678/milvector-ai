import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { FITREP_SNOOZE_COOKIE, homeStep } from "@/lib/next-step";
import { careerLine, greetingLine, monthYear } from "@/lib/career-line";
import { upcomingTasks } from "@/lib/plan-upcoming";
import { signedDaysUntil } from "@/lib/timeline";
import { getTransitionTaskFallbacks, mergeDashboardTasks } from "@/lib/transition-data";
import { toolLinkVisible, toolVisible } from "@/lib/tools/preview";
import { pickTools } from "@/lib/tools/picks";
import { aiToolsNav } from "@/lib/nav";
import { isAdminEmail } from "@/lib/auth";
import { readSignoffs } from "@/lib/content-signoff";
import { planVisibility, visiblePlanTasks } from "@/lib/plan";
import { reportWordFor } from "@/lib/eval-schedule";
import type { CareerStage, SeparationType } from "@/lib/career-stage";
import type { DashboardTask } from "@/components/dashboard/types";
import { HomeGreeting } from "@/components/home/home-greeting";
import { CareerLineCard } from "@/components/home/career-line";
import { ToolPicks } from "@/components/home/tool-picks";
import { NextStepCard } from "@/components/home/next-step-card";
import { ComingUp } from "@/components/home/coming-up";
import { CommunityCard, RecordCard, type CommunityThread } from "@/components/home/side-cards";

const COMING_UP_COUNT = 3;

/** "Alex" from "Alex Morgan", or from "Morgan, Alex". */
function firstNameOf(fullName: string | null | undefined): string | null {
  const name = fullName?.trim();
  if (!name) return null;
  if (name.includes(",")) return name.split(",")[1]?.trim().split(/\s+/)[0] || null;
  return name.split(/\s+/)[0] || null;
}

function latest(...dates: (string | null | undefined)[]): Date | null {
  const times = dates.filter((d): d is string => !!d).map((d) => new Date(d).getTime()).filter((t) => !Number.isNaN(t));
  return times.length ? new Date(Math.max(...times)) : null;
}

/** "today", "3 days ago", or "Oct 2026" for anything older than a month. */
function ageOf(iso: string, now: Date): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "active today";
  if (days === 1) return "active yesterday";
  if (days < 31) return `active ${days} days ago`;
  return `active ${monthYear(new Date(iso))}`;
}

export default async function DashboardPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;
  if (!user.user_metadata?.onboarded) redirect("/welcome");

  const now = new Date();
  const cookieStore = await cookies();
  const snoozed = cookieStore.has(FITREP_SNOOZE_COOKIE);

  const [profileRes, artifactsRes, docsCountRes, sourceDocsCountRes, toolRunsCountRes, uploadedMasterRes, evalsRes, tasksRes, completedRes, taskFallbacks, threadsRes, signoffs] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("resume_artifacts").select("artifact_type,updated_at").eq("user_id", user.id),
      supabase.from("documents").select("*", { count: "exact", head: true }).eq("user_id", user.id),
      supabase
        .from("documents")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .in("doc_type", ["FITREP", "EVAL", "VMET", "JST", "LINKEDIN_PROFILE", "OTHER"]),
      supabase.from("tool_runs").select("*", { count: "exact", head: true }).eq("user_id", user.id),
      // An uploaded master resume counts the same as one MilVector built
      supabase
        .from("documents")
        .select("updated_at", { count: "exact" })
        .eq("user_id", user.id)
        .eq("doc_type", "MASTER_RESUME")
        .eq("text_extracted", true)
        .order("updated_at", { ascending: false })
        .limit(1),
      // FITREPs and EVALs on file, and when the newest was added
      supabase
        .from("documents")
        .select("created_at", { count: "exact" })
        .eq("user_id", user.id)
        .in("doc_type", ["FITREP", "EVAL"])
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("transition_tasks")
        .select(
          "id,external_id,title,description,category,phase_month,days_before_event,tool_link,knowledge_article,assistance_type,assistance_ref,assistance_notes,transition_supporting_tasks(id,title,description,order_index)"
        )
        .eq("task_type", "milestone")
        .order("days_before_event", { ascending: false, nullsFirst: false }),
      supabase.from("transition_task_completions").select("task_id").eq("user_id", user.id),
      getTransitionTaskFallbacks(),
      supabase
        .from("message_board_posts")
        .select("id,title,last_activity_at")
        .is("parent_post_id", null)
        .eq("status", "active")
        .order("last_activity_at", { ascending: false })
        .limit(2),
      readSignoffs(),
    ]);

  const profile = profileRes.data;
  const easDate: string | null = profile?.eas_date ?? profile?.separation_date ?? null;
  const daysUntilEas = signedDaysUntil(easDate);
  const separationType = (profile?.separation_type ?? null) as SeparationType | null;
  const line = careerLine(easDate, (profile?.career_stage ?? null) as CareerStage | null, now);
  const firstName = firstNameOf(profile?.full_name);
  const evalWord = reportWordFor(profile?.branch ?? "USMC", profile?.rank);
  const evalPlural = evalWord === "evaluation" ? "Evaluations" : `${evalWord}s`;
  const wys = signoffs?.find((row) => row.content_key === "while_you_serve");
  const visibility = planVisibility({
    isAdmin: isAdminEmail(user.email),
    wysLive: wys?.live === true,
    wysSignedOffAt: wys?.signed_off_at,
    joinedAt: profile?.created_at ?? user.created_at,
    easDate,
    now,
  });

  const allMilestoneTasks = visiblePlanTasks(
    mergeDashboardTasks((tasksRes.data ?? []) as DashboardTask[], taskFallbacks, (href) => toolLinkVisible(href, user.email)),
    visibility.showWhileYouServe
  );
  const completedIds = new Set((completedRes.data ?? []).map((x) => x.task_id as string));
  const upcoming = upcomingTasks(allMilestoneTasks, completedIds, { easDate, planStart: visibility.planStart }, now);
  const doneExternalIds = new Set(
    allMilestoneTasks.filter((task) => completedIds.has(task.id) && task.external_id).map((task) => task.external_id as string)
  );

  const artifactRows = artifactsRes.data ?? [];
  const artifactTypes = new Set(artifactRows.map((row) => row.artifact_type));
  const uploadedMaster = uploadedMasterRes.data?.[0]?.updated_at ?? null;
  const hasMasterResume = artifactTypes.has("master_resume") || artifactTypes.has("master_bullets") || (uploadedMasterRes.count ?? 0) > 0;
  const hasTargetedResume = artifactTypes.has("targeted_resume");
  const hasSourceDocuments = (sourceDocsCountRes.count ?? 0) > 0;
  const evalCount = evalsRes.count ?? 0;
  const lastEvalUpload = evalsRes.data?.[0]?.created_at ? new Date(evalsRes.data[0].created_at) : null;
  const masterUpdated = latest(
    ...artifactRows.filter((row) => row.artifact_type === "master_resume" || row.artifact_type === "master_bullets").map((row) => row.updated_at as string),
    uploadedMaster
  );

  const step = homeStep({
    daysUntilEas,
    done: doneExternalIds,
    separating: separationType === "separate",
    profileExists: !!profile,
    hasSourceDocuments,
    hasMasterResume,
    hasTargetedResume,
    stageIndex: line.current,
    fitrep: { lastUpload: lastEvalUpload, snoozed, out: false, evalWord, now },
  });

  const toolNav = aiToolsNav((tool) => toolVisible(tool, user.email));
  const picks = pickTools({
    stageIndex: line.current,
    separationType,
    upcoming,
    canOpen: (href) => toolLinkVisible(href, user.email),
    context: { evalCount, evalWord },
  });

  const comingUp = upcoming.slice(0, COMING_UP_COUNT).map((task) => ({
    id: task.id,
    title: task.title,
    description: task.description,
    month: monthYear(task.date),
  }));

  const threads = threadsRes.data ?? [];
  const replyCounts = new Map<string, number>();
  if (threads.length) {
    const { data: replies } = await supabase
      .from("message_board_posts")
      .select("parent_post_id")
      .in(
        "parent_post_id",
        threads.map((thread) => thread.id)
      )
      .eq("status", "active");
    for (const reply of replies ?? []) replyCounts.set(reply.parent_post_id, (replyCounts.get(reply.parent_post_id) ?? 0) + 1);
  }
  const communityThreads: CommunityThread[] = threads.map((thread) => {
    const replies = replyCounts.get(thread.id) ?? 0;
    return {
      id: thread.id,
      title: thread.title ?? "Untitled thread",
      meta: `${replies} ${replies === 1 ? "reply" : "replies"} · ${ageOf(thread.last_activity_at, now)}`,
    };
  });

  const greeting = greetingLine(line, easDate, now);

  // Brand-new workspace: no uploads, no saved work, no tool runs yet.
  // One clear first move instead of a page of empty cards.
  const isNewUser = (docsCountRes.count ?? 0) === 0 && artifactRows.length === 0 && (toolRunsCountRes.count ?? 0) === 0;

  if (isNewUser) {
    const profileMos: string = profile?.mos ?? "";
    const translatorHref = profileMos ? `/app/tools/mos-translator?mos=${encodeURIComponent(profileMos)}` : "/app/tools/mos-translator";
    const deadline = "deadline" in step && step.deadline ? step : null;
    const startSteps = [
      {
        title: "See your experience translated",
        detail: profileMos
          ? `Your MOS (${profileMos}) is already loaded. One click shows the civilian jobs that match it.`
          : "Enter your MOS and see the civilian jobs that match your experience.",
        href: translatorHref,
        cta: "Translate my experience",
      },
      {
        title: "Upload your records",
        detail: `${evalPlural}, JST, or VMET. The AI builds from your real record, not a template.`,
        href: "/app/documents",
        cta: "Upload records",
      },
      {
        title: "Build your master resume",
        detail: "One master resume, built from your records. Every other tool uses it.",
        href: "/app/tools/fitrep-bullets",
        cta: "Open the builder",
      },
      {
        title: "Go after a real job",
        detail: "Decode a posting, build a targeted resume, and prep for the interview.",
        href: "/app/tools/resume-targeter",
        cta: "Target a job",
      },
    ];

    return (
      <main className="page-shell home">
        <HomeGreeting
          firstName={firstName}
          line={`Welcome aboard. ${line.current === null ? "Start by seeing what your military experience is worth in the civilian world." : greeting}`}
        />
        <CareerLineCard line={line} />
        {deadline ? (
          <NextStepCard label={deadline.label} detail={deadline.detail} href={deadline.href} deadline />
        ) : (
          <NextStepCard
            label="See your experience translated"
            detail="No forms, no homework. Start by seeing which civilian jobs your military experience already fits, and the rest of the path builds from there."
            href={translatorHref}
          />
        )}
        <section aria-labelledby="home-path-title" className="home-card home-path">
          <h2 id="home-path-title" className="home-h2">
            The path, start to finish
          </h2>
          <p className="home-path-line">Four steps. Do them in order, because each one makes the next one better.</p>
          <ol className="home-path-steps">
            {startSteps.map((item, index) => (
              <li key={item.href} className="home-path-step">
                <span className="home-path-num" aria-hidden>
                  {index + 1}
                </span>
                <span className="home-path-title">{item.title}</span>
                <span className="home-path-detail">{item.detail}</span>
                <Link href={item.href} className="home-more-link">
                  {item.cta}
                </Link>
              </li>
            ))}
          </ol>
        </section>
        <ComingUp items={comingUp} hasDate={line.hasDate} />
      </main>
    );
  }

  return (
    <main className="page-shell home">
      <HomeGreeting firstName={firstName} line={greeting} />
      <CareerLineCard line={line} />
      <div className="home-grid">
        <div className="home-picks-slot">
          <ToolPicks picks={picks} toolCount={toolNav.count} />
        </div>
        <div className="home-main-col">
          <NextStepCard
            label={step.label}
            detail={step.detail}
            href={step.href}
            deadline={"deadline" in step ? step.deadline : undefined}
            snooze={"snooze" in step ? step.snooze : undefined}
          />
          <ComingUp items={comingUp} hasDate={line.hasDate} />
        </div>
        <aside className="home-side-col" aria-label="Your record and community">
          <RecordCard
            evalLabel={evalPlural}
            evalCount={evalCount}
            masterUpdated={masterUpdated ? monthYear(masterUpdated) : null}
            certifications={profile?.civilian_certifications?.length ?? 0}
          />
          <CommunityCard threads={communityThreads} />
        </aside>
      </div>
    </main>
  );
}

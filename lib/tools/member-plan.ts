// The member's place in their plan, worked out the same way for Home and the
// AI Tools page so both pick the same start tools (lib/tools/picks.ts).
// Pure: the pages run the queries and pass the rows in.

import { careerLine, type CareerLine } from "@/lib/career-line";
import { upcomingTasks, type DatedTask } from "@/lib/plan-upcoming";
import { mergeDashboardTasks } from "@/lib/transition-data";
import { planVisibility, visiblePlanTasks } from "@/lib/plan";
import { reportWordFor } from "@/lib/eval-schedule";
import { pickTools, type ToolPick } from "@/lib/tools/picks";
import type { CareerStage, SeparationType } from "@/lib/career-stage";
import type { DashboardTask } from "@/components/dashboard/types";

export type MemberProfile = {
  eas_date?: string | null;
  separation_date?: string | null;
  separation_type?: string | null;
  career_stage?: string | null;
  branch?: string | null;
  rank?: string | null;
  created_at?: string | null;
} | null;

export type MemberPlanInput = {
  profile: MemberProfile;
  isAdmin: boolean;
  /** The while_you_serve sign-off row, if any. */
  wys: { live?: boolean | null; signed_off_at?: string | null } | undefined;
  userCreatedAt: string;
  tasks: DashboardTask[];
  fallbacks: Parameters<typeof mergeDashboardTasks>[1];
  completedTaskIds: string[];
  canOpen: (href: string) => boolean;
  now: Date;
};

export type MemberPlan = {
  easDate: string | null;
  separationType: SeparationType | null;
  line: CareerLine;
  evalWord: string;
  visibility: ReturnType<typeof planVisibility>;
  allMilestoneTasks: DashboardTask[];
  completedIds: Set<string>;
  upcoming: DatedTask<DashboardTask>[];
};

export function memberPlan(input: MemberPlanInput): MemberPlan {
  const { profile, now } = input;
  const easDate: string | null = profile?.eas_date ?? profile?.separation_date ?? null;
  const separationType = (profile?.separation_type ?? null) as SeparationType | null;
  const line = careerLine(easDate, (profile?.career_stage ?? null) as CareerStage | null, now);
  const evalWord = reportWordFor(profile?.branch ?? "USMC", profile?.rank);
  const visibility = planVisibility({
    isAdmin: input.isAdmin,
    wysLive: input.wys?.live === true,
    wysSignedOffAt: input.wys?.signed_off_at,
    joinedAt: profile?.created_at ?? input.userCreatedAt,
    easDate,
    now,
  });
  const allMilestoneTasks = visiblePlanTasks(
    mergeDashboardTasks(input.tasks, input.fallbacks, input.canOpen),
    visibility.showWhileYouServe
  );
  const completedIds = new Set(input.completedTaskIds);
  const upcoming = upcomingTasks(allMilestoneTasks, completedIds, { easDate, planStart: visibility.planStart }, now);
  return { easDate, separationType, line, evalWord, visibility, allMilestoneTasks, completedIds, upcoming };
}

/** The start tools for this member: the same three on Home and the AI Tools page. */
export function memberPicks(plan: MemberPlan, evalCount: number, canOpen: (href: string) => boolean): ToolPick[] {
  return pickTools({
    stageIndex: plan.line.current,
    separationType: plan.separationType,
    upcoming: plan.upcoming,
    canOpen,
    context: { evalCount, evalWord: plan.evalWord },
  });
}

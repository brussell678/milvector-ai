// My Plan as a TEEP (docs/SHELL_REDESIGN_PRD.md, Phase 4): lanes, task dates
// and who sees the "While you serve" items. Home and My Plan both date tasks
// here, so they never disagree.

import { parseDay } from "@/lib/career-line";

export type LaneId = "record" | "edu" | "career" | "tap" | "money";

export const LANES: { id: LaneId; label: string; color: string; soft: string }[] = [
  { id: "record", label: "Service record", color: "var(--accent)", soft: "var(--accent-soft)" },
  { id: "edu", label: "Education", color: "var(--lane-edu)", soft: "var(--lane-edu-soft)" },
  { id: "career", label: "Career", color: "var(--lane-career)", soft: "var(--lane-career-soft)" },
  { id: "tap", label: "TAP and admin", color: "var(--lane-tap)", soft: "var(--lane-tap-soft)" },
  { id: "money", label: "Money and benefits", color: "var(--lane-money)", soft: "var(--lane-money-soft)" },
];

const LANE_BY_CATEGORY: Record<string, LaneId> = {
  "service record": "record",
  education: "edu",
  employment: "career",
  administrative: "tap",
  financial: "money",
  "va benefits": "money",
  vabenefits: "money",
  "post-retirement": "money",
};

/** Every category lands in a lane; anything new defaults to TAP and admin. */
export function laneOf(category: string | null | undefined): LaneId {
  return LANE_BY_CATEGORY[(category ?? "").trim().toLowerCase()] ?? "tap";
}

/**
 * Tasks that are a window, not a day. The bar starts on the task date and runs
 * this many days. (The PRD said "ending at the task date"; the data says the
 * date is when the window opens: BDD opens 180 days out and closes at 90.)
 */
export const PLAN_WINDOWS: Record<string, number> = {
  "mv-0014": 90, // VA claim, Benefits Delivery at Discharge: 180 to 90 days before separation
  "mv-0061": 180, // SkillBridge: eligible to start 180 days out, runs to separation
};

export type PlanExtras = {
  /** Days after the plan starts ("While you serve" items), instead of before EAS. */
  days_after_start?: number | null;
  window_days?: number | null;
  /** Set on content that ships only after sign-off (lib/content-signoff.ts). */
  content_key?: string | null;
  short?: string | null;
  action_href?: string | null;
  action_label?: string | null;
  sources?: { label: string; url?: string; file?: string }[];
};

export type DatableTask = {
  external_id?: string | null;
  days_before_event: number | null;
} & PlanExtras;

export type PlanContext = {
  easDate: string | null | undefined;
  /** When the member's plan starts; "While you serve" items count from here. */
  planStart: Date;
};

const DAY = 86_400_000;

/** When a task starts, and when its window ends (null for a single day). */
export function taskDates(task: DatableTask, ctx: PlanContext): { start: Date; end: Date | null } | null {
  const window = task.window_days ?? (task.external_id ? PLAN_WINDOWS[task.external_id] : undefined) ?? null;
  let start: Date | null = null;
  if (task.days_after_start !== null && task.days_after_start !== undefined) {
    const base = Date.UTC(ctx.planStart.getUTCFullYear(), ctx.planStart.getUTCMonth(), ctx.planStart.getUTCDate());
    start = new Date(base + task.days_after_start * DAY);
  } else {
    const eas = parseDay(ctx.easDate);
    if (eas && task.days_before_event !== null && task.days_before_event !== undefined) start = new Date(eas.getTime() - task.days_before_event * DAY);
  }
  if (!start) return null;
  return { start, end: window ? new Date(start.getTime() + window * DAY) : null };
}

export const WHILE_YOU_SERVE = "while_you_serve";
const SERVING_DAYS = 730;

/**
 * Whether the member sees the "While you serve" items, and when their plan
 * starts. Live content shows to members more than 24 months out when their
 * plan starts (or with no EAS date). Admins always see it, as a preview.
 */
export function planVisibility(input: {
  isAdmin: boolean;
  wysLive: boolean;
  wysSignedOffAt: string | null | undefined;
  joinedAt: string | null | undefined;
  easDate: string | null | undefined;
  now?: Date;
}): { showWhileYouServe: boolean; planStart: Date; preview: boolean } {
  const now = input.now ?? new Date();
  const joined = input.joinedAt ? new Date(input.joinedAt) : now;
  const live = input.wysLive && input.wysSignedOffAt ? new Date(input.wysSignedOffAt) : null;
  // Before sign-off the admin previews it as if it went live today.
  const anchor = live ?? now;
  const planStart = new Date(Math.max(Number.isNaN(joined.getTime()) ? now.getTime() : joined.getTime(), anchor.getTime()));

  const eas = parseDay(input.easDate);
  const serving = !eas || eas.getTime() - planStart.getTime() > SERVING_DAYS * DAY;
  const forMembers = input.wysLive && serving;
  return { showWhileYouServe: forMembers || input.isAdmin, planStart, preview: input.isAdmin && !forMembers };
}

/** Drops content the member can't see yet. */
export function visiblePlanTasks<T extends PlanExtras>(tasks: T[], showWhileYouServe: boolean): T[] {
  return showWhileYouServe ? tasks : tasks.filter((task) => task.content_key !== WHILE_YOU_SERVE);
}

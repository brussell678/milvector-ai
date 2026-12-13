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

/** What a task's days count back from (transition_tasks.anchor_event). */
export type AnchorEvent = "EAS" | "TERMINAL" | "PTAD" | "CEREMONY" | "START";

export type PlanExtras = {
  /** Days after the plan starts ("While you serve" items), instead of before EAS. */
  days_after_start?: number | null;
  /** What days_before_event counts back from. Missing means EAS. */
  anchor_event?: AnchorEvent | null;
  /** External ids of tasks this one comes after: it never starts before them. */
  comes_after?: string[];
  window_days?: number | null;
  /** Set on content that ships only after sign-off (lib/content-signoff.ts). */
  content_key?: string | null;
  short?: string | null;
  action_href?: string | null;
  action_label?: string | null;
  sources?: { label: string; url?: string; file?: string }[];
  /** Only for members retiring: hidden when the profile says "separate". */
  retire_only?: boolean | null;
  /** Kept for its database row and any check, but never shown (a duplicate). */
  hidden?: boolean | null;
};

export type DatableTask = {
  external_id?: string | null;
  days_before_event: number | null;
} & PlanExtras;

export type PlanContext = {
  easDate: string | null | undefined;
  /** When the member's plan starts; "While you serve" items count from here. */
  planStart: Date;
  /** Dates from the member's profile that tasks can count back from. Each falls back to EAS. */
  anchors?: PlanAnchors;
};

export type PlanAnchors = {
  terminalLeaveStart?: string | null;
  ptadStart?: string | null;
  ceremonyDate?: string | null;
};

type AnchorProfile = {
  eas_date?: string | null;
  separation_date?: string | null;
  terminal_leave_start?: string | null;
  ptad_start?: string | null;
  retirement_ceremony_date?: string | null;
} | null | undefined;

/**
 * The one way every page and the reminder email build a member's plan
 * context, so none of them can leave the profile's dates out.
 */
export function planContextFor(profile: AnchorProfile, planStart: Date): PlanContext {
  return {
    easDate: profile?.eas_date ?? profile?.separation_date ?? null,
    planStart,
    anchors: {
      terminalLeaveStart: profile?.terminal_leave_start ?? null,
      ptadStart: profile?.ptad_start ?? null,
      ceremonyDate: profile?.retirement_ceremony_date ?? null,
    },
  };
}

/**
 * The day a task's days count back from. TERMINAL is the day the member stops
 * working: the earlier of PTAD and terminal leave. Every anchor the member has
 * not set falls back to EAS.
 */
function anchorDay(anchor: AnchorEvent | null | undefined, ctx: PlanContext): Date | null {
  const eas = parseDay(ctx.easDate);
  const a = ctx.anchors ?? {};
  const earliest = (...days: (string | null | undefined)[]) => {
    const parsed = days.map((day) => parseDay(day)).filter((day): day is Date => !!day);
    return parsed.length ? new Date(Math.min(...parsed.map((day) => day.getTime()))) : null;
  };
  switch (anchor) {
    case "TERMINAL":
      return earliest(a.ptadStart, a.terminalLeaveStart) ?? eas;
    case "PTAD":
      return parseDay(a.ptadStart) ?? earliest(a.terminalLeaveStart) ?? eas;
    case "CEREMONY":
      return parseDay(a.ceremonyDate) ?? eas;
    default:
      return eas;
  }
}

const DAY = 86_400_000;

/** When a task starts, and when its window ends (null for a single day). */
export function taskDates(task: DatableTask, ctx: PlanContext): { start: Date; end: Date | null } | null {
  const window = task.window_days ?? (task.external_id ? PLAN_WINDOWS[task.external_id] : undefined) ?? null;
  let start: Date | null = null;
  if (task.days_after_start !== null && task.days_after_start !== undefined) {
    const base = Date.UTC(ctx.planStart.getUTCFullYear(), ctx.planStart.getUTCMonth(), ctx.planStart.getUTCDate());
    start = new Date(base + task.days_after_start * DAY);
    // An in-service item has to happen while the member still serves: one that
    // would start at or after EAS is not shown, and a window ends at EAS.
    const eas = parseDay(ctx.easDate);
    if (eas) {
      if (start.getTime() >= eas.getTime()) return null;
      const end = window ? new Date(Math.min(start.getTime() + window * DAY, eas.getTime())) : null;
      return { start, end };
    }
  } else {
    const anchor = anchorDay(task.anchor_event, ctx);
    if (anchor && task.days_before_event !== null && task.days_before_event !== undefined) start = new Date(anchor.getTime() - task.days_before_event * DAY);
  }
  if (!start) return null;
  return { start, end: window ? new Date(start.getTime() + window * DAY) : null };
}

type OrderedTask = DatableTask & { id: string };

/**
 * Every task's dates for one member, keyed by task id. A task never starts
 * before a task it comes after (comes_after): when the member's own dates put
 * it earlier, it moves to that task's start, and its window moves with it.
 * Every page and the reminder email date tasks through here.
 */
export function planDates<T extends OrderedTask>(tasks: T[], ctx: PlanContext): Map<string, { start: Date; end: Date | null }> {
  const dates = new Map<string, { start: Date; end: Date | null }>();
  for (const task of tasks) {
    const own = taskDates(task, ctx);
    if (own) dates.set(task.id, own);
  }
  const byExternal = new Map(tasks.filter((task) => task.external_id).map((task) => [task.external_id as string, task.id]));
  // Each pass settles at least one more link of a chain; a cycle stops at the cap.
  for (let pass = 0; pass < tasks.length; pass++) {
    let moved = false;
    for (const task of tasks) {
      const mine = dates.get(task.id);
      if (!mine || !task.comes_after?.length) continue;
      let floor = mine.start.getTime();
      for (const before of task.comes_after) {
        const other = dates.get(byExternal.get(before) ?? "");
        if (other && other.start.getTime() > floor) floor = other.start.getTime();
      }
      if (floor > mine.start.getTime()) {
        const shift = floor - mine.start.getTime();
        dates.set(task.id, { start: new Date(floor), end: mine.end ? new Date(mine.end.getTime() + shift) : null });
        moved = true;
      }
    }
    if (!moved) break;
  }
  return dates;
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

/**
 * Drops what this member doesn't see: content not live for them yet, hidden
 * duplicates, and retiree-only items for a member who is separating.
 * "Unsure" and blank still see the retiree items.
 */
export function visiblePlanTasks<T extends PlanExtras>(
  tasks: T[],
  member: { showWhileYouServe: boolean; separationType?: string | null }
): T[] {
  const separating = member.separationType === "separate";
  return tasks.filter(
    (task) =>
      !task.hidden &&
      !(separating && task.retire_only) &&
      (member.showWhileYouServe || task.content_key !== WHILE_YOU_SERVE)
  );
}

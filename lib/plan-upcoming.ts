// Dated plan items for Home's "Coming up on your plan" and the AI tool picks.
// Dates come from lib/plan.ts (planDates: the member's anchor dates, or days
// after the plan starts for "While you serve" items), the same as My Plan.

import { planDates, type DatableTask, type PlanContext } from "@/lib/plan";

export type PlanTaskLike = DatableTask & {
  id: string;
  title: string;
  description: string | null;
  tool_link: string | null;
};

export type DatedTask<T extends PlanTaskLike = PlanTaskLike> = T & { date: Date };

/**
 * Incomplete tasks dated today or later, soonest first. A window still open
 * today counts, dated today. Past-due items live on My Plan; Home looks ahead.
 */
export function upcomingTasks<T extends PlanTaskLike>(
  tasks: T[],
  completedIds: ReadonlySet<string>,
  ctx: PlanContext,
  now: Date = new Date()
): DatedTask<T>[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const all = planDates(tasks, ctx);
  return tasks
    .filter((task) => !completedIds.has(task.id))
    .flatMap((task) => {
      const dates = all.get(task.id);
      if (!dates) return [];
      if (dates.start.getTime() >= today) return [{ ...task, date: dates.start }];
      if (dates.end && dates.end.getTime() >= today) return [{ ...task, date: new Date(today) }];
      return [];
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime() || a.title.localeCompare(b.title));
}

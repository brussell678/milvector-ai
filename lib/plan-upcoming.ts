// Dated plan items for Home's "Coming up on your plan" and the AI tool picks.
// A task's date is the EAS date minus its days_before_event (PRD 4.1). Tasks
// without days_before_event, or a member without an EAS date, have no date.

import { parseDay } from "@/lib/career-line";

export type PlanTaskLike = {
  id: string;
  title: string;
  description: string | null;
  days_before_event: number | null;
  tool_link: string | null;
};

export type DatedTask<T extends PlanTaskLike = PlanTaskLike> = T & { date: Date };

export function taskDate(easDate: string | null | undefined, daysBefore: number | null): Date | null {
  const eas = parseDay(easDate);
  if (!eas || daysBefore === null || daysBefore === undefined) return null;
  return new Date(eas.getTime() - daysBefore * 86_400_000);
}

/**
 * Incomplete tasks dated today or later, soonest first. Past-due items live
 * on My Plan; Home looks ahead.
 */
export function upcomingTasks<T extends PlanTaskLike>(
  tasks: T[],
  completedIds: ReadonlySet<string>,
  easDate: string | null | undefined,
  now: Date = new Date()
): DatedTask<T>[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return tasks
    .filter((task) => !completedIds.has(task.id))
    .flatMap((task) => {
      const date = taskDate(easDate, task.days_before_event);
      return date && date.getTime() >= today ? [{ ...task, date }] : [];
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime() || a.title.localeCompare(b.title));
}

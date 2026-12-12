import { LANES, laneOf, planDates, type DatableTask, type LaneId, type PlanContext } from "@/lib/plan";
import { whenText } from "@/lib/plan-teep";

// Reminder emails (docs/SHELL_REDESIGN_PRD.md 5.2, section 8 Q6). The member
// picks Off (the default), Monthly or Weekly. Each email carries:
// - plan items that opened since the last email, not yet done;
// - up to three Knowledge Base articles and Library links that fit what's on
//   their plan, never the same one twice;
// - at most every 90 days, one line asking if anything new is on file.
// A period with no new plan item and no unsent article sends nothing.
// Evaluations are never put on a calendar: the line asks, it doesn't nag.

import type { Frequency } from "@/lib/reminder-frequency";
export { FREQUENCIES, type Frequency } from "@/lib/reminder-frequency";

const PERIOD_DAYS: Record<Exclude<Frequency, "off">, number> = { weekly: 7, monthly: 30 };
const DAY = 86_400_000;
export const FITREP_NOTE_DAYS = 90;
const MAX_CONTENT = 3;

/** Whether a member's next email may go out now. */
export function isDue(frequency: Frequency, lastSent: string | null | undefined, now: Date): boolean {
  if (frequency === "off") return false;
  if (!lastSent) return true;
  return now.getTime() - new Date(lastSent).getTime() >= PERIOD_DAYS[frequency] * DAY - DAY / 2;
}

/** The start of the window an email covers: the last email, or one period back for the first. */
export function coversFrom(frequency: Exclude<Frequency, "off">, lastSent: string | null | undefined, now: Date): Date {
  return lastSent ? new Date(lastSent) : new Date(now.getTime() - PERIOD_DAYS[frequency] * DAY);
}

export type ReminderTask = DatableTask & { id: string; title: string; category: string | null };
export type OpenedItem = { title: string; when: string; lane: LaneId };

/** Plan items that opened after `since` and by `now`, and aren't done. */
export function openedSince(tasks: ReminderTask[], completedIds: ReadonlySet<string>, ctx: PlanContext, since: Date, now: Date): OpenedItem[] {
  const out: (OpenedItem & { at: number })[] = [];
  const all = planDates(tasks, ctx);
  for (const task of tasks) {
    if (completedIds.has(task.id)) continue;
    const dates = all.get(task.id);
    if (!dates) continue;
    const at = dates.start.getTime();
    if (at <= since.getTime() || at > now.getTime()) continue;
    out.push({ title: task.title, when: whenText(at, dates.end ? dates.end.getTime() : null), lane: laneOf(task.category), at });
  }
  return out.sort((a, b) => a.at - b.at || a.title.localeCompare(b.title)).map((item) => ({ title: item.title, when: item.when, lane: item.lane }));
}

/** Lanes of what's on the member's plan in the next 90 days, to pick fitting content. */
export function activeLanes(tasks: ReminderTask[], completedIds: ReadonlySet<string>, ctx: PlanContext, now: Date): Set<LaneId> {
  const lanes = new Set<LaneId>();
  const horizon = now.getTime() + 90 * DAY;
  const all = planDates(tasks, ctx);
  for (const task of tasks) {
    if (completedIds.has(task.id)) continue;
    const dates = all.get(task.id);
    if (!dates) continue;
    const end = (dates.end ?? dates.start).getTime();
    if (end >= now.getTime() - 30 * DAY && dates.start.getTime() <= horizon) lanes.add(laneOf(task.category));
  }
  return lanes;
}

// Article and Library categories that fit each lane. Unknown categories fit any lane.
const LANE_CATEGORIES: Record<LaneId, string[]> = {
  record: ["transition planning"],
  edu: ["education"],
  career: ["employment", "military to civilian translation", "job seeking", "skillbridge"],
  tap: ["transition planning", "trs", "registration", "appendix j submission"],
  money: ["va benefits", "va reference", "retiree pay", "estate planning", "financial", "medical"],
};

export type ContentItem = { key: string; title: string; url: string; category: string; kind: "article" | "link" };

/** Up to three articles and links that fit the lanes and haven't been sent. Articles first. */
export function pickContent(pool: ContentItem[], sent: ReadonlySet<string>, lanes: ReadonlySet<LaneId>): ContentItem[] {
  const known = new Set(Object.values(LANE_CATEGORIES).flat());
  const wanted = new Set([...lanes].flatMap((lane) => LANE_CATEGORIES[lane]));
  const fits = (item: ContentItem) => {
    const category = item.category.trim().toLowerCase();
    return !lanes.size || wanted.has(category) || !known.has(category);
  };
  return pool
    .filter((item) => !sent.has(item.key) && fits(item))
    .sort((a, b) => (a.kind === b.kind ? a.title.localeCompare(b.title) : a.kind === "article" ? -1 : 1))
    .slice(0, MAX_CONTENT);
}

/** The "anything new on file?" line: for members still serving, at most every 90 days, when no report came in for 90 days. */
export function fitrepNoteDue(input: { inService: boolean; lastReportAt: string | null; lastNoteAt: string | null; now: Date }): boolean {
  if (!input.inService) return false;
  const old = (iso: string | null) => !iso || input.now.getTime() - new Date(iso).getTime() >= FITREP_NOTE_DAYS * DAY;
  return old(input.lastReportAt) && old(input.lastNoteAt);
}

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export type ReminderEmail = { subject: string; title: string; body: string; text: string };

/** The email, or null when there is nothing new to send. */
export function composeReminder(input: {
  name: string | null;
  frequency: Exclude<Frequency, "off">;
  opened: OpenedItem[];
  content: ContentItem[];
  fitrepNote: boolean;
  reportWord: string;
  appUrl: string;
  unsubscribeUrl: string;
}): ReminderEmail | null {
  const { opened, content } = input;
  if (!opened.length && !content.length) return null;
  const first = (input.name ?? "").trim().split(/\s+/)[0];
  const hello = first ? `Hi ${first},` : "Hello,";
  const planUrl = `${input.appUrl}/app/timeline`;
  const profileUrl = `${input.appUrl}/app/profile`;
  const period = input.frequency === "weekly" ? "this week" : "this month";
  const laneLabel = (id: LaneId) => LANES.find((l) => l.id === id)?.label ?? "";

  const subject = opened.length
    ? `${opened.length} ${opened.length === 1 ? "item opened" : "items opened"} on your plan ${period}`
    : `Worth a read from MilVector ${period}`;

  const html: string[] = [`<p class="value">${escapeHtml(hello)}</p>`];
  const text: string[] = [hello, ""];

  if (opened.length) {
    html.push(`<p class="label">New on your plan</p><ul class="value">`);
    text.push("New on your plan:");
    for (const item of opened) {
      html.push(`<li><b>${escapeHtml(item.title)}</b> (${escapeHtml(laneLabel(item.lane))}, ${escapeHtml(item.when)})</li>`);
      text.push(`- ${item.title} (${laneLabel(item.lane)}, ${item.when})`);
    }
    html.push(`</ul><a class="btn" href="${planUrl}">Open My Plan</a>`);
    text.push("", `Open My Plan: ${planUrl}`, "");
  }

  if (content.length) {
    html.push(`<p class="label" style="margin-top:24px">Worth a read</p><ul class="value">`);
    text.push("Worth a read:");
    for (const item of content) {
      html.push(`<li><a href="${escapeHtml(item.url)}" style="color:#39a67f">${escapeHtml(item.title)}</a></li>`);
      text.push(`- ${item.title}: ${item.url}`);
    }
    html.push(`</ul>`);
    text.push("");
  }

  if (input.fitrepNote) {
    const word = input.reportWord;
    html.push(`<p class="value">Anything new on file? If a ${escapeHtml(word)} closed since your last upload, <a href="${input.appUrl}/app/documents" style="color:#39a67f">add it</a> so your resume keeps up.</p>`);
    text.push(`Anything new on file? If a ${word} closed since your last upload, add it: ${input.appUrl}/app/documents`, "");
  }

  const why = `You get this ${input.frequency === "weekly" ? "weekly" : "monthly"} because you turned on reminders, and only when something is new.`;
  html.push(
    `<p class="value" style="margin-top:24px;font-size:12px;color:#6b7a8d">${why} <a href="${profileUrl}" style="color:#6b7a8d">Change how often</a> or <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#6b7a8d">turn them off</a>.</p>`
  );
  text.push(why, `Change how often: ${profileUrl}`, `Turn them off: ${input.unsubscribeUrl}`);

  return { subject, title: opened.length ? "New on your plan" : "Worth a read", body: html.join("\n"), text: text.join("\n") };
}

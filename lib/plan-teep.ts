// The one data function behind My Plan (docs/SHELL_REDESIGN_PRD.md 4.3 to 4.6).
// The TEEP, the phone view and the accessible list all render this model, so
// they always show the same plan.

import { monthYear, parseDay } from "@/lib/career-line";
import { annualSchedule, reportWordFor } from "@/lib/eval-schedule";
import { LANES, WHILE_YOU_SERVE, laneOf, taskDates, type LaneId, type PlanContext, type PlanExtras } from "@/lib/plan";
import { toolTitleFor } from "@/lib/tools/registry";

const DAY = 86_400_000;

export type PlanStatus = "todo" | "done" | "expected";
export type PlanAction = { href: string; label: string; external?: boolean };

export type PlanItem = {
  id: string;
  lane: LaneId;
  kind: "task" | "report" | "gap" | "expected" | "cluster";
  title: string;
  /** Label on the bar. */
  short: string;
  start: number;
  /** End of a bar; null is a single day (a diamond). */
  end: number | null;
  status: PlanStatus;
  /** "Jan to May 2027", "Jun 2027". */
  when: string;
  detail: string;
  action: PlanAction | null;
  /** The transition task id to mark done, when the member can. */
  taskId: string | null;
  sources: { label: string; url?: string; file?: string }[];
  note: string | null;
  steps: { title: string; description: string | null }[];
  /** Shown to the admin only, before sign-off. */
  preview: boolean;
  /** A cluster's items: several on the same day in one lane. */
  children?: PlanItem[];
};

export type PlanTaskInput = PlanExtras & {
  id: string;
  external_id?: string | null;
  title: string;
  description: string | null;
  category: string | null;
  days_before_event: number | null;
  tool_link: string | null;
  assistance_type?: "tool" | "doc" | "none";
  assistance_ref?: string | null;
  assistance_notes?: string | null;
  knowledge_article?: string | null;
  transition_supporting_tasks?: { title: string; description: string | null; order_index: number }[];
};

export type ReportInput = { id: string; doc_type: string; period_end: string | null; created_at: string };

export type PlanModel = {
  lanes: typeof LANES;
  items: PlanItem[];
  /** Tasks that need an EAS date before they can be placed. */
  undated: PlanItem[];
  today: number;
  eas: number | null;
  stats: { daysToEas: number | null; done: number; total: number; due90: number };
  /** Why the Service record lane has no expected report, when it doesn't. */
  recordNote: string | null;
  reportWord: string;
};

function startOfDay(date: Date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function longDate(ms: number) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(ms));
}

/** "Jun 2027", or "Jan to May 2027", or "Dec 2029 to Mar 2030". */
export function whenText(start: number, end: number | null): string {
  const s = monthYear(new Date(start));
  if (end === null) return s;
  const e = monthYear(new Date(end));
  if (s === e) return s;
  const [sm, sy] = s.split(" ");
  const [, ey] = e.split(" ");
  return sy === ey ? `${sm} to ${e}` : `${s} to ${e}`;
}

function actionFor(task: PlanTaskInput): PlanAction | null {
  if (task.tool_link) {
    const title = toolTitleFor(task.tool_link);
    if (title) return { href: task.tool_link, label: `Open ${title}` };
  }
  if (task.action_href && task.action_label) return { href: task.action_href, label: task.action_label, external: /^https?:/.test(task.action_href) };
  if (task.assistance_type === "doc" && task.assistance_ref) return { href: task.assistance_ref, label: "Open the document", external: true };
  return null;
}

function taskItem(task: PlanTaskInput, done: boolean, dates: { start: Date; end: Date | null } | null, preview: boolean): PlanItem {
  const start = dates ? startOfDay(dates.start) : 0;
  const end = dates?.end ? startOfDay(dates.end) : null;
  return {
    id: `task:${task.id}`,
    lane: laneOf(task.category),
    kind: "task",
    title: task.title,
    short: task.short ?? task.title,
    start,
    end,
    status: done ? "done" : "todo",
    when: dates ? whenText(start, end) : "Needs your EAS date",
    detail: task.description ?? "",
    action: actionFor(task),
    taskId: task.id.startsWith("fallback:") ? null : task.id,
    sources: [...(task.sources ?? []), ...(task.knowledge_article ? [{ label: "Read the article on this", url: task.knowledge_article }] : [])],
    note: task.assistance_notes ?? null,
    steps: [...(task.transition_supporting_tasks ?? [])].sort((a, b) => a.order_index - b.order_index).map((s) => ({ title: s.title, description: s.description })),
    preview: preview && task.content_key === WHILE_YOU_SERVE,
  };
}

/** Several diamonds on the same day in one lane become one, opening a list. */
function clusterSameDay(items: PlanItem[]): PlanItem[] {
  const groups = new Map<string, PlanItem[]>();
  const out: PlanItem[] = [];
  for (const item of items) {
    if (item.kind !== "task" || item.end !== null) {
      out.push(item);
      continue;
    }
    const key = `${item.lane}|${item.start}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  for (const group of groups.values()) {
    if (group.length === 1) {
      out.push(group[0]);
      continue;
    }
    const first = group[0];
    const open = group.filter((item) => item.status !== "done").length;
    out.push({
      ...first,
      id: `cluster:${first.lane}:${first.start}`,
      kind: "cluster",
      title: `${group.length} items for ${monthYear(new Date(first.start))}`,
      short: `${group.length} items`,
      status: open === 0 ? "done" : "todo",
      detail: open === 0 ? "All done." : `${open} of ${group.length} still to do.`,
      action: null,
      taskId: null,
      sources: [],
      steps: [],
      preview: group.some((item) => item.preview),
      children: group,
    });
  }
  return out.sort((a, b) => a.start - b.start || a.title.localeCompare(b.title));
}

export function buildPlan(input: {
  tasks: PlanTaskInput[];
  completedIds: ReadonlySet<string>;
  ctx: PlanContext;
  reports: ReportInput[];
  profile: { branch: string | null; rank: string | null; component: string | null };
  /** The admin is previewing content that isn't live. */
  preview: boolean;
  now?: Date;
}): PlanModel {
  const now = input.now ?? new Date();
  const today = startOfDay(now);
  const easDay = parseDay(input.ctx.easDate);
  const eas = easDay ? easDay.getTime() : null;
  const out = eas !== null && eas <= today;
  const reportWord = reportWordFor(input.profile.branch, input.profile.rank);

  // ── Tasks ────────────────────────────────────────────────────────────
  const dated: PlanItem[] = [];
  const undated: PlanItem[] = [];
  let done = 0;
  let due90 = 0;
  for (const task of input.tasks) {
    const isDone = input.completedIds.has(task.id);
    if (isDone) done++;
    const dates = taskDates(task, input.ctx);
    const item = taskItem(task, isDone, dates, input.preview);
    if (!dates) {
      undated.push(item);
      continue;
    }
    if (!isDone && item.start >= today && item.start <= today + 90 * DAY) due90++;
    dated.push(item);
  }

  // ── Service record ──────────────────────────────────────────────────
  const record: PlanItem[] = [];
  const reports = input.reports
    .filter((r) => r.doc_type === "FITREP" || r.doc_type === "EVAL")
    .map((r) => {
      const confirmed = parseDay(r.period_end);
      return { ...r, endMs: confirmed ? confirmed.getTime() : startOfDay(new Date(r.created_at)), confirmed: !!confirmed };
    })
    .sort((a, b) => a.endMs - b.endMs);

  let previousEnd: number | null = null;
  for (const report of reports) {
    const word = report.doc_type === "EVAL" && reportWord === "FITREP" ? "EVAL" : reportWord;
    const label = word === "evaluation" ? "Evaluation" : word;
    if (report.confirmed) {
      const start: number = previousEnd !== null && previousEnd < report.endMs ? previousEnd + DAY : report.endMs - 364 * DAY;
      record.push({
        id: `report:${report.id}`,
        lane: "record",
        kind: "report",
        title: `${label} ending ${longDate(report.endMs)}`,
        short: label,
        start,
        end: report.endMs,
        status: "done",
        when: whenText(start, report.endMs),
        detail: "On file in My Files.",
        action: { href: "/app/documents", label: "Open My Files" },
        taskId: null,
        sources: [],
        note: null,
        steps: [],
        preview: false,
      });
    } else {
      record.push({
        id: `report:${report.id}`,
        lane: "record",
        kind: "report",
        title: `${label} added ${monthYear(new Date(report.endMs))}`,
        short: `${label} (date?)`,
        start: report.endMs,
        end: null,
        status: "done",
        when: `Added ${monthYear(new Date(report.endMs))}`,
        detail: "On file, placed by the day you added it. Set the day its period ended in My Files and it moves to the right place.",
        action: { href: "/app/documents", label: "Set the date in My Files" },
        taskId: null,
        sources: [],
        note: null,
        steps: [],
        preview: false,
      });
    }
    previousEnd = Math.max(previousEnd ?? 0, report.endMs);
  }

  // The gap since the newest report: never claims one exists, just asks.
  if (previousEnd !== null && !out && previousEnd < today - 30 * DAY) {
    record.push({
      id: "gap",
      lane: "record",
      kind: "gap",
      title: "Since your last report on file",
      short: "Anything since?",
      start: previousEnd + DAY,
      end: today,
      status: "todo",
      when: `${monthYear(new Date(previousEnd + DAY))} to today`,
      detail: `Your last ${reportWord} on file closed in ${monthYear(new Date(previousEnd))}. If one has closed since, for any reason, upload it so your record has no gap.`,
      action: { href: "/app/documents", label: `Upload ${reportWord === "evaluation" ? "an evaluation" : reportWord}` },
      taskId: null,
      sources: [],
      note: null,
      steps: [],
      preview: false,
    });
  }

  // Expected annual reports, from the official calendar for the member's grade.
  let recordNote: string | null = null;
  if (!out) {
    const horizon = eas ?? today + 3 * 365 * DAY;
    const schedule = annualSchedule({ ...input.profile, from: new Date(today), to: new Date(horizon) });
    if (schedule.kind === "none") {
      recordNote = schedule.message;
    } else {
      schedule.reports.forEach((report, index) => {
        const end = report.end.getTime();
        const start = Math.max(today, end - 30 * DAY);
        record.push({
          id: `expected:${end}`,
          lane: "record",
          kind: "expected",
          title: index === 0 ? `Next annual ${schedule.word} (expected)` : `Annual ${schedule.word} (expected)`,
          short: `Annual ${schedule.word}`,
          start,
          end,
          status: "expected",
          when: `Period ends ${longDate(end)}`,
          detail: `${report.rule} A change of reporting senior, temporary duty or promotion can close a report sooner. Nobody can predict those, so upload one whenever you get it.`,
          action: { href: "/app/documents", label: "Upload it when it closes" },
          taskId: null,
          sources: [{ label: report.source }],
          note: report.note,
          steps: [],
          preview: false,
        });
      });
      if (!schedule.reports.length) recordNote = "No annual report falls before your EAS date.";
    }
  }

  const items = clusterSameDay([...record, ...dated]);
  return {
    lanes: LANES,
    items,
    undated,
    today,
    eas,
    stats: {
      daysToEas: eas === null ? null : Math.round((eas - today) / DAY),
      done,
      total: input.tasks.length,
      due90,
    },
    recordNote,
    reportWord,
  };
}

// ── Layout ──────────────────────────────────────────────────────────────

export type PlanView = "all" | "year";

/** The axis for a view: whole plan, or this month and the next 12. */
export function axisFor(model: PlanModel, view: PlanView): { start: number; end: number } {
  const t = new Date(model.today);
  const thisMonth = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1);
  if (view === "year") return { start: thisMonth, end: Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 12, 1) };
  const start = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 6, 1);
  const latest = Math.max(model.eas ?? 0, ...model.items.map((item) => item.end ?? item.start), model.today + 365 * DAY);
  const l = new Date(latest);
  return { start, end: Date.UTC(l.getUTCFullYear(), l.getUTCMonth() + 1, 1) };
}

export type PlacedItem = PlanItem & { left: number; width: number; track: number; showLabel: boolean };

/**
 * Places a lane's items on the axis as percentages, in tracks so labels don't
 * collide. `pxWidth` is the timeline's width, to estimate label room.
 */
export function placeLane(items: PlanItem[], axis: { start: number; end: number }, pxWidth: number, maxTracks = 3): { placed: PlacedItem[]; tracks: number } {
  const span = axis.end - axis.start;
  const pct = (ms: number) => ((ms - axis.start) / span) * 100;
  const visible = items.filter((item) => (item.end ?? item.start) >= axis.start && item.start < axis.end);
  const trackEnds: number[] = [];
  const placed: PlacedItem[] = [];
  for (const item of [...visible].sort((a, b) => a.start - b.start)) {
    const left = Math.max(0, pct(item.start));
    const right = item.end === null ? left : Math.min(100, pct(item.end + DAY));
    const width = item.end === null ? 0 : Math.max(right - left, 0.6);
    // Room the label needs, in percent: about 7px a character plus padding.
    const labelPct = ((item.short.length * 7 + (item.end === null ? 30 : 18)) / pxWidth) * 100;
    const occupied = item.end === null ? labelPct : Math.max(width, Math.min(labelPct, width + labelPct));
    let track = trackEnds.findIndex((end) => end <= left);
    let showLabel = true;
    if (track === -1) {
      if (trackEnds.length < maxTracks) {
        track = trackEnds.length;
        trackEnds.push(0);
      } else {
        // Out of room: take the track that frees first and drop the label.
        track = trackEnds.indexOf(Math.min(...trackEnds));
        showLabel = false;
      }
    }
    // A bar too short for its label shows it only in the panel and the list.
    if (item.end !== null && width < labelPct * 0.8) showLabel = false;
    trackEnds[track] = Math.max(trackEnds[track], left + (showLabel ? occupied : Math.max(width, 1.2)) + 0.4);
    placed.push({ ...item, left, width, track, showLabel });
  }
  return { placed, tracks: Math.max(1, trackEnds.length) };
}

/** Month ticks for the axis: every month in a year view, every quarter otherwise. */
export function axisTicks(axis: { start: number; end: number }, view: PlanView, compact = false): { at: number; label: string; year: boolean }[] {
  const ticks: { at: number; label: string; year: boolean }[] = [];
  const s = new Date(axis.start);
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  for (let i = 0; ; i++) {
    const at = Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + i, 1);
    if (at >= axis.end) break;
    const d = new Date(at);
    const month = d.getUTCMonth();
    const isYear = month === 0;
    if (view === "all" && month % 3 !== 0) continue;
    // The phone's year view uses single letters so twelve months fit.
    const label = compact && view === "year"
      ? MONTHS[month][0]
      : view === "all"
        ? isYear ? String(d.getUTCFullYear()) : MONTHS[month]
        : isYear || i === 0 ? `${MONTHS[month]} ${d.getUTCFullYear()}` : MONTHS[month];
    ticks.push({ at, label, year: isYear });
  }
  return ticks;
}

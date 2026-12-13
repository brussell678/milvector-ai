// The one data function behind My Plan (docs/SHELL_REDESIGN_PRD.md 4.3 to 4.6).
// The TEEP, the phone view and the accessible list all render this model, so
// they always show the same plan.

import { monthYear, parseDay } from "@/lib/career-line";
import { annualSchedule, reportWordFor } from "@/lib/eval-schedule";
import { LANES, WHILE_YOU_SERVE, laneOf, planDates, type LaneId, type PlanContext, type PlanExtras } from "@/lib/plan";
import { toolTitleFor } from "@/lib/tools/registry";
import { moreOnThis, type KnowledgeIndex, type MoreLink } from "@/lib/knowledge/plan-links";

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
  /** The Knowledge Base articles, links and documents about this step (lib/knowledge/plan-links.ts). */
  more?: MoreLink[];
  steps: { title: string; description: string | null }[];
  /** Shown to the admin only, before sign-off. */
  preview: boolean;
  /** Why a MilVector tool checked this off (lib/plan-auto.ts), when one did. */
  autoNote?: string | null;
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

function taskItem(
  task: PlanTaskInput,
  done: boolean,
  dates: { start: Date; end: Date | null } | null,
  preview: boolean,
  autoNote: string | null,
  knowledge: KnowledgeIndex | undefined,
): PlanItem {
  const start = dates ? startOfDay(dates.start) : 0;
  const end = dates?.end ? startOfDay(dates.end) : null;
  const action = actionFor(task);
  const sources = task.sources ?? [];
  // Nothing twice: what the step already offers is not repeated under "More on this".
  const already = [action?.href, ...sources.map((s) => s.url)].filter((h): h is string => !!h);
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
    action,
    taskId: task.id.startsWith("fallback:") ? null : task.id,
    sources,
    note: task.assistance_notes ?? null,
    more: knowledge ? moreOnThis(task.external_id, knowledge, already) : [],
    steps: [...(task.transition_supporting_tasks ?? [])].sort((a, b) => a.order_index - b.order_index).map((s) => ({ title: s.title, description: s.description })),
    preview: preview && task.content_key === WHILE_YOU_SERVE,
    autoNote,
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
  /** Task id to why a tool checked it off. */
  autoChecked?: ReadonlyMap<string, string>;
  ctx: PlanContext;
  reports: ReportInput[];
  profile: { branch: string | null; rank: string | null; component: string | null };
  /** The admin is previewing content that isn't live. */
  preview: boolean;
  /** For "More on this" on each step; without it, steps show none. */
  knowledge?: KnowledgeIndex;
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
  const allDates = planDates(input.tasks, input.ctx);
  for (const task of input.tasks) {
    const isDone = input.completedIds.has(task.id);
    if (isDone) done++;
    const dates = allDates.get(task.id) ?? null;
    const item = taskItem(task, isDone, dates, input.preview, input.autoChecked?.get(task.id) ?? null, input.knowledge);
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

export type PlanView = "quarter" | "year" | "all";

/** The axis for a view: this month and the next 2 or 11, or the whole plan. */
export function axisFor(model: PlanModel, view: PlanView): { start: number; end: number } {
  const t = new Date(model.today);
  const thisMonth = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1);
  if (view === "quarter") return { start: thisMonth, end: Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 3, 1) };
  if (view === "year") return { start: thisMonth, end: Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 12, 1) };
  const start = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 6, 1);
  const latest = Math.max(model.eas ?? 0, ...model.items.map((item) => item.end ?? item.start), model.today + 365 * DAY);
  const l = new Date(latest);
  return { start, end: Date.UTC(l.getUTCFullYear(), l.getUTCMonth() + 1, 1) };
}

/**
 * Open items that ended before the view starts. They'd fall off the left
 * edge, so the timeline gathers them into one "{n} earlier" marker per lane
 * that opens the list. `isOpen` says whether an item still needs doing.
 */
export function earlierMarker(items: PlanItem[], axis: { start: number }, isOpen: (item: PlanItem) => boolean): PlanItem | null {
  const earlier = items
    .flatMap((item) => item.children ?? [item])
    .filter((item) => item.kind === "task" && (item.end ?? item.start) < axis.start && isOpen(item))
    .sort((a, b) => a.start - b.start);
  if (!earlier.length) return null;
  const first = earlier[0];
  return {
    id: `earlier:${first.lane}`,
    lane: first.lane,
    kind: "cluster",
    title: `${earlier.length} earlier, still open`,
    short: `${earlier.length} earlier`,
    start: axis.start,
    end: null,
    status: "todo",
    when: `Before ${monthYear(new Date(axis.start))}`,
    detail: "These were due before the dates on screen and aren't marked done yet. Check off what you've already done.",
    action: null,
    taskId: null,
    sources: [],
    note: null,
    steps: [],
    preview: false,
    children: earlier,
  };
}

export type PlacedItem = PlanItem & {
  left: number;
  width: number;
  track: number;
  showLabel: boolean;
  /** Most room a milestone's label may take, in px, before the next mark. */
  labelMaxPx: number | null;
};

export const MARK_PX = 22; // a diamond and its padding, at the desktop size
const LABEL_GAP_PX = 6;
/** About 7.5px a character at 12px bold, plus a little padding. */
export const labelTextPx = (text: string) => text.length * 7.5 + 4;
// A bar is never narrower than a thumb-sized target (WCAG 2.2 target size), so
// a short window still takes a tap; the track rule below keeps it clear of the next mark.
export const MIN_BAR_PX = 24;
const MIN_LABEL_PX = 34; // shorter than this, the label is dropped, not cut to a stub

/**
 * Places a lane's items on the axis as percentages, in tracks. The rule is
 * that nothing is ever drawn on top of anything else:
 * - a mark (bar or diamond) never overlaps another mark: when every track is
 *   busy at that date, the lane grows a track, past `maxTracks` if it must;
 * - a milestone label is cut to the room before the next mark on its track,
 *   and dropped when that room is too short to read. The full title is always
 *   in the aria-label, the detail panel and the list.
 * `pxWidth` is the timeline's width, to estimate label room.
 */
export function placeLane(items: PlanItem[], axis: { start: number; end: number }, pxWidth: number, maxTracks = 3): { placed: PlacedItem[]; tracks: number } {
  const span = axis.end - axis.start;
  const pct = (ms: number) => ((ms - axis.start) / span) * 100;
  const pxToPct = (px: number) => (px / pxWidth) * 100;
  const visible = items.filter((item) => (item.end ?? item.start) >= axis.start && item.start < axis.end);
  // Per track: where its last mark ends, where its last label ends, and that item.
  const tracks: { markEnd: number; labelEnd: number; last: PlacedItem | null }[] = [];
  const placed: PlacedItem[] = [];

  // Folds a diamond into the diamond it would crowd: one marker, a list inside.
  const mergeInto = (host: PlacedItem, item: PlanItem) => {
    const t = tracks[host.track];
    const children: PlanItem[] = [...(host.children ?? [{ ...host }]), ...(item.children ?? [item])];
    const open = children.filter((child) => child.status !== "done").length;
    Object.assign(host, {
      id: `near:${host.lane}:${children.map((child) => child.id).join("|")}`,
      kind: "cluster",
      title: `${children.length} items around ${monthYear(new Date(host.start))}`,
      short: `${children.length} items`,
      status: open === 0 ? "done" : "todo",
      when: whenText(children[0].start, children.length > 1 ? children[children.length - 1].start : null),
      detail: open === 0 ? "All done." : `${open} of ${children.length} still to do.`,
      action: null,
      taskId: null,
      sources: [],
      note: null,
      steps: [],
      preview: children.some((child) => child.preview),
      children,
    });
    const hostLabelEnd = host.left + pxToPct(labelTextPx(host.short) + MARK_PX);
    host.showLabel = hostLabelEnd <= 100;
    t.labelEnd = Math.max(t.markEnd, host.showLabel ? hostLabelEnd + pxToPct(LABEL_GAP_PX) : t.markEnd);
  };

  for (const item of [...visible].sort((a, b) => a.start - b.start || (a.end ?? a.start) - (b.end ?? b.start))) {
    let left = Math.max(0, pct(item.start));
    const isBar = item.end !== null;
    const right = isBar ? Math.min(100, pct((item.end as number) + DAY)) : left;
    const width = isBar ? Math.max(right - left, pxToPct(MIN_BAR_PX)) : 0;
    // A short bar at the far end grows leftward instead of off the axis.
    if (isBar && left + width > 100) left = Math.max(0, 100 - width);
    const markEnd = isBar ? left + width : left + pxToPct(MARK_PX);
    // About 7.5px a character at 12px bold; a little generous on the phone.
    const labelPx = labelTextPx(item.short) + (isBar ? 10 : MARK_PX);
    const labelEnd = isBar ? markEnd : left + pxToPct(labelPx);

    // 1. A track that is clear of marks and labels here.
    let track = tracks.findIndex((t) => t.labelEnd <= left);
    // 2. Room for another track.
    if (track === -1 && tracks.length < maxTracks) track = tracks.length;
    // 3. A track whose mark has ended; its last label gets cut short.
    if (track === -1) {
      let best = -1;
      for (let i = 0; i < tracks.length; i++) {
        if (tracks[i].markEnd > left) continue;
        if (best === -1 || tracks[i].labelEnd < tracks[best].labelEnd) best = i;
      }
      track = best;
      // Cutting the last label on that track to nothing would leave a diamond
      // nobody can read. A diamond joins it instead; a bar takes a new row.
      const prev = track === -1 ? null : tracks[track].last;
      if (prev && prev.end === null && prev.showLabel && ((left - prev.left) / 100) * pxWidth - MARK_PX - LABEL_GAP_PX < MIN_LABEL_PX) {
        if (!isBar) {
          mergeInto(prev, item);
          continue;
        }
        track = -1;
      }
    }
    // 4. Every track has a mark here. A diamond that touches another diamond
    //    can't be told apart from it at this scale, so the two become one
    //    marker that opens a list. A bar gets a new track: two windows that
    //    run at once need two rows.
    if (track === -1 && !isBar && tracks.length >= maxTracks) {
      const host = tracks
        .map((t) => t.last)
        .filter((p): p is PlacedItem => !!p && p.end === null && p.left + pxToPct(MARK_PX) > left)
        .sort((a, b) => b.left - a.left)[0];
      if (host) {
        mergeInto(host, item);
        continue;
      }
    }
    if (track === -1) track = tracks.length;
    if (track === tracks.length) tracks.push({ markEnd: 0, labelEnd: 0, last: null });

    const t = tracks[track];
    const prev = t.last;
    if (prev && prev.end === null && t.labelEnd > left) {
      // The label starts after the diamond and stops short of the next mark.
      const room = ((left - prev.left) / 100) * pxWidth - MARK_PX - LABEL_GAP_PX;
      prev.labelMaxPx = Math.max(0, room);
      if (room < MIN_LABEL_PX) prev.showLabel = false;
    }

    // Bars hold their label inside; a bar too short for it shows it in the panel.
    const barLabelFits = !isBar || (width / 100) * pxWidth >= labelPx * 0.8;
    // A milestone label also stops at the right edge.
    const edgeRoom = isBar ? null : ((100 - left) / 100) * pxWidth - MARK_PX;
    const placedItem: PlacedItem = {
      ...item,
      left,
      width,
      track,
      showLabel: barLabelFits && (edgeRoom === null || edgeRoom >= MIN_LABEL_PX),
      labelMaxPx: edgeRoom,
    };
    t.markEnd = markEnd + pxToPct(LABEL_GAP_PX);
    t.labelEnd = Math.max(markEnd, placedItem.showLabel ? labelEnd : markEnd) + pxToPct(LABEL_GAP_PX);
    t.last = placedItem;
    placed.push(placedItem);
  }
  return { placed, tracks: Math.max(1, tracks.length) };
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
    // The 3-month view has room for every month in full.
    if (view === "quarter") {
      ticks.push({ at, label: isYear || i === 0 ? `${MONTHS[month]} ${d.getUTCFullYear()}` : MONTHS[month], year: isYear });
      continue;
    }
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

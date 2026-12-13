"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Sheet } from "@/components/ui/sheet";
import { PlanDetail, StatusPill } from "@/components/plan/plan-detail";
import { AlreadyDoneEditor, type AlreadyDoneOption } from "@/components/plan/already-done-form";
import { axisFor, axisTicks, earlierMarker, placeLane, type PlanItem, type PlanModel, type PlanStatus, type PlanView } from "@/lib/plan-teep";
import type { LaneId } from "@/lib/plan";

// My Plan as a TEEP (docs/SHELL_REDESIGN_PRD.md 4.3 to 4.5): lanes across
// time, a TODAY line and an EAS flag. Click anything for its details. The List
// view shows the same items as a plain list by date.

const PHONE_QUERY = "(max-width: 767px)";

function subscribePhone(callback: () => void) {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function useIsPhone() {
  return useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_QUERY).matches, () => false);
}

const number = new Intl.NumberFormat("en-US");

const VIEWS: { id: PlanView; label: string }[] = [
  { id: "quarter", label: "3 months" },
  { id: "year", label: "12 months" },
  { id: "all", label: "Whole plan" },
];

/**
 * Where a TODAY or EAS label sits against its line: centred, or pushed to one
 * side so it stays inside the timeline and clear of the other label.
 */
function markerAlign(leftPx: number, widthPx: number, otherPx: number | null, labelPx: number): "center" | "start" | "end" {
  const half = labelPx / 2;
  if (leftPx < half + 2) return "start";
  if (leftPx > widthPx - half - 2) return "end";
  if (otherPx !== null && Math.abs(otherPx - leftPx) < labelPx + 4) return otherPx > leftPx ? "end" : "start";
  return "center";
}

// The name starts with the words printed on the mark, so voice control ("tap
// TA class") finds it, then says the full title, when, and where it stands.
function itemLabel(item: PlanItem & { showLabel?: boolean }, status: PlanStatus) {
  const statusWord = status === "done" ? "done" : status === "expected" ? "expected" : "to do";
  const shown = item.showLabel && item.short && !item.title.toLowerCase().includes(item.short.toLowerCase()) ? `${item.short}: ` : "";
  return `${shown}${item.title}, ${item.when}, ${statusWord}`;
}

export type AlreadyDoneProps = { offered: boolean; questions: AlreadyDoneOption[]; answers: string[]; signupCount: number };

export function PlanTeep({ model, initialCompleted, alreadyDone }: { model: PlanModel; initialCompleted: string[]; alreadyDone?: AlreadyDoneProps }) {
  const isPhone = useIsPhone();
  const router = useRouter();
  const [doneOpen, setDoneOpen] = useState(false);
  const [viewChoice, setViewChoice] = useState<PlanView | null>(null);
  const view: PlanView = viewChoice ?? (isPhone ? "quarter" : "all");
  const [mode, setMode] = useState<"timeline" | "list">("timeline");
  const [hidden, setHidden] = useState<ReadonlySet<LaneId>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The list an item was opened from (a cluster), kept as it was opened: a
  // cluster made on screen changes its id when one of its items is done.
  const [parent, setParent] = useState<PlanItem | null>(null);
  // That list, shown again after Back (null: show selectedId).
  const [pinned, setPinned] = useState<PlanItem | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [completed, setCompleted] = useState<ReadonlySet<string>>(() => new Set(initialCompleted));
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The timeline's width, to judge which labels fit.
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [trackWidth, setTrackWidth] = useState(900);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) setTrackWidth(width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [mode]);

  const statusOf = useCallback(
    (item: PlanItem): PlanStatus => {
      if (item.children?.length) {
        return item.children.every((child) => (child.taskId ? completed.has(child.taskId) : child.status === "done")) ? "done" : "todo";
      }
      if (item.taskId) return completed.has(item.taskId) ? "done" : "todo";
      return item.status;
    },
    [completed]
  );

  const allItems = useMemo(() => {
    const flat = new Map<string, PlanItem>();
    for (const item of [...model.items, ...model.undated]) {
      flat.set(item.id, item);
      for (const child of item.children ?? []) flat.set(child.id, child);
    }
    return flat;
  }, [model]);
  const axis = useMemo(() => axisFor(model, view), [model, view]);
  // Open items from before the view, one marker per lane at the left edge.
  const earlier = useMemo(() => {
    const byLane = new Map<LaneId, PlanItem>();
    for (const lane of model.lanes) {
      const marker = earlierMarker(
        model.items.filter((item) => item.lane === lane.id),
        axis,
        (item) => statusOf(item) !== "done"
      );
      if (marker) byLane.set(lane.id, marker);
    }
    return byLane;
  }, [model, axis, statusOf]);

  const span = axis.end - axis.start;
  const pct = (ms: number) => ((ms - axis.start) / span) * 100;
  const ticks = useMemo(() => axisTicks(axis, view, isPhone), [axis, view, isPhone]);
  const lanes = model.lanes.filter((lane) => !hidden.has(lane.id));
  const laneLayouts = useMemo(
    () =>
      lanes.map((lane) => ({
        lane,
        ...placeLane(
          [...(earlier.get(lane.id) ? [earlier.get(lane.id) as PlanItem] : []), ...model.items.filter((item) => item.lane === lane.id)],
          axis,
          trackWidth,
          isPhone ? 2 : 3
        ),
      })),
    [lanes, model.items, earlier, axis, trackWidth, isPhone]
  );

  // Markers made on screen (earlier items, diamonds too close to tell apart)
  // aren't in the model, so look them up where they were placed.
  const find = useCallback(
    (id: string | null) => {
      if (!id) return null;
      const direct = allItems.get(id);
      if (direct) return direct;
      for (const { placed } of laneLayouts) {
        const hit = placed.find((item) => item.id === id);
        if (hit) return hit;
      }
      return null;
    },
    [allItems, laneLayouts]
  );
  const selected = useMemo(() => pinned ?? find(selectedId), [pinned, find, selectedId]);

  const doneCount = useMemo(() => {
    let n = 0;
    for (const item of allItems.values()) if (item.kind === "task" && statusOf(item) === "done") n++;
    return n;
  }, [allItems, statusOf]);

  function open(item: PlanItem) {
    setParent(null);
    setPinned(null);
    setSelectedId(item.id);
    if (isPhone) setSheetOpen(true);
  }

  // From a cluster's list: one item, with a way back to the list.
  function openFromList(child: PlanItem) {
    setParent(selected);
    setPinned(null);
    setSelectedId(child.id);
  }

  function backToList() {
    if (!parent) return;
    setPinned(parent);
    setSelectedId(parent.id);
    setParent(null);
  }

  async function toggle(taskId: string): Promise<boolean> {
    const next = !completed.has(taskId);
    const before = completed;
    const optimistic = new Set(completed);
    if (next) optimistic.add(taskId);
    else optimistic.delete(taskId);
    setCompleted(optimistic);
    setSaving(taskId);
    setError(null);
    const res = await fetch("/api/transition-tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId, completed: next }),
    }).catch(() => null);
    if (!res?.ok) {
      setCompleted(before);
      setError("That didn't save. Check your connection and try again.");
      setSaving(null);
      return false;
    }
    setSaving(null);
    return true;
  }

  // Marking one of a list's items done goes back to the list, ready for the next.
  async function toggleSelected(taskId: string) {
    const marking = !completed.has(taskId);
    const ok = await toggle(taskId);
    if (ok && marking && parent) backToList();
  }

  const todayLeft = pct(model.today);
  const easLeft = model.eas !== null ? pct(model.eas) : null;
  const todayIn = todayLeft >= 0 && todayLeft <= 100;
  const easIn = easLeft !== null && easLeft >= 0 && easLeft <= 100;
  const px = (p: number) => (p / 100) * trackWidth;
  const todayAlign = markerAlign(px(todayLeft), trackWidth, easIn ? px(easLeft as number) : null, 56);
  const easAlign = markerAlign(easIn ? px(easLeft as number) : 0, trackWidth, todayIn ? px(todayLeft) : null, 40);
  const days = model.stats.daysToEas;

  const detail = selected ? (
    <PlanDetail
      item={selected}
      statusOf={statusOf}
      onToggle={(id) => void toggleSelected(id)}
      onOpen={openFromList}
      onBack={parent ? backToList : undefined}
      saving={saving}
      headingLevel={isPhone ? 3 : 2}
    />
  ) : null;

  return (
    <div className="plan">
      <header className="plan-hero">
        <div className="plan-hero-text">
          <h1 className="plan-title">My Plan</h1>
          <p className="plan-line">Your whole transition on one page, laid out like a TEEP. Click anything to see what it takes.</p>
        </div>
        <dl className="plan-stats">
          {days !== null ? (
            <div>
              <dt>{days >= 0 ? "days to EAS" : "days since EAS"}</dt>
              <dd className="plan-stat-accent">{number.format(Math.abs(days))}</dd>
            </div>
          ) : (
            <div>
              <dt>EAS date</dt>
              <dd className="plan-stat-small">
                <Link href="/app/profile">Set it</Link>
              </dd>
            </div>
          )}
          <div>
            <dt>done so far</dt>
            <dd>
              {doneCount} of {model.stats.total}
            </dd>
          </div>
          <div className="plan-stat-wide">
            <dt>due in 90 days</dt>
            <dd>{model.stats.due90}</dd>
          </div>
        </dl>
      </header>

      {alreadyDone && (alreadyDone.signupCount > 0 || alreadyDone.offered) ? (
        <p className="plan-already">
          {alreadyDone.signupCount > 0
            ? `${alreadyDone.signupCount} ${alreadyDone.signupCount === 1 ? "item was" : "items were"} checked off from your sign-up answers.`
            : "Already done some of this?"}{" "}
          <button type="button" className="auth-link" onClick={() => setDoneOpen(true)}>
            {alreadyDone.signupCount > 0 ? "Change" : "Check it off in one go"}
          </button>
        </p>
      ) : null}
      {alreadyDone ? (
        <Sheet open={doneOpen} onOpenChange={setDoneOpen} title="What have you already done?">
          <AlreadyDoneEditor
            questions={alreadyDone.questions}
            initial={alreadyDone.answers}
            onDone={() => {
              setDoneOpen(false);
              router.refresh();
            }}
          />
        </Sheet>
      ) : null}

      <div className="plan-controls">
        <div role="group" aria-label="Show lanes" className="plan-chips">
          {model.lanes.map((lane) => {
            const on = !hidden.has(lane.id);
            return (
              <button
                key={lane.id}
                type="button"
                aria-pressed={on}
                className="plan-chip"
                style={{ ["--lane" as string]: lane.color, ["--lane-soft" as string]: lane.soft }}
                onClick={() =>
                  setHidden((prev) => {
                    const next = new Set(prev);
                    if (next.has(lane.id)) next.delete(lane.id);
                    else next.add(lane.id);
                    return next;
                  })
                }
              >
                <span className="plan-lane-dot" aria-hidden />
                {lane.label}
              </button>
            );
          })}
        </div>
        <div className="plan-switches">
          <div role="group" aria-label="Time span" className="plan-segment">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setViewChoice(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Show as" className="plan-segment">
            <button type="button" aria-pressed={mode === "timeline"} onClick={() => setMode("timeline")}>
              Timeline
            </button>
            <button type="button" aria-pressed={mode === "list"} onClick={() => setMode("list")}>
              List
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <p className="plan-error" role="alert">
          {error}
        </p>
      ) : null}

      {mode === "timeline" ? (
        <section aria-label="Plan timeline" className="plan-teep">
          <div className="plan-lane-names" aria-hidden>
            <div className="plan-axis-spacer" />
            {laneLayouts.map(({ lane, tracks }) => (
              <div key={lane.id} className="plan-lane-name" style={{ ["--lane" as string]: lane.color, ["--tracks" as string]: tracks }}>
                <span className="plan-lane-dot" />
                {lane.label}
              </div>
            ))}
          </div>
          <div className="plan-track" ref={trackRef}>
            <div className="plan-grid" aria-hidden>
              {ticks.map((tick) => (
                <span key={tick.at} className="plan-gridline" data-year={tick.year || undefined} style={{ left: `${pct(tick.at)}%` }} />
              ))}
            </div>
            <div className="plan-axis" aria-hidden>
              {ticks.map((tick) => (
                <span key={tick.at} className="plan-tick" data-year={tick.year || undefined} style={{ left: `${pct(tick.at)}%` }}>
                  {tick.label}
                </span>
              ))}
            </div>
            {laneLayouts.map(({ lane, placed, tracks }) => (
              <div
                key={lane.id}
                role="group"
                aria-label={lane.label}
                className="plan-lane"
                style={{ ["--lane" as string]: lane.color, ["--lane-soft" as string]: lane.soft, ["--tracks" as string]: tracks }}
              >
                <span className="plan-lane-tag" aria-hidden>
                  <span className="plan-lane-dot" />
                  {lane.label}
                </span>
                {placed.map((item) => {
                  const status = statusOf(item);
                  const isSelected = item.id === selectedId;
                  const common = {
                    type: "button" as const,
                    "aria-label": itemLabel(item, status),
                    "aria-pressed": isSelected,
                    "data-status": status,
                    "data-selected": isSelected || undefined,
                    "data-preview": item.preview || undefined,
                    onClick: () => open(item),
                  };
                  return item.end === null ? (
                    <button
                      key={item.id}
                      {...common}
                      className="plan-mile"
                      data-edge={px(item.left) < 12 || undefined}
                      style={{ left: `${item.left}%`, ["--track" as string]: item.track }}
                    >
                      <span className="plan-diamond" aria-hidden />
                      {item.showLabel ? (
                        <span className="plan-mile-label" style={item.labelMaxPx !== null ? { maxWidth: `${Math.floor(item.labelMaxPx)}px` } : undefined}>
                          {item.short}
                        </span>
                      ) : null}
                    </button>
                  ) : (
                    <button
                      key={item.id}
                      {...common}
                      className="plan-bar"
                      style={{ left: `${item.left}%`, width: `${item.width}%`, ["--track" as string]: item.track }}
                    >
                      {item.showLabel ? item.short : null}
                    </button>
                  );
                })}
              </div>
            ))}
            {todayIn ? (
              <div className="plan-today" data-align={todayAlign} style={{ left: `${todayLeft}%` }} aria-hidden>
                <span>TODAY</span>
              </div>
            ) : null}
            {easIn ? (
              <div className="plan-eas" data-align={easAlign} style={{ left: `${easLeft}%` }} aria-hidden>
                <span>EAS</span>
              </div>
            ) : null}
          </div>
        </section>
      ) : (
        <PlanList model={model} hidden={hidden} statusOf={statusOf} onOpen={open} onToggle={(id) => void toggle(id)} saving={saving} />
      )}

      {model.recordNote && !hidden.has("record") ? (
        <p className="plan-note">
          <strong>Service record:</strong> {model.recordNote}{" "}
          {/Profile/.test(model.recordNote) ? <Link href="/app/profile">Open Profile</Link> : null}
        </p>
      ) : null}

      {model.undated.length ? (
        <p className="plan-note">
          {model.undated.length} {model.undated.length === 1 ? "item needs" : "items need"} your EAS date before {model.undated.length === 1 ? "it" : "they"} can go on the timeline.{" "}
          <Link href="/app/profile">Set your EAS date</Link>
          {mode === "timeline" ? " or switch to List to see them now." : "."}
        </p>
      ) : null}

      {isPhone ? (
        <>
          {mode === "timeline" ? <p className="plan-hint">Tap anything on the plan for details.</p> : null}
          <Sheet open={sheetOpen && !!selected} onOpenChange={setSheetOpen} title={selected?.title ?? "Plan item"} hideTitle>
            {detail}
          </Sheet>
        </>
      ) : (
        <section aria-live="polite" aria-label="Selected plan item" className="plan-panel">
          {detail ?? <p className="plan-panel-empty">Click anything on the plan to see what it takes, the tool that does it, and to mark it done.</p>}
        </section>
      )}
    </div>
  );
}

function PlanList({
  model,
  hidden,
  statusOf,
  onOpen,
  onToggle,
  saving,
}: {
  model: PlanModel;
  hidden: ReadonlySet<LaneId>;
  statusOf: (item: PlanItem) => PlanStatus;
  onOpen: (item: PlanItem) => void;
  onToggle: (taskId: string) => void;
  saving: string | null;
}) {
  // Clusters open into their items; the list shows each one.
  const rows = model.items
    .flatMap((item) => item.children ?? [item])
    .filter((item) => !hidden.has(item.lane))
    .sort((a, b) => a.start - b.start || a.title.localeCompare(b.title));
  const undated = model.undated.filter((item) => !hidden.has(item.lane));
  const groups = new Map<string, PlanItem[]>();
  for (const row of rows) {
    const key = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(row.start));
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  if (undated.length) groups.set("Needs your EAS date", undated);
  const lane = (id: LaneId) => model.lanes.find((l) => l.id === id);

  return (
    <section aria-label="Plan list" className="plan-list">
      {[...groups.entries()].map(([month, items]) => (
        <div key={month} className="plan-list-group">
          <h2 className="plan-list-month">{month}</h2>
          <ol className="plan-list-items">
            {items.map((item) => {
              const status = statusOf(item);
              const l = lane(item.lane);
              return (
                <li key={item.id} className="plan-list-item" data-status={status} style={{ ["--lane" as string]: l?.color }}>
                  {item.taskId ? (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={status === "done"}
                      aria-label={`Done: ${item.title}`}
                      className="plan-check"
                      disabled={saving === item.taskId}
                      onClick={() => onToggle(item.taskId as string)}
                    >
                      {status === "done" ? <Check size={13} strokeWidth={3} aria-hidden /> : null}
                    </button>
                  ) : (
                    <span className="plan-check plan-check-static" aria-hidden />
                  )}
                  <button type="button" className="plan-list-open" onClick={() => onOpen(item)}>
                    <span className="plan-list-title">{item.title}</span>
                    <span className="plan-list-meta">
                      <span className="plan-lane-dot" aria-hidden />
                      {l?.label} · {item.when}
                    </span>
                  </button>
                  <StatusPill status={status} />
                </li>
              );
            })}
          </ol>
        </div>
      ))}
      {!groups.size ? <p className="plan-panel-empty">Nothing in the lanes you picked.</p> : null}
    </section>
  );
}

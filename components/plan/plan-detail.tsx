"use client";

import Link from "next/link";
import { BookOpen, Check, ChevronLeft, ExternalLink, FileText } from "lucide-react";
import type { PlanItem, PlanStatus } from "@/lib/plan-teep";
import type { MoreLink } from "@/lib/knowledge/plan-links";
import { LANES } from "@/lib/plan";

// What one plan item takes: lane, title, dates, status, what it is, the tool
// or link that does it, and Mark done. The desktop shows this in a panel under
// the TEEP; the phone shows it in a bottom sheet.

const STATUS_LABEL: Record<PlanStatus, string> = { todo: "To do", done: "Done", expected: "Expected" };

export function StatusPill({ status }: { status: PlanStatus }) {
  return (
    <span className="plan-pill" data-status={status}>
      {STATUS_LABEL[status]}
    </span>
  );
}

function SourceLink({ source }: { source: { label: string; url?: string; file?: string } }) {
  if (source.url) {
    return (
      <a href={source.url} target="_blank" rel="noreferrer">
        {source.label}
      </a>
    );
  }
  return <span>{source.label}</span>;
}

// An article opens in the Knowledge Base, a link on its own site, and a
// document downloads, so each says which it is.
const MORE_KIND: Record<MoreLink["kind"], string | null> = { article: "Knowledge Base", doc: "document", link: null };

function MoreOnThisLink({ link }: { link: MoreLink }) {
  const Icon = link.kind === "article" ? BookOpen : link.kind === "doc" ? FileText : ExternalLink;
  const kind = MORE_KIND[link.kind];
  const body = (
    <>
      <Icon size={15} aria-hidden />
      <span>
        <span className="plan-more-label">{link.label}</span>
        {kind ? <span className="plan-more-kind"> ({kind})</span> : null}
      </span>
    </>
  );
  if (link.kind === "article") return <Link href={link.href}>{body}</Link>;
  if (link.kind === "doc") return <a href={link.href}>{body}</a>;
  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer">
      {body}
    </a>
  );
}

export function PlanDetail({
  item,
  statusOf,
  onToggle,
  onOpen,
  onBack,
  saving,
  headingLevel = 2,
}: {
  item: PlanItem;
  statusOf: (item: PlanItem) => PlanStatus;
  onToggle: (taskId: string) => void;
  onOpen: (item: PlanItem) => void;
  /** Set when this item was opened from a list of items on the same day. */
  onBack?: () => void;
  saving: string | null;
  headingLevel?: 2 | 3;
}) {
  const lane = LANES.find((l) => l.id === item.lane);
  const status = statusOf(item);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  // A list counts what is left from the live checkboxes, not from when it opened.
  const open = item.children?.filter((child) => statusOf(child) !== "done").length ?? 0;
  const detailText = item.children?.length ? (open === 0 ? "All done." : `${open} of ${item.children.length} still to do.`) : item.detail;

  return (
    <div className="plan-detail" style={{ ["--lane" as string]: lane?.color }}>
      <div className="plan-detail-main">
        {onBack ? (
          <button type="button" className="plan-detail-back" onClick={onBack}>
            <ChevronLeft size={16} aria-hidden />
            Back to the list
          </button>
        ) : null}
        <p className="plan-detail-lane">
          <span className="plan-lane-dot" aria-hidden />
          {lane?.label}
          {item.preview ? <span className="plan-preview-tag">Admin preview: not live yet</span> : null}
        </p>
        <Heading className="plan-detail-title">{item.title}</Heading>
        <p className="plan-detail-when">
          <span>{item.when}</span>
          <StatusPill status={status} />
        </p>
        {detailText ? <p className="plan-detail-text">{detailText}</p> : null}
        {item.note ? <p className="plan-detail-note">{item.note}</p> : null}
        {item.autoNote && status === "done" ? (
          <p className="plan-detail-note">
            Checked off for you. {item.autoNote} If it is not done yet, tap Mark not done.
          </p>
        ) : null}

        {item.children?.length ? (
          <ul className="plan-cluster-list">
            {item.children.map((child) => {
              const childStatus = statusOf(child);
              return (
                <li key={child.id} data-done={childStatus === "done" || undefined}>
                  {child.taskId ? (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={childStatus === "done"}
                      aria-label={`Done: ${child.title}`}
                      className="plan-check"
                      disabled={saving === child.taskId}
                      onClick={() => onToggle(child.taskId as string)}
                    >
                      {childStatus === "done" ? <Check size={13} strokeWidth={3} aria-hidden /> : null}
                    </button>
                  ) : (
                    <span className="plan-check" aria-hidden />
                  )}
                  <button type="button" className="plan-cluster-open" onClick={() => onOpen(child)}>
                    {child.title}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {item.steps.length ? (
          <div className="plan-detail-block">
            <p className="plan-detail-sub">Steps</p>
            <ol className="plan-steps">
              {item.steps.map((step) => (
                <li key={step.title}>
                  <span>{step.title}</span>
                  {step.description ? <span className="plan-step-desc">{step.description}</span> : null}
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        {item.more?.length ? (
          <div className="plan-detail-block">
            <p className="plan-detail-sub">More on this</p>
            <ul className="plan-more">
              {item.more.map((link) => (
                <li key={link.href}>
                  <MoreOnThisLink link={link} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {item.sources.length ? (
          <div className="plan-detail-block">
            <p className="plan-detail-sub">Source</p>
            <ul className="plan-sources">
              {item.sources.map((source) => (
                <li key={source.label}>
                  <SourceLink source={source} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {item.action || item.taskId ? (
        <div className="plan-detail-actions">
          {item.action ? (
            item.action.external ? (
              <a href={item.action.href} target="_blank" rel="noreferrer" className="plan-action-primary">
                {item.action.label}
              </a>
            ) : (
              <Link href={item.action.href} className="plan-action-primary">
                {item.action.label}
              </Link>
            )
          ) : null}
          {item.taskId ? (
            <button type="button" className="plan-action-secondary" onClick={() => onToggle(item.taskId as string)} disabled={saving === item.taskId}>
              {status === "done" ? "Mark not done" : "Mark done"}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

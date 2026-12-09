"use client";

import { MotionConfig, motion, useDragControls, type PanInfo } from "motion/react";
import { useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ReviewCard, type Correction, type ReviewState } from "@/components/tools/resume-review";
import type { FigureCheck } from "@/lib/resume/targeting";

// The line check in the resume panel (docs/AI_TOOLS_PRD.md, Phase 2): one
// line at a time (D14), and the Word file unlocks after the last (D15). A
// swipe, or the arrows, moves between lines. Marking stays on the buttons:
// Correct says the line is true today, so a flick never says it.

type Fix = { oldText: string; newText: string; item: FigureCheck | null; note: string; correction?: Correction };

type Props = {
  figures: FigureCheck[];
  review: Record<number, ReviewState>;
  selected: number;
  onSelect: (index: number) => void;
  /** Moves to the next line still to check. */
  onNextOpen: () => void;
  artifactId: string | null;
  fromPaste: boolean;
  onCorrect: (index: number) => void;
  onFixed: (index: number, fix: Fix) => void;
};

const SWIPE_PX = 70;
const SWIPE_SPEED = 450;

export function LineDeck({ figures, review, selected, onSelect, onNextOpen, artifactId, fromPaste, onCorrect, onFixed }: Props) {
  const controls = useDragControls();
  // Which way the last step went, so the next card slides in from that side.
  const [dir, setDir] = useState(0);
  const total = figures.length;
  const done = figures.filter((_, i) => !!review[i]).length;
  const left = total - done;
  const item = figures[selected];
  if (!item) return null;

  function go(step: number) {
    const next = selected + step;
    if (next < 0 || next >= total) return;
    setDir(step);
    onSelect(next);
  }

  function startDrag(e: PointerEvent) {
    // Buttons, links and the correction box keep their own taps and typing.
    if ((e.target as HTMLElement).closest("button, a, input, textarea, select, label")) return;
    controls.start(e);
  }

  function endDrag(_: unknown, info: PanInfo) {
    if (info.offset.x < -SWIPE_PX || info.velocity.x < -SWIPE_SPEED) go(1);
    else if (info.offset.x > SWIPE_PX || info.velocity.x > SWIPE_SPEED) go(-1);
  }

  return (
    <MotionConfig reducedMotion="user">
      <section id="line-deck" className="line-deck" aria-label="Check each line">
        <div className="line-deck-head">
          <p className="line-deck-count" aria-live="polite">
            <span className="font-bold text-[var(--foreground)]">
              Line {selected + 1} of {total}
            </span>{" "}
            · {left === 0 ? "all checked" : `${left} left`}
          </p>
          <div className="flex gap-1">
            <button type="button" className="line-deck-step" onClick={() => go(-1)} disabled={selected === 0} aria-label="Previous line">
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button type="button" className="line-deck-step" onClick={() => go(1)} disabled={selected === total - 1} aria-label="Next line">
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="line-deck-progress" aria-hidden="true">
          <span style={{ width: `${total ? (done / total) * 100 : 100}%` }} />
        </div>
        <motion.ul
          key={`${selected}-${item.text}`}
          className="line-deck-card !list-none !pl-0"
          initial={{ x: dir * 36, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          drag="x"
          dragListener={false}
          dragControls={controls}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.5}
          onDragEnd={endDrag}
          onPointerDown={startDrag}
          style={{ touchAction: "pan-y" }}
        >
          <ReviewCard
            item={item}
            state={review[selected]}
            artifactId={artifactId}
            fromPaste={fromPaste}
            onCorrect={() => onCorrect(selected)}
            onFixed={(fix) => onFixed(selected, fix)}
          />
        </motion.ul>
        {review[selected] && left > 0 && (
          <button type="button" className="btn btn-secondary !min-h-9 w-fit !px-3 !py-1 text-xs" onClick={onNextOpen}>
            Next line to check
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        )}
        <p className="line-deck-hint">Swipe the card, or use the arrows, to move between lines. Tap a highlighted line in the resume to jump to it.</p>
      </section>
    </MotionConfig>
  );
}

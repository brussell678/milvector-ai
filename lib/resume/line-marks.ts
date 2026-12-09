// The lines a member checks before the Word file unlocks (D15), found inside
// the resume as it reads on screen, so the resume panel can highlight them
// (docs/AI_TOOLS_PRD.md, Phase 2).

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type LineMark = { index: number; text: string };
export type Segment = { text: string; index?: number };

/**
 * Splits a run of resume text into plain parts and the parts that are lines
 * under check, matched with any spacing. A line is found once, where it
 * first appears; when two overlap the one that starts first wins, so no text
 * is shown twice or lost.
 */
export function markSegments(text: string, marks: LineMark[]): Segment[] {
  const found: { start: number; end: number; index: number }[] = [];
  for (const mark of marks) {
    const words = mark.text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    // Spacing may differ from the resume's, as it may for withLine.
    const hit = new RegExp(words.map(escape).join("\\s+")).exec(text);
    if (hit) found.push({ start: hit.index, end: hit.index + hit[0].length, index: mark.index });
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);

  const segments: Segment[] = [];
  let at = 0;
  for (const f of found) {
    if (f.start < at) continue;
    if (f.start > at) segments.push({ text: text.slice(at, f.start) });
    segments.push({ text: text.slice(f.start, f.end), index: f.index });
    at = f.end;
  }
  if (at < text.length || segments.length === 0) segments.push({ text: text.slice(at) });
  return segments;
}

/**
 * The next line still to check after `from`, wrapping round to the start;
 * -1 once every line has a mark. `from` -1 starts at the first line.
 */
export function nextOpen(total: number, marked: (index: number) => boolean, from = -1): number {
  for (let step = 1; step <= total; step++) {
    const i = (((from + step) % total) + total) % total;
    if (!marked(i)) return i;
  }
  return -1;
}

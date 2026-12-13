// Page-length estimate for the targeted resume.
//
// The DOCX is rendered by lib/resume-template.ts in Application Studio's
// layout: US Letter, Arial, 10 point body, 12 point headings and title, 20
// point name, margins of 0.45, 0.46 and 0.52 inch. Nothing on the server can
// open Word and count pages, so this lays the resume out the way Word does:
// it wraps each paragraph word by word using Arial's own character widths,
// then adds up line heights and paragraph spacing. It is an estimate and is
// labeled as one everywhere it is shown; opening the file in Word is the real
// measurement. Change a size or a spacing in the template, change it here,
// and check the calibration again.
//
// Calibration, 2026-12-13, against Word on this machine (exported to PDF and
// measured): 42 resumes of 5 to 32 bullets built from three of Brandon's
// Application Studio resumes, the estimate ran 0.004 page short on average,
// at most 0.018 short and 0.056 long. A further 42 padded past two pages and
// trimmed until the estimate said 1.94, as the builder does, all came out at
// exactly two pages in Word (1.90 to 1.97 of a page).

// Arial advance widths in thousandths of an em, for characters 32 to 126,
// read from the font files (arial.ttf and arialbd.ttf).
const REGULAR = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
const OTHER: Record<string, number> = { "•": 350, "‘": 222, "’": 222, "“": 333, "”": 333 };

// Page geometry in points.
const TEXT_WIDTH = 612 - 2 * 37.45; // 8.5 inch page, 0.52 inch side margins
const BULLET_TEXT_WIDTH = TEXT_WIDTH - 12.95; // the bullet's hanging indent
export const PAGE_PT = 792 - 32.4 - 33.1; // 11 inch page, 0.45 and 0.46 inch margins

// Arial's line height is 1.149 em; body paragraphs use 1.021 line spacing.
const lineHeight = (size: number, spacing = 1) => size * 1.149 * spacing;
const BODY_LINE = lineHeight(10, 1.021);

function charWidth(ch: string, bold: boolean) {
  const code = ch.charCodeAt(0);
  if (code >= 32 && code <= 126) return (bold ? BOLD : REGULAR)[code - 32];
  return OTHER[ch] ?? 556;
}

function textWidth(text: string, size: number, bold: boolean) {
  let units = 0;
  for (const ch of text) units += charWidth(ch, bold);
  return (units * size) / 1000;
}

/** Lines a paragraph wraps to, breaking at spaces the way Word does. */
export function wrapLines(text: string, options: { width: number; size?: number; bold?: boolean; firstLineWidth?: number }): number {
  const size = options.size ?? 10;
  const bold = options.bold ?? false;
  const space = textWidth(" ", size, bold);
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 1;
  let lines = 1;
  let available = options.firstLineWidth ?? options.width;
  let used = 0;
  for (const word of words) {
    const w = textWidth(word, size, bold);
    const needed = used === 0 ? w : used + space + w;
    if (needed <= available || used === 0) {
      used = needed;
      // A single word longer than the line breaks across lines.
      while (used > available) {
        used -= available;
        lines += 1;
        available = options.width;
      }
    } else {
      lines += 1;
      available = options.width;
      used = w;
    }
  }
  return lines;
}

export type LayoutInput = {
  hasTitleLine: boolean;
  // The themes line under the title: "A | B | C".
  hasTagline?: boolean;
  contactLines: number;
  summary: string;
  skillsLine: string;
  // Themed sections near the top, each a heading and its bullets.
  highlights?: { bullets: string[] }[];
  // heading is "Title  |  Organization"; place is "Location  |  Dates".
  roles: { heading?: string; place?: string; bullets: string[] }[];
  // One line per group as printed: "Education:  a | b".
  education: string[];
};

// Paragraph heights in points, matching the spacing in lib/resume-template.ts.
const SECTION = 12 + lineHeight(12) + 2.4 + 1.5; // space before, heading, space after, rule
const BULLET_AFTER = 0.5;
const ROLE_BEFORE = 2;
const LINE = lineHeight(10);

const bulletHeight = (text: string) =>
  wrapLines(`\u2022 ${text}`, { width: BULLET_TEXT_WIDTH, firstLineWidth: TEXT_WIDTH - 3.6 }) * BODY_LINE + BULLET_AFTER;

// One paragraph as Word places it: its height, the space above it (dropped at
// the top of a page), and whether it must stay on the page with the next one.
// Every paragraph in the resume keeps its lines together, so none splits.
type Block = { height: number; before?: number; keepNext?: boolean };

function blocks(input: LayoutInput): Block[] {
  const out: Block[] = [];
  const heading = () => out.push({ height: SECTION - 12, before: 12, keepNext: true });
  out.push({ height: lineHeight(20) + 0.5, keepNext: true });
  if (input.hasTitleLine) out.push({ height: lineHeight(12) + 0.4, keepNext: true });
  if (input.hasTagline) out.push({ height: LINE + 0.4, keepNext: true });
  for (let i = 0; i < input.contactLines; i += 1) {
    const last = i === input.contactLines - 1;
    out.push({ height: LINE + (last ? 1.8 : 0), keepNext: !last });
  }

  if (input.summary.trim()) {
    heading();
    out.push({ height: wrapLines(input.summary, { width: TEXT_WIDTH }) * BODY_LINE });
  }
  if (input.skillsLine.trim()) {
    heading();
    out.push({ height: wrapLines(input.skillsLine, { width: TEXT_WIDTH }) * BODY_LINE });
  }

  for (const group of input.highlights ?? []) {
    if (group.bullets.length === 0) continue;
    heading();
    for (const bullet of group.bullets) out.push({ height: bulletHeight(bullet) });
  }

  if (input.roles.length) heading();
  input.roles.forEach((role, index) => {
    const headingLines = role.heading ? wrapLines(role.heading, { width: TEXT_WIDTH, bold: true }) : 1;
    out.push({ height: headingLines * LINE, before: index ? ROLE_BEFORE : 0, keepNext: true });
    if (role.place === undefined || role.place.trim()) out.push({ height: LINE + 0.5, keepNext: true });
    for (const bullet of role.bullets) out.push({ height: bulletHeight(bullet) });
  });

  const education = input.education.filter((line) => line.trim());
  if (education.length > 0) {
    heading();
    for (const line of education) out.push({ height: wrapLines(line, { width: TEXT_WIDTH }) * BODY_LINE + 1 });
  }
  return out;
}

/** Total height in points, as if the resume were one long page. */
export function estimatePoints(input: LayoutInput): number {
  return blocks(input).reduce((sum, block) => sum + (block.before ?? 0) + block.height, 0);
}

/**
 * Pages the resume fills, laid out the way Word paginates it: a paragraph
 * that does not fit goes to the next page whole, a heading or role line goes
 * with the paragraph after it, and space above a paragraph is dropped at the
 * top of a page. The result is full pages plus the share of the last page used.
 */
export function estimatePages(input: LayoutInput): number {
  const list = blocks(input);
  let page = 0;
  let used = 0;
  let i = 0;
  while (i < list.length) {
    // A chain of keep-with-next paragraphs and the paragraph that ends it move together.
    let j = i;
    while (j < list.length - 1 && list[j].keepNext) j += 1;
    const chain = list.slice(i, j + 1);
    const chainHeight = chain.reduce((sum, block, k) => sum + (k === 0 && used === 0 ? 0 : block.before ?? 0) + block.height, 0);
    if (used > 0 && used + chainHeight > PAGE_PT && chainHeight <= PAGE_PT) {
      page += 1;
      used = 0;
      continue;
    }
    for (const [k, block] of chain.entries()) {
      const before = k === 0 && used === 0 ? 0 : block.before ?? 0;
      if (used > 0 && used + before + block.height > PAGE_PT) {
        page += 1;
        used = 0;
      }
      used += (used === 0 ? 0 : before) + block.height;
    }
    i = j + 1;
  }
  return Math.round((page + used / PAGE_PT) * 100) / 100;
}

// A resume should fill what it uses. Two full pages for a long career, one
// for a short one; never a third page and never a page that is mostly empty.
export const MAX_PAGES = 2;
// Leave room for Word wrapping a little differently than the estimate, and
// for the lines a page loses when a heading or a bullet will not split.
export const FIT_TARGET_PAGES = 1.94;

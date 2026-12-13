// The Appendix J Request chat's results and what the page builds from them
// (docs/AI_TOOLS_PRD.md, Phase 8). Kept apart from the component so the
// follow-up context and the Word file are tested without a browser. Nothing
// here carries the member's name, EDIPI or Pay Entry Base Date: a date card
// keeps only the years and months of service it works out.

import { checklistFor, type Answers } from "@/lib/appendix-j/checklist";
import { candidates, formDate, isoDay, monthWords, nearBoard, parseIsoDay, type Candidate, type Corps, type RequestKind } from "@/lib/appendix-j/rules";
import type { AppendixJChatContext } from "@/lib/chat/appendix-j";
import type { Transcript, TranscriptBlock, TranscriptLine } from "@/lib/chat/transcript";
import { textBlocks } from "@/lib/chat/text";

export type DateCard = {
  date: string;
  years: number | null;
  months: number | null;
  step: number | null;
  opens: string;
  closes: string;
  unitDiary: string;
  status: "early" | "open" | "late";
  calculatorHref: string | null;
};

export type AppendixJResult =
  | { type: "dates"; kind: RequestKind; corps: Corps; grade: string | null; requested: string; dates: DateCard[] }
  // The date the member picked; the form card reads everything else live.
  | { type: "form"; kind: RequestKind; corps: Corps; date: string };

export const KIND_LABEL: Record<RequestKind, string> = { fmcr: "Transfer to the Fleet Marine Corps Reserve", retire: "Retirement" };
export const KIND_SHORT: Record<RequestKind, string> = { fmcr: "FMCR transfer", retire: "retirement" };
/** Mid-sentence: "Your Appendix J for transfer to the Fleet Marine Corps Reserve on ...". */
export const KIND_PHRASE: Record<RequestKind, string> = { fmcr: "transfer to the Fleet Marine Corps Reserve", retire: "retirement" };

export function dateCard(c: Candidate): DateCard {
  return {
    date: isoDay(c.effective),
    years: c.service?.years ?? null,
    months: c.service?.months ?? null,
    step: c.step,
    opens: isoDay(c.window.opens),
    closes: isoDay(c.window.closes),
    unitDiary: isoDay(c.window.unitDiary),
    status: c.window.status,
    calculatorHref: c.calculatorHref,
  };
}

/** The dates to show: the one asked for, then any later pay step dates. */
export function dateCards(args: { kind: RequestKind; requested: Date; pebd: Date | null; grade: string | null; today: Date }): DateCard[] {
  return candidates(args).map(dateCard);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "22 years, 1 month" */
export function serviceWords(years: number | null, months: number | null): string | null {
  if (years === null) return null;
  return months ? `${plural(years, "year")}, ${plural(months, "month")}` : plural(years, "year");
}

/** "1 Feb 2027", from an ISO day. */
export function shownDate(iso: string): string {
  const d = parseIsoDay(iso);
  return d ? formDate(d) : iso;
}

/** The window, in words, for a card. */
export function windowWords(card: DateCard): string {
  if (card.status === "late") return `The usual window closed ${shownDate(card.closes)} (6 months before the date). Ask your IPAC before you submit: a request this close goes to CMC (MMSR-2) by letter, if at all.`;
  if (card.status === "early") return `Too early: you can submit from ${shownDate(card.opens)} to ${shownDate(card.closes)}.`;
  return `You can submit now, until ${shownDate(card.closes)}.`;
}

/** Before 14 months out, the unit diary will not take it, so IPAC routes it another way. */
export function unitDiaryWords(card: DateCard, today: Date): string | null {
  const diary = parseIsoDay(card.unitDiary);
  if (card.status === "late" || !diary || today.getTime() >= diary.getTime()) return null;
  return `Before ${shownDate(card.unitDiary)} (14 months out), IPAC may need to send it by letter instead of the unit diary.`;
}

export const STATUS_LABEL: Record<DateCard["status"], string> = { early: "Not yet", open: "Open now", late: "Window closed" };

/** What a follow-up question sends: the dates, flags and reason, never the name or PEBD. */
export function appendixJContext(args: {
  result: Extract<AppendixJResult, { type: "dates" }> | null;
  chosen: string | null;
  answers: Answers;
  board: string | null;
  reason: string;
}): AppendixJChatContext {
  const r = args.result;
  if (!r) return { kind: null, corps: null, grade: null, dates: [], chosen: null, flagged: [], nearBoard: false, reason: args.reason.trim() || null };
  const picked = args.chosen && r.dates.some((d) => d.date === args.chosen) ? args.chosen : null;
  const chosen = parseIsoDay(picked);
  return {
    kind: r.kind,
    corps: r.corps,
    grade: r.grade,
    dates: r.dates.slice(0, 4).map((d) => ({ date: d.date, years: d.years, months: d.months, step: d.step, opens: d.opens, closes: d.closes, status: d.status })),
    flagged: checklistFor(r.corps, args.answers)
      .filter((item) => item.flagged)
      .map((item) => item.ref),
    chosen: picked,
    nearBoard: !!chosen && r.corps === "officer" && nearBoard(chosen, parseIsoDay(args.board ?? "")),
    reason: args.reason.trim() || null,
  };
}

/** The chat's name in Download: the kind and month, no name. */
export function appendixJTitle(result: { kind: RequestKind; date: string } | null): string {
  if (!result) return "Appendix J Request chat";
  const d = parseIsoDay(result.date);
  return d ? `Appendix J Request chat, ${KIND_SHORT[result.kind]} ${monthWords(d)}` : "Appendix J Request chat";
}

type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; kind: "text"; text: string; error?: string; local?: boolean }
  | { role: "assistant"; kind: "result"; result: AppendixJResult }
  | { role: "assistant"; kind: "notice"; text: string };

function answerLines(text: string): TranscriptLine[] {
  return textBlocks(text).flatMap((block): TranscriptLine[] => (block.kind === "para" ? [{ kind: "para", text: block.text }] : block.items.map((item) => ({ kind: "bullet", text: item }))));
}

function datesBlock(r: Extract<AppendixJResult, { type: "dates" }>): TranscriptBlock {
  const lines: TranscriptLine[] = [];
  for (const d of r.dates) {
    const service = serviceWords(d.years, d.months);
    lines.push({ kind: "label", text: `${shownDate(d.date)}${d.step ? ` (over-${d.step} pay)` : ""}` });
    if (service) lines.push({ kind: "bullet", text: `Service: ${service}` });
    lines.push({ kind: "bullet", text: windowWords(d) });
  }
  return { speaker: "milvector", heading: `Your dates: ${KIND_LABEL[r.kind]}`, lines };
}

/** The chat for its Word file: questions, answers and the dates. The form itself is the PDF. */
export function appendixJTranscript(messages: Message[], args: { answers: Answers; reason: string }): Transcript {
  const blocks: TranscriptBlock[] = [];
  let last: { kind: RequestKind; date: string } | null = null;
  for (const m of messages) {
    if (m.role === "user") {
      if (m.text.trim()) blocks.push({ speaker: "you", lines: [{ kind: "para", text: m.text }] });
    } else if (m.kind === "text") {
      if (!m.error && m.text.trim()) blocks.push({ speaker: "milvector", lines: answerLines(m.text) });
    } else if (m.kind === "result") {
      if (m.result.type === "dates") {
        blocks.push(datesBlock(m.result));
        last = { kind: m.result.kind, date: m.result.requested };
      } else {
        last = { kind: m.result.kind, date: m.result.date };
        const flagged = checklistFor(m.result.corps, args.answers).filter((i) => i.flagged);
        const lines: TranscriptLine[] = [{ kind: "para", text: `${KIND_LABEL[m.result.kind]} on ${shownDate(m.result.date)}.` }];
        if (flagged.length) {
          lines.push({ kind: "label", text: "Read these closely before you sign" });
          for (const i of flagged) lines.push({ kind: "bullet", text: `${i.ref}. ${i.plain}` });
        }
        if (args.reason.trim()) lines.push({ kind: "label", text: "Your reason" }, { kind: "para", text: args.reason.trim() });
        blocks.push({ speaker: "milvector", heading: "Your Appendix J", lines });
      }
    }
  }
  return { title: appendixJTitle(last), inputs: last ? `${KIND_LABEL[last.kind]}, ${shownDate(last.date)}` : "", blocks };
}

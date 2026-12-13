// The Appendix J Request chat (docs/AI_TOOLS_PRD.md, Phase 8): what a
// follow-up question sends. Never the member's name, EDIPI or PEBD: only the
// request, its dates and service, their flagged answers, and the reason.

import { z } from "zod";

export const AppendixJContextSchema = z.object({
  kind: z.enum(["retire", "fmcr"]).nullable().default(null),
  corps: z.enum(["enlisted", "officer"]).nullable().default(null),
  grade: z.string().max(8).nullable().default(null),
  dates: z
    .array(
      z.object({
        date: z.string().max(20),
        years: z.number().int().min(0).max(45).nullable().default(null),
        months: z.number().int().min(0).max(11).nullable().default(null),
        step: z.number().int().min(20).max(40).nullable().default(null),
        opens: z.string().max(20),
        closes: z.string().max(20),
        status: z.enum(["early", "open", "late"]),
      }),
    )
    .max(4)
    .default([]),
  flagged: z.array(z.string().max(12)).max(25).default([]),
  /** The date the member picked for the form, one of dates. */
  chosen: z.string().max(20).nullable().default(null),
  nearBoard: z.boolean().default(false),
  reason: z.string().max(600).nullable().default(null),
});

export type AppendixJChatContext = z.infer<typeof AppendixJContextSchema>;

export const EMPTY_APPENDIX_J_CONTEXT: AppendixJChatContext = { kind: null, corps: null, grade: null, dates: [], chosen: null, flagged: [], nearBoard: false, reason: null };

/** Three questions to tap: the model's own first, then the page's list. */
export function appendixJSuggestions(args: { fromModel: string[]; asked: string[]; hasDates: boolean }): string[] {
  const pool = [
    ...args.fromModel,
    ...(args.hasDates ? ["Which date is better for my retired pay?"] : []),
    "What happens after I submit it?",
    "Can I change my date later?",
    "Who signs it, and where does it go?",
  ];
  const seen = new Set(args.asked.map((q) => q.trim().toLowerCase()));
  const out: string[] = [];
  for (const q of pool) {
    const key = q.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(q);
    if (out.length === 3) break;
  }
  return out;
}

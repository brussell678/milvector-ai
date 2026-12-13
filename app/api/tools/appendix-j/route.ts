import { NextResponse } from "next/server";
import { z } from "zod";
import { authReplies, requireUser } from "@/lib/auth";
import { enforceAiUsageLimit } from "@/lib/usage-limit";
import { supabaseServer } from "@/lib/supabase/server";
import { getEnv } from "@/lib/env";
import { runLoggedJson } from "@/lib/tools/run";
import { redactPII } from "@/lib/redact";
import { promptAppendixJReason } from "@/lib/llm/prompts-appendix-j";
import { reasonFits } from "@/lib/appendix-j/pdf";
import { parseIsoDay, formDate } from "@/lib/appendix-j/rules";

// The Appendix J Request tool (docs/AI_TOOLS_PRD.md, Phase 8): writes the
// reason line. One run. The page never sends the member's name, EDIPI or
// PEBD, and this route never asks for them. Before migration 0054 the run is
// not logged (tool_runs does not accept the tool's name yet) and the reason
// still comes back.

export const maxDuration = 120;

const InputSchema = z.object({
  kind: z.enum(["retire", "fmcr"]),
  corps: z.enum(["enlisted", "officer"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  years: z.number().int().min(0).max(45).nullable().default(null),
  months: z.number().int().min(0).max(11).nullable().default(null),
  words: z.string().max(600).nullable().default(null),
});

const clean = (value: unknown) =>
  String(value ?? "")
    .replace(/[–—]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();

async function handlePOST(req: Request) {
  const { userId, email } = await requireUser();
  const supabase = await supabaseServer();

  const parsed = InputSchema.safeParse(await req.json().catch(() => null));
  const date = parsed.success ? parseIsoDay(parsed.data.date) : null;
  if (!parsed.success || !date) return NextResponse.json({ error: "Pick your date again, then try once more." }, { status: 400 });
  const input = parsed.data;

  const overLimit = await enforceAiUsageLimit({ supabase, userId, email });
  if (overLimit) return overLimit;

  const words = input.words?.trim() ? redactPII(input.words.trim()).text : null;
  const run = await runLoggedJson<{ options?: unknown }>({
    supabase,
    userId,
    toolName: "appendix_j",
    inputJson: { kind: input.kind, corps: input.corps, hasWords: !!words, hasService: input.years !== null },
    prompt: promptAppendixJReason({ kind: input.kind, corps: input.corps, date: formDate(date), years: input.years, months: input.months, words }),
    model: getEnv().TOOLS_MODEL,
    timeoutMs: 60000,
    temperature: 0.4,
    storeOutput: (data) => ({ options: Array.isArray(data.options) ? data.options.length : 0 }),
  });
  if (!run.ok) return NextResponse.json({ error: run.error }, { status: 502 });

  // Only what fits the form's box comes back.
  const raw = Array.isArray(run.data.options) ? run.data.options.map(clean).filter(Boolean) : [];
  const options: string[] = [];
  for (const option of raw) if (!options.includes(option) && (await reasonFits(option))) options.push(option);
  if (!options.length) return NextResponse.json({ error: "Those came out too long for the form's box. Try again, or write your own." }, { status: 502 });
  return NextResponse.json({ options: options.slice(0, 3), runId: run.runId });
}

export const POST = authReplies(handlePOST);

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAdminEmail } from "@/lib/auth";
import { getEnv } from "@/lib/env";

// Per-user ceiling on AI runs in a rolling 24 hours. MilVector is free and the
// AI is paid for out of pocket, so one account must not be able to drain it.
// Counted from tool_runs, which every AI route already writes, so there is no
// separate counter to keep in sync. A run is one member action: the internal
// calls inside it (logged with _step, such as the Targeted Resume Builder's
// rewrite batches) are not counted again. Follow-up questions in the chat
// tools (logged with _chat) have their own budget in lib/chat/limit.ts.
// A run given back (logged with _refunded: it stopped on text that was not a
// job posting) is not counted, up to REFUNDS_PER_DAY. Reading a posting from
// screenshots (logged with _intake) is not a run either; it has its own small
// cap, SCREENSHOT_READS_PER_DAY.

const WINDOW_MS = 24 * 60 * 60 * 1000;

export type UsageDecision = {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
};

export function evaluateUsage(used: number, limit: number): UsageDecision {
  const safeUsed = Math.max(0, used);
  return {
    allowed: safeUsed < limit,
    used: safeUsed,
    limit,
    remaining: Math.max(0, limit - safeUsed),
  };
}

// Tools with their own daily run budget, apart from the runs every other tool
// shares (D18). Their runs are counted only against their own budget.
export const OWN_BUDGET_TOOLS = ["va_rating_navigator"] as const;

export type RunBudget = { tool: string | null; excluded: string[]; limit: "VA_DAILY_RUN_LIMIT" | "AI_DAILY_RUN_LIMIT" };

/** Which runs a tool's run counts against, and which setting is its limit. */
export function runBudget(tool?: string | null): RunBudget {
  if (tool && (OWN_BUDGET_TOOLS as readonly string[]).includes(tool)) return { tool, excluded: [], limit: "VA_DAILY_RUN_LIMIT" };
  return { tool: null, excluded: [...OWN_BUDGET_TOOLS], limit: "AI_DAILY_RUN_LIMIT" };
}

export function vaLimitMessage(limit: number) {
  return `You've reached today's limit of ${limit} VA analyses and code lookups. It frees up over the next 24 hours, and your conditions and analyses are still here.`;
}

export function usageLimitMessage(limit: number) {
  return `You've reached today's limit of ${limit} AI runs. The limit keeps MilVector free for everyone. It frees up over the next 24 hours, and your saved work is untouched.`;
}

/**
 * Returns a 429 response when the user is over the limit, otherwise null.
 * Fails open: if the count cannot be read, the run is allowed, because blocking
 * a service member on our own bookkeeping error is the worse failure.
 */
export async function enforceAiUsageLimit(args: {
  supabase: SupabaseClient;
  userId: string;
  email?: string | null;
  // A tool with its own budget (OWN_BUDGET_TOOLS) is counted on its own.
  tool?: string;
}): Promise<NextResponse | null> {
  if (isAdminEmail(args.email)) return null;

  const budget = runBudget(args.tool);
  const limit = getEnv()[budget.limit];
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  let query = args.supabase
    .from("tool_runs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", args.userId)
    .gte("created_at", since)
    .is("input_json->>_step", null)
    .is("input_json->>_chat", null)
    .is("input_json->>_refunded", null)
    .is("input_json->>_intake", null);
  if (budget.tool) query = query.eq("tool_name", budget.tool);
  for (const excluded of budget.excluded) query = query.neq("tool_name", excluded);
  const { count, error } = await query;

  if (error) return null;

  const decision = evaluateUsage(count ?? 0, limit);
  if (decision.allowed) return null;

  return NextResponse.json({ error: budget.tool ? vaLimitMessage(limit) : usageLimitMessage(limit), code: "usage_limit" }, { status: 429 });
}

// ─── Job intake (docs/AI_TOOLS_PRD.md, Phase 3a) ─────────────────────

/** Runs given back in 24 hours. The AI was still paid for, so a loop of junk cannot drain it. */
export const REFUNDS_PER_DAY = 3;
/** Screenshot reads in 24 hours: each is one image call. */
export const SCREENSHOT_READS_PER_DAY = 8;

async function countMarked(supabase: SupabaseClient, userId: string, marker: "_refunded" | "_intake"): Promise<number | null> {
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const { count, error } = await supabase
    .from("tool_runs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since)
    .not(`input_json->>${marker}`, "is", null);
  return error ? null : (count ?? 0);
}

/** Whether a run that stopped on text that was not a posting may be given back. */
export async function mayRefund(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const used = await countMarked(supabase, userId, "_refunded");
  // Fails closed here: the member keeps the message, the run simply counts.
  return used !== null && used < REFUNDS_PER_DAY;
}

/** A 429 when the member has read screenshots too often today, otherwise null. Admins are not capped. */
export async function enforceScreenshotLimit(args: { supabase: SupabaseClient; userId: string; email?: string | null }): Promise<NextResponse | null> {
  if (isAdminEmail(args.email)) return null;
  const used = await countMarked(args.supabase, args.userId, "_intake");
  if (used === null || used < SCREENSHOT_READS_PER_DAY) return null;
  return NextResponse.json(
    { error: `You've read screenshots ${SCREENSHOT_READS_PER_DAY} times today. Paste the posting's text instead; screenshots free up over the next 24 hours.`, code: "usage_limit" },
    { status: 429 },
  );
}

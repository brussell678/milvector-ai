import type { SupabaseClient } from "@supabase/supabase-js";
import { generateJson, type ReasoningEffort } from "@/lib/llm/client";
import { mayRefund } from "@/lib/usage-limit";

type RunArgs<T> = {
  supabase: SupabaseClient;
  userId: string;
  toolName: string;
  // Logged with the run. Keep it to metadata: no document text, no health detail.
  inputJson: Record<string, unknown>;
  prompt: string;
  model: string;
  timeoutMs?: number;
  temperature?: number;
  // Reasoning models only; the model's default when left out.
  reasoningEffort?: ReasoningEffort;
  // An internal call inside one member action (a rewrite batch, a retry): it
  // is logged like any other, but the daily limit counts the action once.
  step?: boolean;
  // What to keep in tool_runs.output_json. Defaults to the full model output;
  // pass a reducer to store less (or null to store nothing).
  storeOutput?: (data: T) => Record<string, unknown> | null;
  // When this says the run is to be given back (the text was not a job
  // posting), it is logged with _refunded and the daily limit skips it, up to
  // REFUNDS_PER_DAY (lib/usage-limit.ts).
  refundIf?: (data: T) => boolean;
};

export type RunResult<T> = { ok: true; data: T; runId: string | null; refunded: boolean } | { ok: false; error: string };

/**
 * One AI call, logged to tool_runs whether it succeeds or fails. tool_runs is
 * what the usage limit counts, so every AI call must go through a logged path.
 */
export async function runLoggedJson<T>(args: RunArgs<T>): Promise<RunResult<T>> {
  const started = Date.now();
  const llm = await generateJson<T>(args.prompt, {
    model: args.model,
    timeoutMs: args.timeoutMs,
    temperature: args.temperature,
    reasoningEffort: args.reasoningEffort,
  });

  const baseRun = {
    user_id: args.userId,
    tool_name: args.toolName,
    // _model lets the admin usage view price each call (lib/admin/usage.ts).
    input_json: { ...args.inputJson, _model: args.model, ...(args.step ? { _step: true } : {}) },
    latency_ms: Date.now() - started,
  };

  if (!llm.ok) {
    await args.supabase.from("tool_runs").insert({ ...baseRun, status: "error", error_message: llm.detail ?? llm.error });
    return { ok: false, error: llm.error };
  }

  const stored = args.storeOutput ? args.storeOutput(llm.data) : (llm.data as unknown as Record<string, unknown>);
  const refunded = !!args.refundIf?.(llm.data) && (await mayRefund(args.supabase, args.userId));
  const { data: run } = await args.supabase
    .from("tool_runs")
    .insert({
      ...baseRun,
      ...(refunded ? { input_json: { ...baseRun.input_json, _refunded: true } } : {}),
      status: "success",
      output_json: stored,
      tokens_in: llm.tokensIn ?? null,
      tokens_out: llm.tokensOut ?? null,
    })
    .select("id")
    .single();

  return { ok: true, data: llm.data, runId: run?.id ?? null, refunded };
}

import { NextResponse } from "next/server";
import { authReplies, requireUser } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { notPostingMessage, postingProblem, NOT_A_POSTING } from "@/lib/jobs/posting-check";
import { checkShots, promptPostingFromScreenshots, readShotsOutput } from "@/lib/jobs/screenshots";
import { generateJson } from "@/lib/llm/client";
import { POSTING_LIMIT } from "@/lib/resume/limits";
import { supabaseServer } from "@/lib/supabase/server";
import { enforceScreenshotLimit } from "@/lib/usage-limit";

// Reads a job posting from the member's screenshots, for the JD Decoder and
// the Targeted Resume Builder (docs/AI_TOOLS_PRD.md, Phase 3a). One image call.
// Logged with _intake: not one of the day's runs, with its own small cap. The
// pictures are sent to the model once and not stored.
export const maxDuration = 60;

const TOOL = "job_posting_screenshots";

async function handlePOST(req: Request) {
  const { userId, email } = await requireUser();
  const supabase = await supabaseServer();
  const overLimit = await enforceScreenshotLimit({ supabase, userId, email });
  if (overLimit) return overLimit;

  const body = (await req.json().catch(() => null)) as { shots?: unknown } | null;
  const checked = checkShots(body?.shots);
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });

  const env = getEnv();
  const model = env.POSTING_IMAGE_MODEL ?? env.TOOLS_MODEL;
  const started = Date.now();
  const llm = await generateJson<Record<string, unknown>>(promptPostingFromScreenshots(checked.shots.length), { model, images: checked.shots, timeoutMs: 55000, temperature: 0 });
  const baseRun = { user_id: userId, tool_name: TOOL, input_json: { _intake: true, _model: model, shots: checked.shots.length }, latency_ms: Date.now() - started };

  if (!llm.ok) {
    await supabase.from("tool_runs").insert({ ...baseRun, status: "error", error_message: llm.detail ?? llm.error });
    return NextResponse.json({ error: "We could not read those screenshots. Try again, or paste the posting." }, { status: 500 });
  }
  const posting = readShotsOutput(llm.data);
  const problem = postingProblem(llm.data) ?? (posting.text.length < 100 ? "They show too little of the posting to use." : null);
  await supabase.from("tool_runs").insert({
    ...baseRun,
    status: "success",
    // What came back, not the posting itself.
    output_json: { chars: posting.text.length, ...(problem ? { posting_problem: problem } : {}) },
    tokens_in: llm.tokensIn ?? null,
    tokens_out: llm.tokensOut ?? null,
  });
  if (problem) return NextResponse.json({ error: notPostingMessage(problem, false).replace(/^That is not/, "Those screenshots are not"), code: NOT_A_POSTING }, { status: 422 });
  return NextResponse.json({ ...posting, text: posting.text.slice(0, POSTING_LIMIT), url: "" });
}

export const POST = authReplies(handlePOST);

import { NextResponse } from "next/server";
import { z } from "zod";
import { authReplies, requireUser } from "@/lib/auth";
import { isMissingColumn, isMissingTable } from "@/lib/db-errors";
import { supabaseServer } from "@/lib/supabase/server";
import { APPLIED_PLAN_TASK, JOB_STATUSES } from "@/lib/jobs/status";

// One of the member's jobs (migration 0050, docs/AI_TOOLS_PRD.md 3c): read it
// so another tool opens with it, or set its status. The member sets status
// here (the "Did you apply?" card and its Undo), so any status is allowed.

type ParamsCtx = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNS = "id, title, company, link, posting_text, status, applied_on";

const unavailable = () => NextResponse.json({ available: false, error: "Jobs are not being kept yet." }, { status: 503 });
const notFound = () => NextResponse.json({ available: true, error: "That job is not on your account." }, { status: 404 });
const missing = (error: { code?: string; message?: string }) => isMissingTable(error) || isMissingColumn(error, "posting_text") || isMissingColumn(error, "applied_on");

async function handleGET(_req: Request, ctx: ParamsCtx) {
  const { userId } = await requireUser();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return notFound();
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("jobs").select(COLUMNS).eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) {
    if (missing(error)) return unavailable();
    console.error("[jobs] read failed:", error.message);
    return NextResponse.json({ error: "That job did not load. Try again." }, { status: 500 });
  }
  if (!data) return notFound();
  return NextResponse.json({ available: true, job: data });
}

const UpdateSchema = z.object({
  status: z.enum(JOB_STATUSES),
  // The member's own date (their time zone), for Applied.
  appliedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
});

async function handlePOST(req: Request, ctx: ParamsCtx) {
  const { userId } = await requireUser();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return notFound();
  const parsed = UpdateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "That is not a status a job can have." }, { status: 400 });
  const { status, appliedOn } = parsed.data;
  const supabase = await supabaseServer();
  // Applied keeps its date; going back before Applied clears it.
  // A status the member sets is activity on the job (the AI Tools page sorts by it).
  const at = { last_seen_at: new Date().toISOString() };
  const change = status === "applied" ? { status, applied_on: appliedOn ?? new Date().toISOString().slice(0, 10), ...at } : status === "considering" ? { status, applied_on: null, ...at } : { status, ...at };
  const { data, error } = await supabase.from("jobs").update(change).eq("id", id).eq("user_id", userId).select(COLUMNS).maybeSingle();
  if (error) {
    if (missing(error)) return unavailable();
    console.error("[jobs] update failed:", error.message);
    return NextResponse.json({ error: "That did not save. Try again." }, { status: 500 });
  }
  if (!data) return notFound();

  // After Applied: the My Plan item to offer, and whether it is checked off already.
  let planTask: { id: string; done: boolean } | null = null;
  if (status === "applied") {
    const { data: task } = await supabase.from("transition_tasks").select("id").eq("external_id", APPLIED_PLAN_TASK).maybeSingle();
    if (task?.id) {
      const { data: done } = await supabase.from("transition_task_completions").select("task_id").eq("user_id", userId).eq("task_id", task.id).maybeSingle();
      planTask = { id: task.id as string, done: !!done };
    }
  }
  return NextResponse.json({ available: true, job: data, planTask });
}

export const GET = authReplies(handleGET);
export const POST = authReplies(handlePOST);

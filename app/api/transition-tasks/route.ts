import { NextResponse } from "next/server";
import { z } from "zod";
import { authReplies, requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

const CompletionSchema = z.object({
  taskId: z.string().uuid(),
  completed: z.boolean(),
});

async function handleGET() {
  const { userId } = await requireUser();
  const supabase = await supabaseServer();

  const { data, error } = await supabase
    .from("transition_task_completions")
    .select("task_id")
    .eq("user_id", userId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ completedTaskIds: (data ?? []).map((x) => x.task_id) });
}

async function handlePOST(req: Request) {
  const { userId } = await requireUser();
  const supabase = await supabaseServer();

  const body = await req.json();
  const parsed = CompletionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "That task could not be updated. Refresh the page and try again.", details: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.completed) {
    const { error } = await supabase
      .from("transition_task_completions")
      .upsert({ user_id: userId, task_id: parsed.data.taskId })
      .select("task_id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    // Checked by hand: a tool may check it off again (lib/plan-auto.ts).
    await supabase.from("plan_auto_check_dismissals").delete().eq("user_id", userId).eq("task_id", parsed.data.taskId);
    return NextResponse.json({ ok: true });
  }

  // Marked not done: remembered, so a tool that checked it off does not check
  // it again. Before migration 0052 this fails quietly; no tool checks
  // anything off until it runs.
  await supabase.from("plan_auto_check_dismissals").upsert({ user_id: userId, task_id: parsed.data.taskId }, { onConflict: "user_id,task_id", ignoreDuplicates: true });

  const { error } = await supabase
    .from("transition_task_completions")
    .delete()
    .eq("user_id", userId)
    .eq("task_id", parsed.data.taskId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export const GET = authReplies(handleGET);
export const POST = authReplies(handlePOST);

import { NextResponse } from "next/server";
import { z } from "zod";
import { authReplies, requireUser } from "@/lib/auth";
import { ALREADY_DONE, answersFromCompletions, offersAlreadyDone, questionsFor, tasksForAnswers } from "@/lib/already-done";
import { isMissingColumn } from "@/lib/db-errors";
import { supabaseServer } from "@/lib/supabase/server";

// "What have you already done?" (docs/SHELL_REDESIGN_PRD.md 5.1).
// GET: the questions that fit the member and their current answers.
// POST: save answers. A yes checks off the mapped plan items without touching
// ones already checked by hand; a no undoes only what the checklist checked.

const AnswersSchema = z.object({ answers: z.array(z.enum(ALREADY_DONE.map((q) => q.id) as [string, ...string[]])) });

type Supabase = Awaited<ReturnType<typeof supabaseServer>>;

async function context(supabase: Supabase, userId: string) {
  const [profileRes, tasksRes, signupRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase
      .from("transition_tasks")
      .select("id,external_id")
      .in("external_id", ALREADY_DONE.flatMap((q) => q.tasks)),
    supabase.from("transition_task_completions").select("task_id").eq("user_id", userId).eq("source", "signup"),
  ]);
  const profile = profileRes.data as { career_stage?: string | null; separation_type?: string | null } | null;
  const idByExternal = new Map<string, string>();
  const externalById = new Map<string, string>();
  for (const row of (tasksRes.data ?? []) as { id: string; external_id: string }[]) {
    idByExternal.set(row.external_id, row.id);
    externalById.set(row.id, row.external_id);
  }
  // Before migration 0049 there is no source column: answers can't be read back.
  const ready = !isMissingColumn(signupRes.error, "source");
  const signupTasks = new Set(((signupRes.data ?? []) as { task_id: string }[]).map((r) => externalById.get(r.task_id)).filter((x): x is string => !!x));
  const asked = questionsFor(profile?.separation_type as never);
  return { profile, idByExternal, ready, signupTasks, asked };
}

async function handleGET() {
  const { userId } = await requireUser();
  const supabase = await supabaseServer();
  const { profile, ready, signupTasks, asked } = await context(supabase, userId);
  return NextResponse.json({
    offered: offersAlreadyDone(profile?.career_stage as never),
    ready,
    questions: asked.map(({ id, label }) => ({ id, label })),
    answers: answersFromCompletions(signupTasks, asked),
    signupCount: signupTasks.size,
  });
}

async function handlePOST(req: Request) {
  const { userId } = await requireUser();
  const supabase = await supabaseServer();
  const parsed = AnswersSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Those answers didn't come through. Refresh the page and try again." }, { status: 400 });

  const { idByExternal, ready, asked } = await context(supabase, userId);
  const { check, uncheck } = tasksForAnswers(parsed.data.answers, asked);
  const ids = (list: string[]) => list.map((ext) => idByExternal.get(ext)).filter((x): x is string => !!x);

  const rows = ids(check).map((task_id) => (ready ? { user_id: userId, task_id, source: "signup" } : { user_id: userId, task_id }));
  if (rows.length) {
    // ignoreDuplicates: an item already checked by hand stays a hand check.
    const { error } = await supabase.from("transition_task_completions").upsert(rows, { onConflict: "user_id,task_id", ignoreDuplicates: true });
    if (error) return NextResponse.json({ error: "That didn't save. Try again in a few seconds." }, { status: 500 });
  }

  // Without the source column there is no telling the checklist's checks from
  // hand checks, so a no changes nothing rather than undo the member's work.
  const undo = ids(uncheck);
  if (ready && undo.length) {
    const { error } = await supabase.from("transition_task_completions").delete().eq("user_id", userId).eq("source", "signup").in("task_id", undo);
    if (error) return NextResponse.json({ error: "That didn't save. Try again in a few seconds." }, { status: 500 });
  }

  const after = await context(supabase, userId);
  return NextResponse.json({ ok: true, signupCount: after.signupTasks.size, answers: answersFromCompletions(after.signupTasks, after.asked) });
}

export const GET = authReplies(handleGET);
export const POST = authReplies(handlePOST);

import { NextResponse } from "next/server";
import { authReplies, requireUser } from "@/lib/auth";
import { isMissingTable } from "@/lib/db-errors";
import { supabaseServer } from "@/lib/supabase/server";
import { keptSince } from "@/lib/chat/conversations";

// One saved chat: open it, or delete it (migration 0050). A chat past 90 days
// is gone even before the daily job deletes it.

type ParamsCtx = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleGET(_req: Request, ctx: ParamsCtx) {
  const { userId } = await requireUser();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ available: true, error: "That chat is not on your account." }, { status: 404 });
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("tool_conversations")
    .select("id, tool, title, chat, updated_at")
    .eq("id", id)
    .eq("user_id", userId)
    .gte("updated_at", keptSince())
    .maybeSingle();
  if (error) {
    if (isMissingTable(error)) return NextResponse.json({ available: false });
    console.error("[conversations] read failed:", error.message);
    return NextResponse.json({ error: "That chat did not load. Try again." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ available: true, error: "That chat is not on your account. It may have been deleted, or it was more than 90 days old." }, { status: 404 });
  return NextResponse.json({ available: true, conversation: { id: data.id, tool: data.tool, title: data.title, chat: data.chat, updatedAt: data.updated_at } });
}

async function handleDELETE(_req: Request, ctx: ParamsCtx) {
  const { userId } = await requireUser();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ ok: true });
  const supabase = await supabaseServer();
  const { error } = await supabase.from("tool_conversations").delete().eq("id", id).eq("user_id", userId);
  if (error) {
    if (isMissingTable(error)) return NextResponse.json({ available: false, ok: true });
    console.error("[conversations] delete failed:", error.message);
    return NextResponse.json({ error: "That chat was not deleted. Try again." }, { status: 500 });
  }
  return NextResponse.json({ available: true, ok: true });
}

export const GET = authReplies(handleGET);
export const DELETE = authReplies(handleDELETE);

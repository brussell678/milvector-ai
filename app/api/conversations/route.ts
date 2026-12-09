import { NextResponse } from "next/server";
import { authReplies, requireUser } from "@/lib/auth";
import { isMissingTable } from "@/lib/db-errors";
import { supabaseServer } from "@/lib/supabase/server";
import { ACCOUNT_CHAT_TOOLS, conversationTitle, CONVERSATION_MAX_CHARS, isAccountChatTool, keptSince, RECENT_LIST, SaveConversationSchema, type ConversationSummary } from "@/lib/chat/conversations";

// The member's saved chats (migration 0050, docs/AI_TOOLS_PRD.md 3b). Until
// 0050 runs every reply says available: false, and the chats stay in the
// browser as before.

const unavailable = (extra: Record<string, unknown> = {}) => NextResponse.json({ available: false, ...extra });

// GET ?tool=jd_decoder&limit=3: the newest saved chats, newest first.
async function handleGET(req: Request) {
  const { userId } = await requireUser();
  const url = new URL(req.url);
  const tool = url.searchParams.get("tool");
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || RECENT_LIST, 1), 50);
  if (tool && !isAccountChatTool(tool)) return NextResponse.json({ available: true, conversations: [] });
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("tool_conversations")
    .select("id, tool, title, updated_at")
    .eq("user_id", userId)
    .in("tool", tool ? [tool] : [...ACCOUNT_CHAT_TOOLS])
    .gte("updated_at", keptSince())
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) {
    if (isMissingTable(error)) return unavailable({ conversations: [] });
    console.error("[conversations] list failed:", error.message);
    return NextResponse.json({ error: "Your saved chats did not load. Try again." }, { status: 500 });
  }
  const conversations: ConversationSummary[] = (data ?? []).map((row) => ({ id: row.id, tool: row.tool, title: row.title, updatedAt: row.updated_at }));
  return NextResponse.json({ available: true, conversations });
}

// POST { id, tool, title, chat }: save the chat as it is now.
async function handlePOST(req: Request) {
  const { userId } = await requireUser();
  const text = await req.text().catch(() => "");
  if (text.length > CONVERSATION_MAX_CHARS + 20_000) return NextResponse.json({ error: "That chat is too long to save." }, { status: 413 });
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  const parsed = SaveConversationSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "That is not a chat we can save." }, { status: 400 });
  const { id, tool, chat } = parsed.data;
  const supabase = await supabaseServer();
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("tool_conversations")
    .upsert({ id, user_id: userId, tool, title: conversationTitle(chat.messages, parsed.data.title), chat, updated_at: now }, { onConflict: "id" });
  if (error) {
    if (isMissingTable(error)) return unavailable({ ok: false });
    console.error("[conversations] save failed:", error.message);
    return NextResponse.json({ error: "Your chat did not save to your account. It is still on this device." }, { status: 500 });
  }
  return NextResponse.json({ available: true, ok: true, updatedAt: now });
}

export const GET = authReplies(handleGET);
export const POST = authReplies(handlePOST);

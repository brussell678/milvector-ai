import { NextResponse } from "next/server";
import { sendDueNotices } from "@/lib/admin/notices";
import { deleteOldConversations } from "@/lib/chat/conversation-cleanup";
import { supabaseAdmin } from "@/lib/supabase/admin";

// The daily retention job (vercel.json): sends the clearing notices that are
// due (lib/admin/notices.ts), and deletes saved chats not used in 90 days
// (lib/chat/conversation-cleanup.ts). Vercel calls it with "Authorization:
// Bearer <CRON_SECRET>"; nobody else can. It never clears a member's records:
// that stays a step the admin takes.

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  const admin = supabaseAdmin();
  if (!admin) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not set." }, { status: 503 });
  const chats = await deleteOldConversations(admin);
  if (!chats.ok) console.error("[cron] retention, old chats:", chats.error);
  const run = await sendDueNotices(admin);
  if (!run.ok) console.error("[cron] retention:", run.error);
  else if (run.notSent.length) console.error("[cron] retention notices not sent:", run.notSent.join(" | "));
  return NextResponse.json({ ...run, chats }, { status: run.ok && chats.ok ? 200 : 503 });
}

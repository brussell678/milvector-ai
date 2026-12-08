import { NextResponse } from "next/server";
import { z } from "zod";
import { authReplies, requireUser } from "@/lib/auth";
import { isMissingColumn } from "@/lib/db-errors";
import { supabaseServer } from "@/lib/supabase/server";

// The member's reminder email setting (lib/reminders.ts): off, monthly or weekly.

const Body = z.object({ frequency: z.enum(["off", "monthly", "weekly"]) });
const NOT_READY = "Reminder emails aren't switched on yet. Check back soon.";

async function handleGET() {
  const { userId } = await requireUser();
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("profiles").select("reminder_frequency").eq("id", userId).maybeSingle();
  if (isMissingColumn(error, "reminder_frequency")) return NextResponse.json({ ready: false, frequency: "off" });
  if (error) return NextResponse.json({ error: "Your setting didn't load. Refresh to try again." }, { status: 500 });
  return NextResponse.json({ ready: true, frequency: (data as { reminder_frequency?: string } | null)?.reminder_frequency ?? "off" });
}

async function handlePOST(req: Request) {
  const { userId } = await requireUser();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pick Off, Monthly or Weekly." }, { status: 400 });
  const supabase = await supabaseServer();
  const { error } = await supabase.from("profiles").update({ reminder_frequency: parsed.data.frequency }).eq("id", userId);
  if (isMissingColumn(error, "reminder_frequency")) return NextResponse.json({ error: NOT_READY }, { status: 409 });
  if (error) return NextResponse.json({ error: "That didn't save. Try again in a few seconds." }, { status: 500 });
  return NextResponse.json({ ok: true, frequency: parsed.data.frequency });
}

export const GET = authReplies(handleGET);
export const POST = authReplies(handlePOST);

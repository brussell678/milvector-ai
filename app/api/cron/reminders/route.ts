import { NextResponse } from "next/server";
import { sendDueReminders } from "@/lib/reminders-run";
import { supabaseAdmin } from "@/lib/supabase/admin";

// The daily reminder job (vercel.json): sends the reminder emails that are
// due (lib/reminders-run.ts). Vercel calls it with "Authorization: Bearer
// <CRON_SECRET>"; nobody else can.

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  const admin = supabaseAdmin();
  if (!admin) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not set." }, { status: 503 });
  const run = await sendDueReminders(admin);
  if (!run.ok) console.error("[cron] reminders:", run.error);
  else if (run.notSent.length) console.error("[cron] reminders not sent:", run.notSent.join(" | "));
  // Not ready (0049 or email not set up) is a quiet day, not a failure.
  return NextResponse.json(run, { status: run.ok || run.notReady ? 200 : 503 });
}

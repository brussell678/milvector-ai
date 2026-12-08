import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

// The link at the bottom of every reminder email. The token in it is the
// member's own (profiles.reminders_token), so it works without signing in.
// GET is the link a person clicks; POST is the mail app's one-click
// unsubscribe (List-Unsubscribe-Post).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function turnOff(token: string | null): Promise<boolean> {
  if (!token || !UUID.test(token)) return false;
  const admin = supabaseAdmin();
  if (!admin) return false;
  const { data, error } = await admin.from("profiles").update({ reminder_frequency: "off" }).eq("reminders_token", token).select("id");
  return !error && (data?.length ?? 0) > 0;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ok = await turnOff(url.searchParams.get("token"));
  return NextResponse.redirect(new URL(`/reminders/off${ok ? "" : "?error=1"}`, url.origin), 303);
}

export async function POST(req: Request) {
  const ok = await turnOff(new URL(req.url).searchParams.get("token"));
  return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
}

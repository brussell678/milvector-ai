import { NextResponse } from "next/server";
import { authReplies, requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { ProfileUpsertSchema } from "@/lib/validators/profile";
import { isMissingCareerColumn, withoutCareerColumns } from "@/lib/career-stage";

async function handleGET() {
  const { userId } = await requireUser();
  const supabase = await supabaseServer();

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ profile: data ?? null });
}

async function handlePOST(req: Request) {
  const { userId } = await requireUser();
  const supabase = await supabaseServer();

  const body = await req.json();
  const parsed = ProfileUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Some profile details could not be saved. Check them and try again.", details: parsed.error.flatten() }, { status: 400 });
  }

  const payload = parsed.data;
  const profilePayload = {
    id: userId,
    ...payload,
    eas_date: payload.eas_date ?? null,
    separation_date: payload.eas_date ?? null,
  };

  if ("terminal_leave_start" in payload) {
    Object.assign(profilePayload, { terminal_leave_start: payload.terminal_leave_start ?? null });
  }
  if ("ptad_start" in payload) {
    Object.assign(profilePayload, { ptad_start: payload.ptad_start ?? null });
  }
  if ("retirement_ceremony_date" in payload) {
    Object.assign(profilePayload, { retirement_ceremony_date: payload.retirement_ceremony_date ?? null });
  }

  let { data, error } = await supabase
    .from("profiles")
    .upsert(profilePayload)
    .select("*")
    .single();
  // Before migration 0047 runs, save everything else rather than nothing.
  if (isMissingCareerColumn(error)) {
    ({ data, error } = await supabase
      .from("profiles")
      .upsert(withoutCareerColumns(profilePayload))
      .select("*")
      .single());
  }

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ profile: data });
}

export const GET = authReplies(handleGET);
export const POST = authReplies(handlePOST);

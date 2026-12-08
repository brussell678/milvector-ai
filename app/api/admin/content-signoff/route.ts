import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { authReplies, requireAdmin } from "@/lib/auth";
import { CONTENT_KEYS, CONTENT_LABELS, CONTENT_SIGNOFF_TAG, CONTENT_VERSIONS } from "@/lib/content-signoff";
import { supabaseServer } from "@/lib/supabase/server";

// Turns a piece of signed-off content on for everyone, or back to admin only
// (docs/SHELL_REDESIGN_PRD.md, section 9). Turning it on is the sign-off: the
// row records who, when, and which version. Admin only, here and in the
// table's row policy (migration 0047).
const ChangeSchema = z.object({ key: z.enum(CONTENT_KEYS), live: z.boolean(), counselReviewed: z.boolean().optional() });
const NOT_READY = "The sign-off switches need migration 0047 run in Supabase first.";

async function handlePATCH(req: Request) {
  const { email } = await requireAdmin();
  const parsed = ChangeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "That is not a piece of content with a switch." }, { status: 400 });

  const { key, live, counselReviewed } = parsed.data;
  if (live && CONTENT_VERSIONS[key] === "not-built") {
    return NextResponse.json({ error: "That content is not built yet." }, { status: 409 });
  }
  if (live && CONTENT_LABELS[key].needsCounsel && !counselReviewed) {
    return NextResponse.json({ error: "Counsel review comes first for this content. Tick the box once counsel has read this version." }, { status: 409 });
  }

  const now = new Date().toISOString();
  const change = live
    ? { live: true, version: CONTENT_VERSIONS[key], signed_off_by: email ?? "admin", signed_off_at: now, counsel_reviewed: !!counselReviewed, updated_at: now }
    : { live: false, updated_at: now };

  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("content_signoff")
    .update(change)
    .eq("content_key", key)
    .select("content_key,live,version,signed_off_by,signed_off_at,counsel_reviewed")
    .maybeSingle();

  if (error) {
    const missing = error.code === "42P01" || error.code === "PGRST205" || /content_signoff/.test(error.message);
    return NextResponse.json({ error: missing ? NOT_READY : error.message }, { status: missing ? 503 : 500 });
  }
  if (!data) return NextResponse.json({ error: NOT_READY }, { status: 503 });

  // The public footer and /terms read the switches through a cached fetch;
  // drop it so the next visit sees the change.
  revalidateTag(CONTENT_SIGNOFF_TAG, { expire: 0 });
  return NextResponse.json({ ok: true, row: data });
}

export const PATCH = authReplies(handlePATCH);

import { NextResponse } from "next/server";
import { authReplies, requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { isMissingColumn } from "@/lib/db-errors";

async function handleGET(req: Request) {
  const { userId } = await requireUser();
  const supabase = await supabaseServer();
  const url = new URL(req.url);
  const includeText = url.searchParams.get("includeText") === "1";

  const base = "id,doc_type,filename,mime_type,size_bytes,text_extracted,created_at,updated_at";
  const list = (fields: string) =>
    supabase
      .from("documents")
      .select(includeText ? `${fields},extracted_text` : fields)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

  // period_end arrives with migration 0048; until then, list without it.
  let { data, error } = await list(`${base},period_end`);
  if (isMissingColumn(error, "period_end")) ({ data, error } = await list(base));

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ documents: data ?? [] });
}

export const GET = authReplies(handleGET);

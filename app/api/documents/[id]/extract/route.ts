import { NextResponse } from "next/server";
import { authReplies, requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { extractTextFromDocumentBuffer } from "@/lib/documents";
import { redactPII } from "@/lib/redact";
import { parseReportEnd } from "@/lib/report-period";

async function handlePOST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { userId } = await requireUser();
  const supabase = await supabaseServer();
  const { id: documentId } = await ctx.params;

  const { data: doc, error: docErr } = await supabase
    .from("documents")
    .select("*")
    .eq("id", documentId)
    .eq("user_id", userId)
    .single();

  if (docErr) return NextResponse.json({ error: docErr.message }, { status: 404 });

  const { data: download, error: dlErr } = await supabase.storage
    .from("documents")
    .download(doc.storage_path);

  if (dlErr || !download) {
    return NextResponse.json({ error: dlErr?.message ?? "Download failed" }, { status: 500 });
  }

  const arrayBuffer = await download.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  let extracted = "";
  try {
    extracted = await extractTextFromDocumentBuffer({
      buffer,
      filename: doc.filename,
      mimeType: doc.mime_type,
    });
  } catch (error) {
    await supabase
      .from("documents")
      .update({ text_extracted: false, extracted_text: null })
      .eq("id", documentId)
      .eq("user_id", userId);

    const message = error instanceof Error ? error.message : "Could not extract text from this file type.";
    return NextResponse.json({ ok: false, error: message }, { status: 200 });
  }

  if (!extracted || extracted.trim().length < 50) {
    // MVP: no OCR fallback; guide the user
    await supabase
      .from("documents")
      .update({ text_extracted: false, extracted_text: null })
      .eq("id", documentId)
      .eq("user_id", userId);

    return NextResponse.json({
      ok: false,
      error: "Could not extract text. Upload a text-based file (.pdf, .docx, .txt, .md) or paste content manually.",
    }, { status: 200 });
  }

  // Scrub SSN and EDIPI / DoD ID numbers before the text is stored or used
  const redaction = redactPII(extracted);

  const { error: upErr } = await supabase
    .from("documents")
    .update({ text_extracted: true, extracted_text: redaction.text })
    .eq("id", documentId)
    .eq("user_id", userId);

  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });

  // A FITREP or EVAL's period end, suggested for the member to confirm in My
  // Files (lib/report-period.ts). Never overwrites a date the member set, and
  // quietly skips if migration 0048 hasn't added the column yet.
  let periodEnd: string | null = null;
  if ((doc.doc_type === "FITREP" || doc.doc_type === "EVAL") && !doc.period_end) {
    periodEnd = parseReportEnd(redaction.text);
    if (periodEnd) {
      const { error: periodErr } = await supabase
        .from("documents")
        .update({ period_end: periodEnd })
        .eq("id", documentId)
        .eq("user_id", userId);
      if (periodErr) periodEnd = null;
    }
  }

  return NextResponse.json({ ok: true, redactions: redaction.counts, redactionTotal: redaction.total, periodEnd });
}

export const POST = authReplies(handlePOST);

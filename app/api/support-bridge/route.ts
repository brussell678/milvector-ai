import { NextResponse } from "next/server";
import { z } from "zod";
import { notifyUserAdminResponse } from "@/lib/email";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { bridgeTicket, helpText, keyCheck, type FeedbackRow } from "@/lib/support-bridge";

// The line to the support desk. GET hands over open cases with the person taken
// out; POST saves an approved reply on a case and emails it to the person, whose
// address never leaves this site. With no SUPPORT_BRIDGE_KEY set the address
// answers 404, so removing that variable turns the whole thing off.

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const Since = z.string().datetime({ offset: true });
const Reply = z.object({
  id: z.string().uuid(),
  reply: z.string().trim().min(1).max(4000),
  status: z.enum(["reviewing", "resolved"]),
});

const answer = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The reason to refuse this caller, or null. */
function refuse(req: Request) {
  const pass = keyCheck(req.headers.get("authorization"), process.env.SUPPORT_BRIDGE_KEY);
  if (pass === "off") return answer({ error: "Not found." }, 404);
  if (pass === "no") return answer({ error: "Not allowed." }, 401);
  return null;
}

export async function GET(req: Request) {
  const refused = refuse(req);
  if (refused) return refused;
  const since = Since.safeParse(new URL(req.url).searchParams.get("since"));
  if (!since.success) return answer({ error: "since must be a date and time." }, 400);
  const admin = supabaseAdmin();
  if (!admin) return answer({ error: "Not set up." }, 503);
  // Only cases nobody has answered: one handled on the admin portal is done.
  const { data, error } = await admin
    .from("feedback")
    .select("id,created_at,user_id,name,email,feedback_type,message,suggested_tool,attachment_url,status")
    .gte("created_at", since.data)
    .in("status", ["new", "reviewing"])
    .is("admin_response", null)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) {
    console.error("[support-bridge] read:", error.message);
    return answer({ error: "The cases could not be read." }, 502);
  }
  const key = process.env.SUPPORT_BRIDGE_KEY as string;
  return answer({ product: "milvector", tickets: (data as FeedbackRow[]).map((row) => bridgeTicket(row, key)), help: helpText() });
}

export async function POST(req: Request) {
  const refused = refuse(req);
  if (refused) return refused;
  const parsed = Reply.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return answer({ error: "Invalid reply." }, 400);
  const admin = supabaseAdmin();
  if (!admin) return answer({ error: "Not set up." }, 503);
  const { id, reply, status } = parsed.data;

  const { data: ticket, error } = await admin
    .from("feedback")
    .select("email,feedback_type,message,status,admin_response,admin_response_updated_at")
    .eq("id", id)
    .maybeSingle();
  if (error) return answer({ error: "The case could not be read." }, 502);
  // The person deleted their account, and their cases went with it: no one to tell.
  if (!ticket) return answer({ ok: true, emailed: false });
  // Sent twice after a dropped connection: the reply already stands.
  if (ticket.admin_response === reply) return answer({ ok: true, emailed: Boolean(ticket.email) });
  // The owner answered this one by hand. That answer stays.
  if (ticket.admin_response && ticket.status !== "reviewing") return answer({ ok: true, emailed: false });

  const { error: saveError } = await admin
    .from("feedback")
    .update({ admin_response: reply, admin_response_updated_at: new Date().toISOString(), status })
    .eq("id", id);
  if (saveError) return answer({ error: "The reply could not be saved." }, 502);
  if (!ticket.email) return answer({ ok: true, emailed: false });

  const sent = await notifyUserAdminResponse({
    to: ticket.email,
    ticketType: ticket.feedback_type ?? "general",
    ticketMessage: ticket.message ?? "",
    adminResponse: reply,
  }).catch(() => false);
  if (sent) return answer({ ok: true, emailed: true });

  // The email did not go: put the case back as it was, so the next try sends it.
  console.error("[support-bridge] the email did not go out for case", id);
  await admin
    .from("feedback")
    .update({ admin_response: ticket.admin_response, admin_response_updated_at: ticket.admin_response_updated_at, status: ticket.status })
    .eq("id", id);
  return answer({ error: "The email did not go out." }, 502);
}

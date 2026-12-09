import type { SupabaseClient } from "@supabase/supabase-js";
import { isMissingTable } from "@/lib/db-errors";
import { keptSince } from "@/lib/chat/conversations";

// Saved chats are kept 90 days after they were last used, then deleted for
// good (docs/AI_TOOLS_PRD.md 3b, the Privacy page). Run by the daily
// retention job. Before migration 0050 runs there is nothing to delete.
export async function deleteOldConversations(admin: SupabaseClient, now = Date.now()): Promise<{ ok: true; deleted: number } | { ok: false; error: string }> {
  const { error, count } = await admin.from("tool_conversations").delete({ count: "exact" }).lt("updated_at", keptSince(now));
  if (error) return isMissingTable(error) ? { ok: true, deleted: 0 } : { ok: false, error: error.message };
  return { ok: true, deleted: count ?? 0 };
}

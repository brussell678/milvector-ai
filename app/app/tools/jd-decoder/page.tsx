import { redirect } from "next/navigation";
import { JdChat } from "@/components/chat/jd-chat";
import { savedChat } from "@/lib/chat/conversations";
import { supabaseServer } from "@/lib/supabase/server";

// The Job Description Decoder, a chat (docs/CHAT_TOOLS_PLAN.md, 2.1; its
// classic page retired in AI Tools Phase 7). ?c=<id> opens a chat saved on
// the account (docs/AI_TOOLS_PRD.md 3b).
export default async function JdDecoderPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  return <JdChat userId={user.id} open={savedChat(Array.isArray(params.c) ? params.c[0] : params.c)} />;
}

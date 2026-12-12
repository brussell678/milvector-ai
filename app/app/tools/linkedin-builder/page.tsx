import { redirect } from "next/navigation";
import { LinkedinChat } from "@/components/chat/linkedin-chat";
import { savedChat } from "@/lib/chat/conversations";
import { supabaseServer } from "@/lib/supabase/server";

// The LinkedIn Profile Builder, a chat (docs/AI_TOOLS_PRD.md, Phase 6c; its
// classic page retired in Phase 7). ?c=<id> opens a saved chat.
export default async function LinkedinBuilderPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  return <LinkedinChat userId={user.id} open={savedChat(one(params.c))} />;
}

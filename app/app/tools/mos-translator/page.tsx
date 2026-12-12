import { redirect } from "next/navigation";
import { MosChat } from "@/components/chat/mos-chat";
import { savedChat } from "@/lib/chat/conversations";
import { supabaseServer } from "@/lib/supabase/server";

// The MOS Translator, a chat (docs/CHAT_TOOLS_PLAN.md, 1.1; its classic page
// retired in AI Tools Phase 7). ?mos= and ?welcome=1, set by the welcome flow
// and the new-member home, fill in the MOS. ?c=<id> opens a chat saved on the
// account (docs/AI_TOOLS_PRD.md 3b).
export default async function MosTranslatorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  return <MosChat userId={user.id} initialMos={one(params.mos).slice(0, 40)} welcome={one(params.welcome) === "1"} open={savedChat(one(params.c))} />;
}

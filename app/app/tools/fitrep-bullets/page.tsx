import { redirect } from "next/navigation";
import { MasterChat } from "@/components/chat/master-chat";
import { savedChat } from "@/lib/chat/conversations";
import { supabaseServer } from "@/lib/supabase/server";

// The Master Resume Builder, a chat (docs/AI_TOOLS_PRD.md, Phase 6b; its
// classic page, with Legacy Bullets and building from pasted records, retired
// in Phase 7). ?c=<id> opens a saved chat; ?role= (from the MOS Translator)
// fills in the role.
export default async function MasterResumePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  return <MasterChat userId={user.id} open={savedChat(one(params.c))} role={one(params.role)?.slice(0, 200) ?? null} />;
}

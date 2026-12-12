import { MasterChat } from "@/components/chat/master-chat";
import { MasterResumeClassic } from "@/components/tools/master-resume-classic";
import { chatEnabled } from "@/lib/chat/access";
import { CHAT_TOOLS } from "@/lib/chat/tools";
import { savedChat } from "@/lib/chat/conversations";
import { supabaseServer } from "@/lib/supabase/server";

// The Master Resume Builder. Whoever its chat is open to (the admin first,
// then members once the admin portal opens it) gets the chat view
// (docs/AI_TOOLS_PRD.md, Phase 6b); everyone else gets today's page, which
// stays at ?view=classic. ?c=<id> opens a saved chat; ?role= (from the MOS
// Translator) fills in the role.
export default async function MasterResumePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const chat = !!user && (await chatEnabled(CHAT_TOOLS.fitrep_bullets.key, user.email));

  if (chat && user && one(params.view) !== "classic") {
    return <MasterChat userId={user.id} open={savedChat(one(params.c))} role={one(params.role)?.slice(0, 200) ?? null} />;
  }
  return <MasterResumeClassic chatAvailable={chat} />;
}

import { JdChat } from "@/components/chat/jd-chat";
import { JdDecoderClassic } from "@/components/tools/jd-decoder-classic";
import { chatEnabled } from "@/lib/chat/access";
import { CHAT_TOOLS } from "@/lib/chat/tools";
import { savedChat } from "@/lib/chat/conversations";
import { supabaseServer } from "@/lib/supabase/server";

// The Job Description Decoder. Whoever the chat is open to (the admin first,
// then members once the admin portal opens it) gets the chat view; everyone else gets
// today's page, which stays at ?view=classic (docs/CHAT_TOOLS_PLAN.md, 2.1).
// ?c=<id> opens a chat saved on the account (docs/AI_TOOLS_PRD.md 3b).
export default async function JdDecoderPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const view = Array.isArray(params.view) ? params.view[0] : params.view;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const chat = !!user && (await chatEnabled(CHAT_TOOLS.jd_decoder.key, user.email));

  if (chat && user && view !== "classic") return <JdChat userId={user.id} open={savedChat(Array.isArray(params.c) ? params.c[0] : params.c)} />;
  return <JdDecoderClassic chatAvailable={chat} />;
}

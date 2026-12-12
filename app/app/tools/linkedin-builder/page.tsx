import { LinkedinChat } from "@/components/chat/linkedin-chat";
import { LinkedinBuilderClassic } from "@/components/tools/linkedin-builder-classic";
import { chatEnabled } from "@/lib/chat/access";
import { CHAT_TOOLS } from "@/lib/chat/tools";
import { savedChat } from "@/lib/chat/conversations";
import { supabaseServer } from "@/lib/supabase/server";

// The LinkedIn Profile Builder. Whoever its chat is open to (the admin first,
// then members once the admin portal opens it) gets the chat view
// (docs/AI_TOOLS_PRD.md, Phase 6c); everyone else gets today's page, which
// stays at ?view=classic. ?c=<id> opens a saved chat.
export default async function LinkedinBuilderPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const chat = !!user && (await chatEnabled(CHAT_TOOLS.linkedin_builder.key, user.email));

  if (chat && user && one(params.view) !== "classic") {
    return <LinkedinChat userId={user.id} open={savedChat(one(params.c))} />;
  }
  return <LinkedinBuilderClassic chatAvailable={chat} />;
}

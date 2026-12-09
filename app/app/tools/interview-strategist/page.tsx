import { InterviewChat } from "@/components/chat/interview-chat";
import { InterviewStrategistClassic } from "@/components/tools/interview-strategist-classic";
import { chatEnabled } from "@/lib/chat/access";
import { CHAT_TOOLS } from "@/lib/chat/tools";
import { savedChat } from "@/lib/chat/conversations";
import { supabaseServer } from "@/lib/supabase/server";

// The Interview Strategist. Whoever its chat is open to (the admin first, then
// members once the admin portal opens it) gets the chat view
// (docs/AI_TOOLS_PRD.md, Phase 6a); everyone else gets today's page, which
// stays at ?view=classic. ?c=<id> opens a saved chat; ?job=<id>&resume=<id>
// starts on one of the member's jobs with the resume built for it.
export default async function InterviewStrategistPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const chat = !!user && (await chatEnabled(CHAT_TOOLS.interview_strategist.key, user.email));

  if (chat && user && one(params.view) !== "classic") {
    const job = one(params.job);
    const resume = one(params.resume);
    const uuid = (value: string | null) => (value && /^[0-9a-f-]{36}$/i.test(value) ? value : null);
    return <InterviewChat userId={user.id} open={savedChat(one(params.c))} job={uuid(job)} resume={uuid(resume)} />;
  }
  return <InterviewStrategistClassic chatAvailable={chat} />;
}

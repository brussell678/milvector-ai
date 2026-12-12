import { redirect } from "next/navigation";
import { InterviewChat } from "@/components/chat/interview-chat";
import { savedChat } from "@/lib/chat/conversations";
import { supabaseServer } from "@/lib/supabase/server";

// The Interview Strategist, a chat (docs/AI_TOOLS_PRD.md, Phase 6a; its
// classic page retired in Phase 7). ?c=<id> opens a saved chat;
// ?job=<id>&resume=<id> starts on one of the member's jobs with the resume
// built for it.
export default async function InterviewStrategistPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const uuid = (value: string | null) => (value && /^[0-9a-f-]{36}$/i.test(value) ? value : null);
  return <InterviewChat userId={user.id} open={savedChat(one(params.c))} job={uuid(one(params.job))} resume={uuid(one(params.resume))} />;
}

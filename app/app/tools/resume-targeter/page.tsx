import { redirect } from "next/navigation";
import { ResumeChat } from "@/components/chat/resume-chat";
import { savedChat } from "@/lib/chat/conversations";
import { loadSavedBuild } from "@/lib/resume/saved-build";
import { supabaseServer } from "@/lib/supabase/server";
import type { SavedFit } from "@/lib/resume/fit-check";

// The Targeted Resume Builder (docs/TARGETED_RESUME_PLAN.md): a resume for one
// job, written only from the member's own master and checked line by line.
//
// Links from other tools land here prefilled: ?title= from the MOS Translator
// sets the job title; ?jd=<run id> from the JD Decoder sets the posting it
// decoded, its job title, and its fit (the member's own run only). ?review=
// <resume id> reopens a saved resume at its line review: a locked download
// sends the member here (docs/CHAT_TOOLS_PLAN.md, D15). ?job=<id> opens one
// of the member's jobs (docs/AI_TOOLS_PRD.md 3c). ?c=<id> opens a chat
// saved on the account (docs/AI_TOOLS_PRD.md 3b). A chat for every member;
// its classic page was retired in AI Tools Phase 7.
export default async function ResumeTargeterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const params = { title: one(raw.title), jd: one(raw.jd), review: one(raw.review), c: one(raw.c), job: one(raw.job) };
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  let initialPosting = "";
  let decodedTitle = "";
  let initialFit: SavedFit | null = null;
  if (params.jd && /^[0-9a-f-]{36}$/i.test(params.jd)) {
    const { data } = await supabase.from("tool_runs").select("output_json").eq("id", params.jd).eq("user_id", user.id).maybeSingle<{ output_json: Record<string, unknown> | null }>();
    const out = data?.output_json;
    if (typeof out?._jdText === "string") initialPosting = out._jdText;
    if (typeof out?.job_title === "string") decodedTitle = out.job_title;
    // The JD Decoder's fit, shown again rather than checked twice (one fit answer).
    const fit = out?._fit as SavedFit | undefined;
    if (initialPosting && fit && typeof fit.sourceRef === "string" && Array.isArray(fit.fitMap?.requirements)) initialFit = fit;
  }
  // ?job=<id>: one of the member's jobs (Phase 3c). Its posting fills in when
  // ?jd= did not, and its title and company, which a decode may not know.
  let initialCompany = "";
  let initialLink = "";
  let initialJobId: string | null = null;
  if (params.job && /^[0-9a-f-]{36}$/i.test(params.job)) {
    const { data: job } = await supabase.from("jobs").select("id, title, company, link, posting_text").eq("id", params.job).eq("user_id", user.id).maybeSingle();
    if (job) {
      initialJobId = job.id as string;
      initialCompany = (job.company as string | null) ?? "";
      initialLink = (job.link as string | null) ?? "";
      if (!initialPosting && typeof job.posting_text === "string") initialPosting = job.posting_text;
      if (!decodedTitle && typeof job.title === "string") decodedTitle = job.title;
    }
  }
  const initialTitle = (typeof params.title === "string" ? params.title : decodedTitle).slice(0, 200);
  const savedReview = params.review ? await loadSavedBuild(supabase, user.id, params.review) : null;
  return <ResumeChat userId={user.id} initialTitle={initialTitle} initialPosting={initialPosting} initialFit={initialFit} initialReview={savedReview} initialJob={initialJobId ? { id: initialJobId, company: initialCompany.slice(0, 200), link: initialLink } : null} open={savedChat(params.c)} />;
}

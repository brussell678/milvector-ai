import { redirect } from "next/navigation";
import { AppendixJChat } from "@/components/chat/appendix-j-chat";
import { supabaseServer } from "@/lib/supabase/server";

// The Appendix J Request tool, a chat (docs/AI_TOOLS_PRD.md, Phase 8). The
// profile fills in the grade, the kind of request and the month; a failed
// lookup opens it empty, which is harmless. It is for Marines who retire or
// transfer to the FMCR, and says so to anyone else.
export default async function AppendixJPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { data } = await supabase.from("profiles").select("full_name,rank,branch,eas_date,separation_type,years_service_at_eas").eq("id", user.id).maybeSingle();
  const branch = String(data?.branch ?? "USMC").toUpperCase();
  const forOthers = branch !== "USMC" || data?.separation_type === "separate";
  return (
    <AppendixJChat
      userId={user.id}
      forOthers={forOthers}
      profile={{
        rank: data?.rank ?? null,
        fullName: data?.full_name ?? null,
        eas: data?.eas_date ?? null,
        yearsAtEas: typeof data?.years_service_at_eas === "number" ? data.years_service_at_eas : null,
      }}
    />
  );
}

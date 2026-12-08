import { redirect } from "next/navigation";
import { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { WorkspacePhoneTabs, WorkspacePhoneTopBar } from "@/components/layout/workspace-phone-nav";
import { WorkspaceSidebar } from "@/components/layout/workspace-sidebar";
import { AnnouncementBar, type AnnouncementUpdate } from "@/components/announcement-bar";
import { isAdminEmail } from "@/lib/auth";
import { aiToolsNav } from "@/lib/nav";
import { memberDisplay } from "@/lib/member-display";
import { supabaseServer } from "@/lib/supabase/server";
import { toolVisible } from "@/lib/tools/preview";
import { ANNOUNCEMENT_WINDOW_DAYS } from "@/lib/updates/announcement";

// Only surface the bar for genuinely recent updates. When it's been dry, the
// bar is simply absent, with no stale "last updated months ago" nag. The full
// dated record still lives on the What's New page. The window is shared with
// the admin's What's New page (lib/updates/announcement.ts).

function isoDaysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth");
  const isAdmin = isAdminEmail(user.email);
  const [, notificationsCountRes, profileRes] = await Promise.all([
    // Records that the member used MilVector today (at most twice a day), for
    // the retention timeline (migration 0046). Before 0046 it fails harmlessly.
    supabase.rpc("touch_last_seen").then(
      () => null,
      () => null,
    ),
    supabase
      .from("message_board_notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null),
    supabase.from("profiles").select("full_name,rank").eq("id", user.id).maybeSingle(),
  ]);
  const unreadBoardNotifications = notificationsCountRes.error ? 0 : notificationsCountRes.count ?? 0;
  const { displayName, initials } = memberDisplay(profileRes.data, user.email);
  const tools = aiToolsNav((tool) => toolVisible(tool, user.email));

  const announcementCutoff = isoDaysAgo(ANNOUNCEMENT_WINDOW_DAYS);
  const { data: latestUpdate } = await supabase
    .from("product_updates")
    .select("id,title,category,is_user_requested,published_at")
    .eq("published", true)
    .gte("published_at", announcementCutoff)
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nav = { isAdmin, unreadBoardNotifications, tools, displayName, initials };

  return (
    <div className="ws-root">
      <WorkspaceSidebar {...nav} />
      <WorkspacePhoneTopBar initials={initials} />
      <div className="ws-main">
        <AppShell>
          <AnnouncementBar update={(latestUpdate as AnnouncementUpdate | null) ?? null} />
          {children}
        </AppShell>
      </div>
      <WorkspacePhoneTabs isAdmin={isAdmin} unreadBoardNotifications={unreadBoardNotifications} />
    </div>
  );
}

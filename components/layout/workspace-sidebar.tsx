"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, LogOut } from "lucide-react";
import { ALL_TOOLS_HREF, navItem, toolMatches, visibleNavItems, type NavItem, type NavTool } from "@/lib/nav";
import { setStoredValue, useStoredValue } from "@/lib/use-stored-value";
import { ThemeToggleIcon } from "@/components/layout/workspace-theme-toggle";
import { SidebarRecentChats } from "@/components/chat/saved-chats";

// The desktop workspace nav: a fixed 248px column that scrolls on short
// screens, so Sign out never falls off the bottom. Navigation is drawn as
// navigation (icon and text, a soft active state), never as buttons.

export type WorkspaceNavProps = {
  isAdmin: boolean;
  unreadBoardNotifications: number;
  tools: { featured: NavTool[]; count: number };
  displayName: string;
  initials: string;
};

// v2: the list now starts closed. A new key so a list opened under the old
// rule (clicking the label opened it) starts closed again.
const TOOLS_OPEN_KEY = "mv-nav-tools-open-v2";

export function BoardBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ws-count ws-count-solid">
      {count}
      <span className="sr-only"> unread</span>
    </span>
  );
}

export function WorkspaceSidebar({ isAdmin, unreadBoardNotifications, tools, displayName, initials }: WorkspaceNavProps) {
  const pathname = usePathname();
  // Closed by default. Only the arrow opens it; the member's choice is
  // remembered on this device.
  const stored = useStoredValue(TOOLS_OPEN_KEY);
  const toolsOpen = stored === "1";
  const items = visibleNavItems(isAdmin);
  const toolsItem = navItem("tools");
  const ToolsIcon = toolsItem.icon;

  function link(item: NavItem) {
    const active = item.matches(pathname);
    const Icon = item.icon;
    return (
      <Link key={item.id} href={item.href} className="ws-nav-link" aria-current={active ? "page" : undefined}>
        <Icon size={18} strokeWidth={2} aria-hidden="true" />
        <span className="flex-1">{item.label}</span>
        {item.badge === "board" ? <BoardBadge count={unreadBoardNotifications} /> : null}
      </Link>
    );
  }

  const main = items.filter((item) => item.group === "main" && item.id !== "tools");
  const community = items.filter((item) => item.group === "community");
  const utility = items.filter((item) => item.group === "utility");
  const profile = navItem("profile");
  const profileActive = profile.matches(pathname);

  return (
    <aside className="ws-sidebar" aria-label="Sidebar">
      <div className="ws-brand-row">
        <Link href="/app" className="ws-brand">
          <Image src="/assets/milvector-ai-logo-transparent.png" alt="" width={30} height={30} className="object-contain" />
          <span>MILVECTOR AI</span>
        </Link>
        <ThemeToggleIcon />
      </div>

      {/* Who is signed in, and the way out, sit together under the logo. */}
      <div className="ws-account">
        <Link href={profile.href} className="ws-profile" aria-current={profileActive ? "page" : undefined}>
          <span className="ws-avatar" aria-hidden="true">
            {initials}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold">{displayName}</span>
            <span className="text-xs text-[var(--muted)]">Profile and settings</span>
          </span>
        </Link>
        <form action="/api/auth/signout" method="post">
          <button type="submit" className="ws-icon-button" aria-label="Sign out" title="Sign out">
            <LogOut size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </form>
      </div>

      <nav aria-label="Workspace" className="ws-nav">
        {link(main[0])}

        {/* AI Tools: two controls. The label opens the AI Tools page and leaves
            the list as it is; only the chevron opens or closes the list. */}
        <div className="ws-nav-split">
          <Link
            href={ALL_TOOLS_HREF}
            className="ws-nav-link ws-nav-group"
            aria-current={pathname === ALL_TOOLS_HREF ? "page" : undefined}
          >
            <ToolsIcon size={18} strokeWidth={2} aria-hidden="true" className="text-[var(--accent)]" />
            <span className="flex-1">{toolsItem.label}</span>
            <span className="ws-count">
              {tools.count}
              <span className="sr-only"> tools</span>
            </span>
          </Link>
          <button
            type="button"
            className="ws-nav-toggle"
            aria-expanded={toolsOpen}
            aria-controls="ws-tools-list"
            aria-label={toolsOpen ? "Hide the AI Tools list" : "Show the AI Tools list"}
            title={toolsOpen ? "Hide the list" : "Show the list"}
            onClick={() => setStoredValue(TOOLS_OPEN_KEY, toolsOpen ? "0" : "1")}
          >
            <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" className={`ws-chevron ${toolsOpen ? "rotate-90" : ""}`} />
          </button>
        </div>
        <ul id="ws-tools-list" className="ws-tools-list" hidden={!toolsOpen}>
          {tools.featured.map((tool) => (
            <li key={tool.href}>
              <Link href={tool.href} className="ws-tool-link" aria-current={toolMatches(tool.href, pathname) ? "page" : undefined}>
                {tool.label}
              </Link>
            </li>
          ))}
          <li>
            <Link href={ALL_TOOLS_HREF} className="ws-tool-link ws-tool-all" aria-current={pathname === ALL_TOOLS_HREF ? "page" : undefined}>
              All {tools.count} tools
            </Link>
          </li>
        </ul>
        {toolsOpen ? <SidebarRecentChats /> : null}

        {main.slice(1).map(link)}
        <div className="ws-divider" role="separator" />
        {community.map(link)}
      </nav>

      <nav aria-label="More" className="ws-footer">
        {utility.map((item) => (
          <Link key={item.id} href={item.href} className="ws-small-link" aria-current={item.matches(pathname) ? "page" : undefined}>
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

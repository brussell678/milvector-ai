// The workspace navigation, in one place. The desktop sidebar, the phone tab
// bar and the phone More sheet all render from this file, so a destination
// added here shows up everywhere and the lists cannot drift apart again.
// lib/nav.test.ts checks that every tool is reachable and every link resolves.

import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Calculator,
  Ellipsis,
  Folder,
  HandHeart,
  House,
  LifeBuoy,
  ListChecks,
  Megaphone,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { toolGroups, type ToolCard } from "@/lib/tools/registry";

export type NavId =
  | "home"
  | "tools"
  | "plan"
  | "files"
  | "community"
  | "knowledge"
  | "whats-new"
  | "support"
  | "donate"
  | "profile"
  | "admin";

/**
 * main: the four places a member works (sidebar top, phone tabs).
 * community: the people and reading side (sidebar under the divider).
 * utility: small links in the sidebar footer.
 * account: the profile row.
 */
export type NavGroup = "main" | "community" | "utility" | "account";

export type NavItem = {
  id: NavId;
  label: string;
  /** A shorter label for the phone tab bar, when the full one is too long. */
  shortLabel?: string;
  href: string;
  icon: LucideIcon;
  group: NavGroup;
  adminOnly?: boolean;
  /** Shows the unread Community count. */
  badge?: "board";
  matches: (pathname: string) => boolean;
};

function under(href: string) {
  return (pathname: string) => pathname === href || pathname.startsWith(`${href}/`);
}

export const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", href: "/app", icon: House, group: "main", matches: (p) => p === "/app" },
  { id: "tools", label: "AI Tools", href: "/app/tools", icon: Sparkles, group: "main", matches: under("/app/tools") },
  // The route stays /app/timeline; only the label changed.
  { id: "plan", label: "My Plan", shortLabel: "Plan", href: "/app/timeline", icon: ListChecks, group: "main", matches: under("/app/timeline") },
  {
    id: "files",
    label: "My Files",
    shortLabel: "Files",
    href: "/app/documents",
    icon: Folder,
    group: "main",
    // My Files covers uploads (Documents) and saved work (Library).
    matches: (p) => under("/app/documents")(p) || under("/app/library")(p),
  },
  { id: "community", label: "Community", href: "/app/message-board", icon: Users, group: "community", badge: "board", matches: under("/app/message-board") },
  { id: "knowledge", label: "Knowledge Base", href: "/app/knowledge-base", icon: BookOpen, group: "community", matches: under("/app/knowledge-base") },
  { id: "whats-new", label: "What's New", href: "/app/whats-new", icon: Megaphone, group: "utility", matches: under("/app/whats-new") },
  { id: "support", label: "Support", href: "/app/feedback", icon: LifeBuoy, group: "utility", matches: under("/app/feedback") },
  { id: "donate", label: "Donate", href: "/app/donate", icon: HandHeart, group: "utility", matches: under("/app/donate") },
  { id: "admin", label: "Admin", href: "/app/admin", icon: ShieldCheck, group: "utility", adminOnly: true, matches: under("/app/admin") },
  { id: "profile", label: "Profile", href: "/app/profile", icon: UserRound, group: "account", matches: under("/app/profile") },
];

export function navItem(id: NavId): NavItem {
  const item = NAV_ITEMS.find((entry) => entry.id === id);
  if (!item) throw new Error(`Unknown nav item: ${id}`);
  return item;
}

/** The items this member may see (Admin only for admins). */
export function visibleNavItems(isAdmin: boolean): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
}

// ─── Phone ──────────────────────────────────────────────────────────

/** The bottom tab bar, left to right. A fifth tab, More, opens the sheet. */
export const PHONE_TAB_IDS: NavId[] = ["home", "tools", "plan", "files"];

export const MORE_TAB = { label: "More", icon: Ellipsis } as const;

/** A tool that also gets a shortcut of its own in the phone More sheet. */
export const MORE_TOOL_SHORTCUTS = [{ label: "Pay Calculator", href: "/app/tools/retirement-calculator", icon: Calculator }] as const;

/** Everything not on a tab, in the order the More sheet lists it. */
export const MORE_SHEET_IDS: NavId[] = ["community", "knowledge", "whats-new", "support", "donate", "profile", "admin"];

// ─── AI Tools ───────────────────────────────────────────────────────

/** The tools the desktop sidebar lists by name, in this order. */
export const FEATURED_TOOL_HREFS = [
  "/app/tools/mos-translator",
  "/app/tools/fitrep-bullets",
  "/app/tools/resume-targeter",
  "/app/tools/jd-decoder",
  "/app/tools/linkedin-builder",
  "/app/tools/interview-strategist",
] as const;

export const ALL_TOOLS_HREF = "/app/tools";

export type NavTool = { href: string; label: string };

export function allTools(): ToolCard[] {
  return toolGroups.flatMap((group) => group.tools);
}

/**
 * The AI Tools group as one member sees it: the featured tools they can open
 * and how many tools they can open in all. Visibility is decided by the
 * caller (toolVisible in lib/tools/preview.ts), which knows the member.
 */
export function aiToolsNav(isVisible: (tool: ToolCard) => boolean): { featured: NavTool[]; count: number } {
  const visible = allTools().filter(isVisible);
  const featured = FEATURED_TOOL_HREFS.flatMap((href) => {
    const tool = visible.find((entry) => entry.href === href);
    return tool ? [{ href: tool.href, label: tool.title }] : [];
  });
  return { featured, count: visible.length };
}

/** True when the path is this tool's page or one of its sub-pages. */
export function toolMatches(href: string, pathname: string): boolean {
  return under(href)(pathname);
}

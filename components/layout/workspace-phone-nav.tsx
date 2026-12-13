"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useState, type ReactNode } from "react";
import { LogOut, type LucideIcon } from "lucide-react";
import { MORE_SHEET_IDS, MORE_TAB, MORE_TOOL_SHORTCUTS, PHONE_TAB_IDS, navItem, toolMatches, visibleNavItems } from "@/lib/nav";
import { Sheet } from "@/components/ui/sheet";
import { ThemeToggleIcon, ThemeToggleRow } from "@/components/layout/workspace-theme-toggle";
import { BoardBadge, type WorkspaceNavProps } from "@/components/layout/workspace-sidebar";

// The workspace on a phone: a slim top bar (logo, theme, profile), a fixed
// bottom tab bar (Home, AI Tools, Plan, Files, More), and the More sheet for
// everything else. Every destination is at most two taps away.

export function WorkspacePhoneTopBar({ initials }: Pick<WorkspaceNavProps, "initials">) {
  const profile = navItem("profile");
  return (
    <header className="ws-phone-bar">
      <Link href="/app" className="flex min-h-11 min-w-0 items-center gap-2">
        <Image src="/assets/milvector-ai-logo-transparent.png" alt="" width={26} height={26} className="shrink-0 object-contain" />
        <span className="truncate text-[15px] font-extrabold tracking-[0.04em] text-[var(--accent)]">MILVECTOR AI</span>
      </Link>
      <span className="flex items-center gap-1">
        <ThemeToggleIcon />
        <Link href={profile.href} aria-label={initials ? `${initials}, your profile` : "Your profile"} className="ws-phone-avatar">
          <span aria-hidden="true">{initials}</span>
        </Link>
      </span>
    </header>
  );
}

export function WorkspacePhoneTabs({ isAdmin, unreadBoardNotifications }: Pick<WorkspaceNavProps, "isAdmin" | "unreadBoardNotifications">) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  // Close the sheet when a link inside it changes the page (adjusted during
  // render, not in an effect).
  const [lastPathname, setLastPathname] = useState(pathname);
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setMoreOpen(false);
  }

  const visible = new Set(visibleNavItems(isAdmin).map((item) => item.id));
  const sheetItems = MORE_SHEET_IDS.filter((id) => visible.has(id)).map(navItem);
  const moreActive = sheetItems.some((item) => item.matches(pathname));
  const MoreIcon = MORE_TAB.icon;

  return (
    <>
      <nav aria-label="Workspace" className="ws-tabs">
        {PHONE_TAB_IDS.map(navItem).map((item) => {
          const Icon = item.icon;
          const active = item.matches(pathname);
          return (
            <Link key={item.id} href={item.href} className="ws-tab" aria-current={active ? "page" : undefined}>
              <Icon size={22} strokeWidth={2} aria-hidden="true" className={item.id === "tools" ? "text-[var(--accent)]" : undefined} />
              {item.shortLabel ?? item.label}
            </Link>
          );
        })}
        <button
          type="button"
          className="ws-tab"
          data-active={moreActive ? "true" : undefined}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
        >
          <MoreIcon size={22} strokeWidth={2} aria-hidden="true" />
          {MORE_TAB.label}
          {unreadBoardNotifications > 0 ? (
            <span className="ws-tab-dot">
              <span className="sr-only">, unread community replies</span>
            </span>
          ) : null}
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen} title="More">
        <ul className="grid gap-0.5" role="list">
          {sheetItems.map((item) => (
            <Fragment key={item.id}>
              <SheetLink href={item.href} label={item.label} icon={item.icon} active={item.matches(pathname)}>
                {item.badge === "board" ? <BoardBadge count={unreadBoardNotifications} /> : null}
              </SheetLink>
              {/* Tool shortcuts sit right after the reading links. */}
              {item.id === "knowledge"
                ? MORE_TOOL_SHORTCUTS.map((tool) => (
                    <SheetLink key={tool.href} href={tool.href} label={tool.label} icon={tool.icon} active={toolMatches(tool.href, pathname)} />
                  ))
                : null}
            </Fragment>
          ))}
        </ul>
        <div className="mt-3 grid gap-2 border-t border-[var(--line-soft)] pt-3">
          <ThemeToggleRow className="ws-theme-row-lg" />
          <form action="/api/auth/signout" method="post">
            <button type="submit" className="ws-sheet-link w-full">
              <LogOut size={20} strokeWidth={2} aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      </Sheet>
    </>
  );
}

function SheetLink({
  href,
  label,
  icon: Icon,
  active,
  children,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  children?: ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="ws-sheet-link" aria-current={active ? "page" : undefined}>
        <Icon size={20} strokeWidth={2} aria-hidden="true" />
        <span className="flex-1">{label}</span>
        {children}
      </Link>
    </li>
  );
}

// The public site's navigation, in one place: the desktop header row, the
// phone menu and the footer render from these lists, so they cannot drift.

export type PublicLink = { href: string; label: string; /** Hidden in the desktop row below 1024px (it stays in the footer). */ wideOnly?: boolean };

export const PUBLIC_NAV: PublicLink[] = [
  { href: "/platform", label: "Why MilVector" },
  { href: "/tools", label: "AI Tools" },
  { href: "/retirement-calculator", label: "Pay Calculator" },
  { href: "/knowledge-base", label: "Knowledge Base", wideOnly: true },
  { href: "/message-board", label: "Community", wideOnly: true },
];

export const SIGN_IN_HREF = "/auth";
export const SIGN_UP_HREF = "/auth?mode=signup";

/** Footer "Explore": the header links plus the pages that moved out of it. */
export const FOOTER_EXPLORE: PublicLink[] = [
  ...PUBLIC_NAV,
  { href: "/library", label: "Resource Library" },
  { href: "/whats-new", label: "What's New" },
];

/** Footer "Support". Terms of Use is added only once it is signed off (see lib/content-signoff.ts). */
export const FOOTER_SUPPORT: PublicLink[] = [
  { href: "/donate", label: "Donate" },
  { href: "/feedback", label: "Give feedback" },
  { href: "/privacy", label: "Privacy Policy" },
];

export const TERMS_LINK: PublicLink = { href: "/terms", label: "Terms of Use" };

export function publicLinkActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Brandon is on terminal leave until 2027-01-31, so "veteran" (discharged or
// released) is only accurate from the day after. The line appears on its own
// then; static pages revalidate often enough to pick it up.
export const VETERAN_OWNED_FROM = new Date("2027-02-01T00:00:00-05:00");

export function builtByLine(now: Date = new Date()): string {
  return now >= VETERAN_OWNED_FROM
    ? "Built by Marines, for service members. A veteran-owned business."
    : "Built by Marines, for service members.";
}

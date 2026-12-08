"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { PUBLIC_NAV, SIGN_IN_HREF, SIGN_UP_HREF, publicLinkActive } from "@/lib/public-nav";

// Width budget. The row must fit without scrolling at every desktop width,
// with room to spare for a Windows scrollbar and font rendering differences.
// The five links measure about 520px, Sign in about 60px and the
// "Create free account" button about 170px, so:
//   768 to 1023:  logo icon, the first three links (the rest are in the footer)
//   1024 to 1279: logo icon, all five links
//   1280 and up:  logo with the MILVECTOR AI wordmark, all five links
// Adding a link means re-measuring.
export function PrimaryNav() {
  const pathname = usePathname();

  const isActive = (href: string) => publicLinkActive(href, pathname);

  return (
    <nav
      className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-2.5 sm:px-6"
      aria-label="Primary"
    >
      {/* Logo + wordmark */}
      <Link href="/" className="mr-2 flex shrink-0 items-center gap-2.5">
        <Image
          src="/assets/milvector-ai-logo-transparent.png"
          alt="MilVector AI"
          width={30}
          height={30}
          className="object-contain"
        />
        <span className="hidden font-extrabold tracking-wide text-[var(--accent)] xl:block">
          MILVECTOR AI
        </span>
      </Link>

      {/* Center nav links. Sized to fit (see the width budget above); the
          scroll setting is only a last resort and should never show. */}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-0.5 overflow-x-auto">
        {PUBLIC_NAV.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={[
              isActive(link.href) ? "nav-link-active" : "nav-link",
              link.wideOnly ? "hidden lg:inline-flex" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-current={isActive(link.href) ? "page" : undefined}
          >
            {link.label}
          </Link>
        ))}
      </div>

      {/* Theme toggle, outside the link row, between links and CTA */}
      <ThemeToggle />

      {/* Sign in, then the one action this header wants */}
      <Link href={SIGN_IN_HREF} className="nav-link nav-signin shrink-0">
        Sign in
      </Link>
      <Link href={SIGN_UP_HREF} className="btn btn-primary shrink-0 !min-h-9 !py-1.5 text-sm">
        Create free account
      </Link>
    </nav>
  );
}

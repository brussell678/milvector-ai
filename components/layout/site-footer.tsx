import Image from "next/image";
import Link from "next/link";
import { contentLive } from "@/lib/content-signoff";
import { FOOTER_EXPLORE, FOOTER_SUPPORT, TERMS_LINK, builtByLine } from "@/lib/public-nav";

// The public site footer (docs/SHELL_REDESIGN_PRD.md, 2.5). The workspace does
// not show it (SiteFooterGate in app/layout.tsx).

export async function SiteFooter() {
  const termsLive = await contentLive("terms");
  const support = termsLive ? [...FOOTER_SUPPORT, TERMS_LINK] : FOOTER_SUPPORT;
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="relative mx-auto max-w-6xl">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-2.5">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2.5">
              <Image src="/assets/milvector-ai-logo-transparent.png" alt="" width={26} height={26} className="object-contain" />
              <span className="font-extrabold tracking-wide text-white">MILVECTOR AI</span>
            </Link>
            <p className="site-footer-kicker !text-[#5ddea8]">Built for a whole career</p>
            <p className="site-footer-body">Free AI tools and a dated plan for service members, from your first evaluation to your last day in uniform.</p>
          </div>

          <nav aria-label="Explore" className="flex flex-col gap-2.5">
            <p className="site-footer-kicker">Explore</p>
            <ul className="flex flex-col md:gap-2.5">
              {FOOTER_EXPLORE.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="inline-flex min-h-11 items-center text-sm md:min-h-0">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Support" className="flex flex-col gap-2.5">
            <p className="site-footer-kicker">Support</p>
            <ul className="flex flex-col md:gap-2.5">
              {support.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="inline-flex min-h-11 items-center text-sm md:min-h-0">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-3">
            <p className="site-footer-kicker">Built by</p>
            <a href="https://www.russell-innovation-group.com" target="_blank" rel="noopener noreferrer" className="flex flex-col gap-2.5">
              <Image src="/assets/rig-logo-watermark.svg" alt="" width={120} height={86} unoptimized className="site-footer-rig" />
              <span className="text-sm font-semibold !text-white">Russell Innovation Group</span>
            </a>
            <p className="site-footer-body">{builtByLine()}</p>
          </div>
        </div>

        <div className="site-footer-bottom">
          <p>
            &copy; {year} Russell Innovation Group LLC. All rights reserved. MilVector AI is a product of Russell Innovation Group LLC.
          </p>
          <p className="site-footer-fine">
            MilVector AI is not affiliated with or endorsed by the Department of Defense, the Department of the Navy, the U.S. Marine Corps, or any other
            branch. AI-generated content can be wrong; check it before you rely on it.
          </p>
        </div>
      </div>
    </footer>
  );
}

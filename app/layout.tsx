import type { Metadata } from "next";
import { Barlow, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { DesktopNav } from "@/components/layout/desktop-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { MobileSiteHeader } from "@/components/layout/mobile-site-header";
import { HideOnCardPage, PublicSiteChrome, SiteFooterGate } from "@/components/layout/public-site-chrome";
import { TopBanner } from "@/components/layout/top-banner";
import { ScrollObserver } from "@/components/scroll-observer";
import { shareImage, siteName, siteUrl } from "@/lib/seo";
import { AnalyticsGuard } from "@/components/analytics-guard";
import { GA_MEASUREMENT_ID, gaInitScript } from "@/lib/analytics";

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteName,
    template: `%s | ${siteName}`,
  },
  description: "Connected transition planning, document workflows, and AI support for service members moving into civilian careers.",
  applicationName: siteName,
  openGraph: {
    siteName,
    type: "website",
    locale: "en_US",
    images: [shareImage],
  },
  twitter: {
    card: "summary",
  },
  icons: {
    icon: "/assets/milvector-ai-logo-transparent.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* Inline theme init: runs before first paint to prevent FOUC */}
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `!function(){var t=localStorage.getItem('mv-theme')||(window.matchMedia&&window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');document.documentElement.setAttribute('data-theme',t)}();`,
          }}
        />
        <script dangerouslySetInnerHTML={{ __html: gaInitScript }} />
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} />
      </head>
      <body className={`${barlow.variable} ${plexMono.variable} antialiased`}>
        <div className="site-watermark" aria-hidden="true" />
        <AnalyticsGuard />
        <ScrollObserver />
        <HideOnCardPage>
          <TopBanner />
        </HideOnCardPage>
        <PublicSiteChrome>
          <MobileSiteHeader />
          <DesktopNav />
        </PublicSiteChrome>
        <div className="relative z-10 pb-0 pt-4">{children}</div>

        <SiteFooterGate>
          <SiteFooter />
        </SiteFooterGate>
      </body>
    </html>
  );
}

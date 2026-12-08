import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FOOTER_EXPLORE, FOOTER_SUPPORT, PUBLIC_NAV, SIGN_IN_HREF, TERMS_LINK, builtByLine } from "@/lib/public-nav";

function routeExists(href: string) {
  const clean = href.split(/[?#]/)[0];
  return existsSync(path.join(process.cwd(), "app", ...clean.split("/").filter(Boolean), "page.tsx"));
}

describe("public nav", () => {
  it("points every link at a real page", () => {
    for (const link of [...PUBLIC_NAV, ...FOOTER_EXPLORE, ...FOOTER_SUPPORT, TERMS_LINK, { href: SIGN_IN_HREF, label: "Sign in" }]) {
      expect(routeExists(link.href), link.href).toBe(true);
    }
  });

  it("keeps every header link in the footer, so hiding one on a narrow screen loses nothing", () => {
    const footer = new Set(FOOTER_EXPLORE.map((link) => link.href));
    for (const link of PUBLIC_NAV) expect(footer.has(link.href), link.href).toBe(true);
  });

  it("keeps the header to five links", () => {
    expect(PUBLIC_NAV).toHaveLength(5);
  });
});

describe("Built by line", () => {
  it("claims veteran-owned only once terminal leave has ended", () => {
    expect(builtByLine(new Date("2027-01-31T23:00:00-05:00"))).not.toContain("veteran");
    expect(builtByLine(new Date("2027-02-01T00:00:00-05:00"))).toContain("veteran-owned");
  });
});

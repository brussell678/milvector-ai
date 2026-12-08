import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALL_TOOLS_HREF,
  FEATURED_TOOL_HREFS,
  MORE_SHEET_IDS,
  MORE_TOOL_SHORTCUTS,
  NAV_ITEMS,
  PHONE_TAB_IDS,
  aiToolsNav,
  allTools,
  navItem,
  visibleNavItems,
} from "@/lib/nav";

// A workspace href resolves when app/<href>/page.tsx exists.
function routeExists(href: string) {
  const clean = href.split(/[?#]/)[0];
  return existsSync(path.join(process.cwd(), "app", ...clean.split("/").filter(Boolean), "page.tsx"));
}

describe("workspace nav", () => {
  it("has no duplicate ids or hrefs", () => {
    const ids = NAV_ITEMS.map((item) => item.id);
    const hrefs = NAV_ITEMS.map((item) => item.href);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("points every nav link at a real route", () => {
    const hrefs = [
      ...NAV_ITEMS.map((item) => item.href),
      ...MORE_TOOL_SHORTCUTS.map((item) => item.href),
      ...FEATURED_TOOL_HREFS,
      ALL_TOOLS_HREF,
    ];
    for (const href of hrefs) expect(routeExists(href), href).toBe(true);
  });

  it("points every tool in the registry at a real route", () => {
    for (const tool of allTools()) expect(routeExists(tool.href), tool.title).toBe(true);
  });

  it("makes every visible tool reachable from the nav", () => {
    // Every tool is listed on the All tools page, which the AI Tools group and
    // the phone AI Tools tab both link to. The featured ones are also listed by name.
    const { featured, count } = aiToolsNav(() => true);
    expect(count).toBe(allTools().length);
    expect(featured.map((tool) => tool.href)).toEqual([...FEATURED_TOOL_HREFS]);
    expect(navItem("tools").href).toBe(ALL_TOOLS_HREF);
    for (const tool of allTools()) expect(navItem("tools").matches(tool.href), tool.title).toBe(true);
  });

  it("only features tools that are in the registry", () => {
    const hrefs = new Set(allTools().map((tool) => tool.href));
    for (const href of FEATURED_TOOL_HREFS) expect(hrefs.has(href), href).toBe(true);
    for (const item of MORE_TOOL_SHORTCUTS) expect(hrefs.has(item.href), item.href).toBe(true);
  });

  it("drops a tool the member cannot see from the list and the count", () => {
    const hidden = "/app/tools/resume-targeter";
    const { featured, count } = aiToolsNav((tool) => tool.href !== hidden);
    expect(featured.some((tool) => tool.href === hidden)).toBe(false);
    expect(count).toBe(allTools().length - 1);
  });

  it("lists every destination on the phone as well as the desktop", () => {
    // The desktop sidebar renders every NAV_ITEMS entry by group, so the phone
    // (tabs plus the More sheet) must cover the same set.
    const phone = new Set([...PHONE_TAB_IDS, ...MORE_SHEET_IDS]);
    for (const item of NAV_ITEMS) expect(phone.has(item.id), item.id).toBe(true);
    expect(phone.size).toBe(NAV_ITEMS.length);
  });

  it("keeps every destination within two taps on a phone", () => {
    // One tap for a tab; two (More, then the item) for the sheet.
    expect(PHONE_TAB_IDS.length).toBeLessThanOrEqual(4);
    for (const id of MORE_SHEET_IDS) expect(PHONE_TAB_IDS.includes(id)).toBe(false);
  });

  it("shows Admin to admins only", () => {
    expect(visibleNavItems(false).some((item) => item.id === "admin")).toBe(false);
    expect(visibleNavItems(true).some((item) => item.id === "admin")).toBe(true);
  });

  it("marks the right item active", () => {
    const active = (pathname: string) => NAV_ITEMS.filter((item) => item.matches(pathname)).map((item) => item.id);
    expect(active("/app")).toEqual(["home"]);
    expect(active("/app/tools")).toEqual(["tools"]);
    expect(active("/app/tools/resume-targeter")).toEqual(["tools"]);
    expect(active("/app/timeline")).toEqual(["plan"]);
    expect(active("/app/documents")).toEqual(["files"]);
    expect(active("/app/library")).toEqual(["files"]);
    expect(active("/app/message-board/123")).toEqual(["community"]);
    expect(active("/app/admin/updates")).toEqual(["admin"]);
    // A prefix that is not a path segment does not count.
    expect(active("/app/toolsx")).toEqual([]);
  });
});

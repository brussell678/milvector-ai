import { readdirSync, statSync } from "node:fs";
import { readText } from "@/lib/read-text";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The design rules from docs/SHELL_REDESIGN_PRD.md section 4, held across the
// whole codebase so a page added later follows them too.

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" || name.startsWith("zz-") ? [] : tsxFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

const files = [...tsxFiles("app"), ...tsxFiles("components")].map((path) => ({ path, text: readText(path) }));

function offenders(pattern: RegExp) {
  return files.flatMap(({ path, text }) => [...text.matchAll(pattern)].map((m) => `${path}: ${m[0].slice(0, 90)}`));
}

describe("site-wide UX rules", () => {
  it("every disclosure row is thumb-sized (.mv-summary)", () => {
    expect(offenders(/<summary(?![^>]*mv-summary)[^>]*>/g)).toEqual([]);
  });

  it("a view switch is never drawn as a solid green button", () => {
    // `chosen ? "btn btn-primary" : "btn btn-secondary"` is a switch; use .mv-segment.
    expect(offenders(/\?\s*"btn btn-primary[^"]*"\s*:\s*"btn btn-secondary/g)).toEqual([]);
    // A pressed toggle that turns solid green is the same switch, however the class is written.
    // (A button that turns green when it becomes the screen's action, such as Clear when a
    // member is ready, is not a toggle and is allowed.)
    const button = String.raw`<button(?:(?!</button>)[\s\S]){0,500}?`;
    expect(offenders(new RegExp(`${button}aria-pressed(?:(?!</button>)[\\s\\S]){0,500}?btn-primary`, "g"))).toEqual([]);
    expect(offenders(new RegExp(`${button}btn-primary(?:(?!</button>)[\\s\\S]){0,500}?aria-pressed`, "g"))).toEqual([]);
  });

  it("a back link inside the workspace is a quiet link, not a button", () => {
    // A dead-end page's one way home (account deleted) is that page's action, not navigation.
    expect(offenders(/<(?:Link|a)\b[^>]*href="\/app[^"]*"[^>]*className="[^"]*\bbtn\b[^"]*"[^>]*>\s*Back to/g)).toEqual([]);
  });

  it("no page promises a reply time", () => {
    expect(offenders(/within \d+ hours/g)).toEqual([]);
  });
});

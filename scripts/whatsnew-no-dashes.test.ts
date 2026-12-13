import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readText } from "@/lib/read-text";
import { parseEntries } from "./publish-whatsnew.mjs";

const DASH = /[\u2013\u2014]/;

// The project writes without em or en dashes. What's New is the member-facing
// changelog, so the file must stay clean, and any migration that rewrites a
// published body must carry the same text the file now has.
describe("WHATSNEW.md writing rule", () => {
  const markdown = readText("WHATSNEW.md");

  it("has no em or en dash anywhere in the file", () => {
    const lines = markdown.split("\n").filter((line) => DASH.test(line));
    expect(lines).toEqual([]);
  });

  it("matches every body a migration sets on a published entry", () => {
    const entries = new Map(parseEntries(markdown).map((e) => [e.title, e.body]));
    const migrations = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql"));
    const update = /update public\.product_updates set body = \$wn\$([\s\S]*?)\$wn\$\s*where title = \$wn\$([\s\S]*?)\$wn\$/g;
    let checked = 0;
    for (const file of migrations) {
      for (const [, body, title] of readText(`supabase/migrations/${file}`).matchAll(update)) {
        expect(DASH.test(body), `${file}: ${title}`).toBe(false);
        expect(entries.get(title), `${file}: ${title}`).toBe(body);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(3);
  });
});

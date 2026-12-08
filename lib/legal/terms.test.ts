import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CONTENT_VERSIONS } from "@/lib/content-signoff";
import { TERMS_SECTIONS, TERMS_VERSION, termsHavePlaceholders } from "@/lib/legal/terms";

const sheet = readFileSync(path.join(process.cwd(), "docs", "content-review", "terms-of-use.md"), "utf8");

describe("Terms of Use", () => {
  it("matches the review sheet word for word", () => {
    expect(sheet).toContain(`Version: \`${TERMS_VERSION}\``);
    for (const section of TERMS_SECTIONS) {
      expect(sheet, section.heading).toContain(`## ${section.heading}`);
      for (const paragraph of section.paragraphs) expect(sheet, section.heading).toContain(paragraph);
    }
  });

  it("signs off the version the page shows", () => {
    expect(CONTENT_VERSIONS.terms).toBe(TERMS_VERSION);
  });

  it("never leaves a fact to confirm in a version that is not a draft", () => {
    if (!TERMS_VERSION.startsWith("draft")) expect(termsHavePlaceholders()).toBe(false);
  });

  it("finds bracketed facts to confirm", () => {
    expect(termsHavePlaceholders([{ id: "x", heading: "x", paragraphs: ["laws of [STATE]"] }])).toBe(true);
    expect(termsHavePlaceholders([{ id: "x", heading: "x", paragraphs: ["no brackets here"] }])).toBe(false);
  });

  it("uses no em or en dashes", () => {
    const text = TERMS_SECTIONS.flatMap((section) => [section.heading, ...section.paragraphs]).join(" ");
    expect(text).not.toMatch(/[\u2013\u2014]/);
  });
});

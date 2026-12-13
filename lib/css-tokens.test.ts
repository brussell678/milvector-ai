import { readdirSync, statSync } from "node:fs";
import { readText } from "@/lib/read-text";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// A var() that names a token nobody defines renders as nothing: the TODAY line
// on My Plan was invisible for that reason. Every token the styles use must be
// defined in globals.css, set inline by a component, or come from next/font.
// A var() with a fallback, like var(--danger, #c2410c), is allowed.

const css = readText("app/globals.css");
const defined = new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx|ts)$/.test(name) ? [path] : [];
  });
}
const code = ["app", "components", "lib"].flatMap(sources).map((p) => readText(p));
// Tokens a component sets in a style prop, like ["--lane" as string]: lane.color.
const inline = new Set(code.flatMap((text) => [...text.matchAll(/["'](--[a-z0-9-]+)["']/g)].map((m) => m[1])));
// Tokens defined in a stylesheet a component writes itself (print cards).
const inCode = new Set(code.flatMap((text) => [...text.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1])));
// Set by Base UI on its drawer at runtime.
const library = new Set(["--drawer-swipe-progress", "--drawer-swipe-movement-y"]);
const fonts = new Set(code.flatMap((text) => [...text.matchAll(/variable:\s*["'](--[a-z0-9-]+)["']/g)].map((m) => m[1])));

describe("CSS tokens", () => {
  it("defines every token globals.css and the components use", () => {
    const used = new Set([css, ...code].flatMap((text) => [...text.matchAll(/var\((--[a-z0-9-]+)\s*\)/g)].map((m) => m[1])));
    const missing = [...used].filter((token) => !defined.has(token) && !inline.has(token) && !inCode.has(token) && !library.has(token) && !fonts.has(token));
    expect(missing).toEqual([]);
  });
});

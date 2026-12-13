import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readText } from "@/lib/read-text";

// Accessibility rules found in the Phase 6 sweep (axe on every page, light and
// dark, 390 and 1440), kept as tests so the same class of problem cannot come
// back on a page nobody sweeps.

const css = readText("app/globals.css");

function block(selector: string) {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  const body = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries([...body.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2].toLowerCase()]));
}

const light = block(":root");
const dark = { ...light, ...block(':root[data-theme="dark"]') };

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Text token on background token, each needing WCAG AA for body text (4.5:1).
const PAIRS: [string, string][] = [
  ["--btn-fg", "--btn-bg"],
  ["--btn-fg", "--btn-bg-hover"],
  ["--foreground", "--background"],
  ["--foreground", "--panel"],
  ["--muted", "--background"],
  ["--muted", "--panel"],
  ["--accent", "--background"],
  ["--accent", "--panel"],
  ["--text-2", "--panel"],
];

describe("theme contrast", () => {
  for (const [name, theme] of [["light", light], ["dark", dark]] as const) {
    it(`every text and background pair passes 4.5:1 in ${name} mode`, () => {
      const failing = PAIRS.map(([fg, bg]) => ({ pair: `${fg} on ${bg}`, ratio: Math.round(contrast(theme[fg], theme[bg]) * 100) / 100 })).filter((p) => !(p.ratio >= 4.5));
      expect(failing).toEqual([]);
    });
  }

  it("draws the green button from the button tokens, so dark mode gets dark text", () => {
    const rule = (selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf("}", css.indexOf(`${selector} {`)));
    expect(rule(".btn-primary")).toContain("var(--btn-bg)");
    expect(rule(".btn-primary")).toContain("var(--btn-fg)");
    expect(rule(".btn-primary:hover")).toContain("var(--btn-bg-hover)");
  });
});

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx$/.test(name) ? [path] : [];
  });
}
const files = ["app", "components"].flatMap(sources).map((path) => ({ path: path.replace(/\\/g, "/"), text: readText(path) }));

describe("green fills", () => {
  it("never puts white text on the accent green, which fails contrast in dark mode", () => {
    // Use the button tokens instead: --btn-bg with --btn-fg (and --btn-bg-hover).
    const inMarkup = files.filter((f) => /bg-\[var\(--accent\)\][^"`]*text-white|hover:bg-\[var\(--accent\)\][^"`]*hover:text-white/.test(f.text)).map((f) => f.path);
    expect(inMarkup).toEqual([]);
    const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, , body]) => /background(-color)?:\s*var\(--accent\)/.test(body) && /(^|[^-])color:\s*(#fff\b|#ffffff|white)/i.test(body))
      .map(([, selector]) => selector.trim());
    expect(rules).toEqual([]);
  });
});

describe("page structure", () => {
  it("uses <aside> only for the workspace sidebar, never inside a page's main", () => {
    const asides = files.filter((f) => /<aside\b/.test(f.text)).map((f) => f.path);
    expect(asides).toEqual(["components/layout/workspace-sidebar.tsx"]);
  });

  it("makes a container hidden with a dynamic aria-hidden inert too, so its links cannot take focus", () => {
    // A drawer or panel that toggles aria-hidden still lets Tab reach its links unless it is also inert.
    const containers = files.flatMap((f) =>
      [...f.text.matchAll(/<(nav|div|section|ul|dialog)\b[^>]*?aria-hidden=\{[^>]*?>/g)].map((m) => ({ path: f.path, tag: m[0] }))
    );
    expect(containers.length).toBeGreaterThan(0);
    expect(containers.filter((c) => !/\binert=\{/.test(c.tag)).map((c) => c.path)).toEqual([]);
  });

  it("gives the logo an empty alt wherever the brand name is written beside it", () => {
    const offenders = files.filter((f) => /alt="MilVector AI"/.test(f.text)).map((f) => f.path);
    expect(offenders).toEqual([]);
  });

  it("has its own page for an address that does not exist", () => {
    expect(existsSync("app/not-found.tsx")).toBe(true);
    expect(readText("app/not-found.tsx")).toMatch(/<h1/);
  });
});

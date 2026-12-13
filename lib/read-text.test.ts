import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readText } from "@/lib/read-text";

function testFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" || name === ".next" ? [] : testFiles(path);
    return /\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("reading text in tests", () => {
  it("every test reads text files through readText, so line endings never decide a result", () => {
    const raw = ["lib", "app", "components", "scripts"]
      .flatMap(testFiles)
      .filter((path) => /readFileSync\([^;]*["']utf-?8["']/.test(readText(path)));
    expect(raw).toEqual([]);
  });
});

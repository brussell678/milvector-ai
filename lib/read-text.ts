import { readFileSync } from "node:fs";

// Reads a text file the way the repo stores it, with \n line endings. Git
// checks files out with \r\n on Windows (core.autocrlf), while text built in
// code (a template literal) always has \n, so a test comparing the two must
// read through this.
export function readText(path: string): string {
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

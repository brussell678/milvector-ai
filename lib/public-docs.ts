import path from "node:path";
import { readdir, stat } from "node:fs/promises";

// The shared documents in docs/public (the MMSR forms and ceremony templates),
// served by /api/public-docs/<file>. My Files and the Knowledge Base list them.

export type PublicDoc = { name: string; size: number; updatedAt: string };

export async function getPublicDocs(): Promise<PublicDoc[]> {
  const dir = path.join(process.cwd(), "docs", "public");
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    const files = await Promise.all(
      entries
        .filter((entry) => entry.isFile())
        .map(async (entry) => {
          const info = await stat(path.join(dir, entry.name));
          return { name: entry.name, size: info.size, updatedAt: info.mtime.toISOString() };
        }),
    );
    return files.sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export function publicDocUrl(name: string): string {
  return `/api/public-docs/${encodeURIComponent(name)}`;
}

/** "Retirement Ceremony LOI", from "3a - Retirement Ceremony  LOI.docx". */
export function publicDocTitle(name: string): string {
  return name
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/^[0-9]+[a-z]?\s*-\s*/i, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

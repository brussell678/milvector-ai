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

export { publicDocTitle, publicDocUrl } from "@/lib/public-doc-names";

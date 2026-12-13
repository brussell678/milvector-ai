// Names and addresses for the shared documents in docs/public. Kept apart from
// lib/public-docs.ts, which reads the disk, so the browser can use them too.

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

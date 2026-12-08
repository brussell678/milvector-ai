// Content sign-off switches (docs/SHELL_REDESIGN_PRD.md, section 9). Content
// that makes a factual or legal claim under the RIG name (the Terms of Use,
// the "While you serve" plan items) ships hidden: only the admin sees it. It
// goes live when the admin turns its switch on at /app/admin, which records
// who and when (content_signoff, migration 0047).
//
// Reads use fetch with a cache tag, so the public footer can stay on static
// pages: flipping a switch revalidates the tag and the next visit sees it.
// Every read fails closed: if 0047 has not run or the database is down, the
// content stays hidden.

import { TERMS_VERSION } from "@/lib/legal/terms";
import whileYouServe from "@/data/while-you-serve-tasks.json";

export const CONTENT_KEYS = ["terms", "while_you_serve"] as const;
export type ContentKey = (typeof CONTENT_KEYS)[number];

export const CONTENT_LABELS: Record<ContentKey, { title: string; detail: string; reviewSheet: string; preview: string; needsCounsel: boolean }> = {
  terms: {
    needsCounsel: true,
    title: "Terms of Use",
    detail: "The /terms page and its footer link.",
    reviewSheet: "docs/content-review/terms-of-use.md",
    preview: "/terms",
  },
  while_you_serve: {
    needsCounsel: false,
    title: "While you serve plan items",
    detail: "The plan items for members more than 24 months out (Phase 4).",
    reviewSheet: "docs/content-review/while-you-serve.md",
    preview: "/app/admin/content/while-you-serve",
  },
};

/** The current version of each piece of content, recorded when it is signed off. */
export const CONTENT_VERSIONS: Record<ContentKey, string> = {
  terms: TERMS_VERSION,
  while_you_serve: whileYouServe.version,
};

export const CONTENT_SIGNOFF_TAG = "content-signoff";

export type SignoffRow = {
  content_key: ContentKey;
  live: boolean;
  version: string | null;
  signed_off_by: string | null;
  signed_off_at: string | null;
  counsel_reviewed: boolean;
};

/** Every switch, or null when they cannot be read (0047 not run, or no database). */
export async function readSignoffs(): Promise<SignoffRow[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/content_signoff?select=content_key,live,version,signed_off_by,signed_off_at,counsel_reviewed`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 300, tags: [CONTENT_SIGNOFF_TAG] },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as SignoffRow[];
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}

/** Whether this content is live for everyone. False whenever unsure. */
export async function contentLive(key: ContentKey): Promise<boolean> {
  const rows = await readSignoffs();
  return rows?.find((row) => row.content_key === key)?.live === true;
}

// A job posting read from screenshots (docs/AI_TOOLS_PRD.md, Phase 3a). On a
// phone, LinkedIn and some job boards give no link a tool may read and no easy
// way to copy a whole posting, but a screenshot is one button. The member's
// screenshots are read once into text; the pictures are not kept.

export const MAX_SHOTS = 4;
// A data URL's length, after the phone shrinks the picture (job-link-field.tsx).
export const MAX_SHOT_CHARS = 1_600_000;
export const MAX_SHOTS_TOTAL_CHARS = 4_000_000;

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i;

export type ShotsCheck = { ok: true; shots: string[] } | { ok: false; error: string };

/** The screenshots a request sent, checked: 1 to MAX_SHOTS pictures, each a small enough image. */
export function checkShots(value: unknown): ShotsCheck {
  if (!Array.isArray(value) || value.length === 0) return { ok: false, error: "Add a screenshot of the posting." };
  if (value.length > MAX_SHOTS) return { ok: false, error: `Add up to ${MAX_SHOTS} screenshots. Use the ones that show the duties and requirements.` };
  let total = 0;
  for (const shot of value) {
    if (typeof shot !== "string" || !DATA_URL.test(shot)) return { ok: false, error: "That is not a picture we can read. Use a screenshot (JPEG, PNG, or WebP)." };
    if (shot.length > MAX_SHOT_CHARS) return { ok: false, error: "One of those pictures is too large. Use a screenshot rather than a photo." };
    total += shot.length;
  }
  if (total > MAX_SHOTS_TOTAL_CHARS) return { ok: false, error: "Those pictures are too large together. Send fewer screenshots." };
  return { ok: true, shots: value as string[] };
}

export function promptPostingFromScreenshots(count: number): string {
  return `
These ${count === 1 ? "is a screenshot" : `are ${count} screenshots, in order,`} of one job posting, taken on a phone.

Rules:
- First decide whether they show a job posting: one job and at least some of its duties or qualifications. A list of jobs, a sign-in page, an application form, or a company page is not one. If they do not show a posting, set "is_job_posting" to false, say in one plain sentence what they show instead in "posting_problem", and leave the other fields empty.
- text: the posting's own words exactly as shown, in reading order across the screenshots. Where screenshots overlap, write the overlapping part once. Keep headings and each bullet on its own line.
- Leave out everything that is not the posting: the app's buttons and menus, the phone's status bar, ads, "people also viewed", and other jobs.
- Never add, summarize, reword, or fill in words that are cut off or not visible.
- title, company, location: as the posting shows them, or "" when it does not.

Return strict JSON:
{
  "is_job_posting": true,
  "posting_problem": "",
  "title": "",
  "company": "",
  "location": "",
  "text": ""
}
`.trim();
}

export type ShotsPosting = { title: string | null; company: string | null; location: string | null; text: string };

/** The model's reading, made safe to use. */
export function readShotsOutput(data: unknown): ShotsPosting {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  return { title: str(d.title), company: str(d.company), location: str(d.location), text: str(d.text) ?? "" };
}

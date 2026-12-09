// Is what we were given the job? (docs/AI_TOOLS_PRD.md, Phase 3a, job intake)
//
// Two checks, so no run is spent on text that is not a posting:
//   1. Before any AI: what a link gave us is looked over with plain rules. A
//      read that looks off is shown to the member to confirm; a clean one
//      goes straight on.
//   2. Inside the fit and the decode: the model says whether the text is a
//      job posting at all. When it is not, the run stops there, says what the
//      text is instead, and is given back (lib/usage-limit.ts).
// Pure: shared by the server and the chat.

export type PostingSignals = { looksOff: boolean; reasons: string[] };

// Wording a posting uses for what the job is and asks for.
const JOB_WORDING =
  /\b(requirements?|qualifications?|responsibilit(?:y|ies)|duties|experience|skills|you will|you'll|what you(?:'ll)? (?:do|bring)|must have|preferred|degree|years|role|team|manage|lead|support)\b/gi;
// Wording of a page that stands in front of a posting.
const GATE_WORDING = /\b(sign in|log in|create an account|accept (?:all )?cookies|cookie (?:policy|settings|preferences)|enable javascript|access denied|captcha|are you a robot)\b/i;

/** Fewer words than this and a read is shown to the member to confirm. */
export const FEW_WORDS = 250;

const words = (text: string) => text.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;

/**
 * Plain rules, no AI: whether a posting read from a link looks like the job.
 * Reasons are written for the member ("We could not find ...").
 */
export function postingSignals(posting: { title: string | null; text: string; fromPageText?: boolean }): PostingSignals {
  const reasons: string[] = [];
  const kinds = new Set((posting.text.match(JOB_WORDING) ?? []).map((w) => w.toLowerCase()));
  const count = words(posting.text);
  if (kinds.size < 3) reasons.push("It barely mentions duties or qualifications.");
  if (!posting.title) reasons.push("We could not find a job title.");
  if (posting.fromPageText && GATE_WORDING.test(posting.text)) reasons.push("It reads like a sign-in or cookie page.");
  if (count < FEW_WORDS) reasons.push(`It is short: ${count} words.`);
  if (posting.fromPageText && reasons.length === 0 && count < FEW_WORDS * 2) {
    // The site gave no posting data and the text is on the short side: worth a look.
    reasons.push("The site did not mark it as a job posting.");
  }
  return { looksOff: reasons.length > 0, reasons };
}

// ─── Inside the fit and the decode ───────────────────────────────────

/** The rule both prompts carry, before anything else is filled in. */
export const POSTING_CHECK_RULE = `- First decide whether the text is a job posting: it describes one job and at least some of its duties or qualifications. The page around a posting is not one: an application form, a sign-in or cookie page, a list of jobs, a company or benefits page, or a privacy or AI-use notice. If it is not a posting, set "is_job_posting" to false, say in one plain sentence what the text is instead in "posting_problem", and leave every other field empty. Otherwise set "is_job_posting" to true and "posting_problem" to "".`;

/** The fields that rule fills, for a prompt's JSON shape. */
export const POSTING_CHECK_FIELDS = `"is_job_posting": true,\n  "posting_problem": ""`;

/** What the model said is wrong with the text, or null when it is a posting (or did not say). */
export function postingProblem(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as { is_job_posting?: unknown; posting_problem?: unknown };
  if (d.is_job_posting !== false) return null;
  const said = typeof d.posting_problem === "string" ? d.posting_problem.trim() : "";
  return said || "It does not describe a job's duties or qualifications.";
}

export const NOT_A_POSTING = "not_a_posting";

/** What the member reads when a run stops on text that is not a posting. */
export function notPostingMessage(problem: string, refunded: boolean): string {
  const run = refunded ? " This one does not count toward today's runs." : "";
  return `That is not the job posting. ${problem.replace(/\.?$/, ".")} Paste the posting, or add screenshots of it.${run}`;
}

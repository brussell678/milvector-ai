// The workspace home's "Do this next". Time-critical retirement steps come
// first while they are open and not checked off on the Timeline; otherwise
// the member's place in the resume path (app/app/page.tsx).
//
// Sources (checked 2026-11-22):
// - VA Benefits Delivery at Discharge: file 180 to 90 days before separation;
//   with fewer than 90 days left a pre-discharge claim can still be filed, just
//   not through BDD (va.gov/disability/how-to-file-claim/when-to-file/pre-discharge-claim).
// - A claim filed within a year of separation can be effective from the day
//   after separation (va.gov/disability/effective-date).
// - SBP: the DD Form 2656 is signed before the retirement date; with no
//   election, full spouse coverage starts automatically; elections can't be
//   changed after retirement except for life events (dfas.mil, militarypay.defense.gov).

export type NextStep = { href: string; label: string; detail?: string; deadline?: boolean };

// Timeline tasks (data/milvector_transition_tasks.json) that mark these done.
export const VA_CLAIM_TASK = "mv-0014";
export const SBP_TASK = "mv-0084";

const VA_TOOL = "/app/tools/va-rating-navigator";
const SBP_TOOL = "/app/tools/sbp-advisor";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * A time-critical step, or null. `daysUntilEas` is signed: negative once the
 * date has passed. `done` holds the Timeline task ids the member checked off.
 */
export function deadlineStep(daysUntilEas: number | null, done: ReadonlySet<string>, separating = false): NextStep | null {
  if (daysUntilEas === null) return null;
  const d = daysUntilEas;
  const vaOpen = !done.has(VA_CLAIM_TASK);
  // SBP is for retirees only: a member who said they are separating never sees it.
  const sbpOpen = !separating && !done.has(SBP_TASK);

  // 1. The pre-discharge (BDD) window closes for good at 90 days.
  if (vaOpen && d >= 90 && d <= 180) {
    return {
      href: VA_TOOL,
      label: "File your VA claim",
      detail: `Your pre-discharge window (BDD) closes in ${plural(d - 90, "day")}. Filing inside it can get you a decision sooner after you separate.`,
      deadline: true,
    };
  }

  // 2. SBP is locked in at retirement.
  if (sbpOpen && d >= 0 && d <= 120) {
    return {
      href: SBP_TOOL,
      label: "Make your SBP decision",
      detail:
        "Retiring? Your SBP election (DD Form 2656) is signed before your retirement date and can't be changed after, except for life events. With no election, full spouse coverage starts automatically.",
      deadline: true,
    };
  }

  // 3. BDD has closed, but a claim can still be filed before separating.
  if (vaOpen && d >= 0 && d < 90) {
    return {
      href: VA_TOOL,
      label: "File your VA claim",
      detail: "The pre-discharge window (BDD) has closed, but you can still file your claim before you separate.",
      deadline: true,
    };
  }

  // 4. After separation: within a year, it can count from the day after.
  if (vaOpen && d < 0 && d > -365) {
    return {
      href: VA_TOOL,
      label: "File your VA claim",
      detail: `Filed within a year of separating (${plural(365 + d, "day")} left), your claim can be effective from the day after you separated.`,
      deadline: true,
    };
  }

  // 5. The window opens soon: get ready.
  if (vaOpen && d > 180 && d <= 210) {
    return {
      href: VA_TOOL,
      label: "Get ready for your VA claim",
      detail: `Your pre-discharge window (BDD) opens in ${plural(d - 180, "day")}, 180 days before your date. Use the time to gather records and know what you will claim.`,
      deadline: true,
    };
  }

  return null;
}

/** The next step on the resume path, for when nothing is time-critical. */
export function pipelineStep(profileExists: boolean, hasSourceDocuments: boolean, hasMasterResume: boolean, hasTargetedResume: boolean): NextStep {
  if (!profileExists) return { href: "/app/profile", label: "Complete your profile" };
  if (!hasSourceDocuments) return { href: "/app/documents", label: "Upload your military records" };
  if (!hasMasterResume) return { href: "/app/tools/fitrep-bullets", label: "Build your master resume" };
  if (!hasTargetedResume) return { href: "/app/tools/resume-targeter", label: "Build a resume for a real job" };
  return { href: "/app/library", label: "Review your saved work" };
}

/** How long a "Nothing new yet" keeps the FITREP prompt away. */
export const FITREP_SNOOZE_COOKIE = "mv-fitrep-snooze";
export const FITREP_SNOOZE_DAYS = 30;
/** The FITREP prompt shows once the newest report on file is this old. */
export const FITREP_STALE_DAYS = 90;

export type FitrepPrompt = NextStep & { kind: "fitrep"; snooze: true };

/**
 * "Add your latest FITREP." It never claims a new report exists: it says when
 * the last one was added and asks. Until reports carry their period end date
 * (Phase 4), the upload date is the only date we know.
 */
export function fitrepStep(input: {
  /** When the newest FITREP or EVAL was uploaded, or null with none on file. */
  lastUpload: Date | null;
  snoozed: boolean;
  /** Past EAS: no more reports are coming. */
  out: boolean;
  /** "FITREP" for Marines, "evaluation" otherwise. */
  evalWord: string;
  now?: Date;
}): FitrepPrompt | null {
  if (input.snoozed || input.out) return null;
  const now = input.now ?? new Date();
  if (input.lastUpload && now.getTime() - input.lastUpload.getTime() < FITREP_STALE_DAYS * 86_400_000) return null;
  const word = input.evalWord;
  const month = input.lastUpload
    ? new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(input.lastUpload)
    : null;
  return {
    kind: "fitrep",
    snooze: true,
    href: "/app/documents",
    label: `Add your latest ${word}`,
    detail: month
      ? `The last one you added was uploaded in ${month}. If another has closed since, for any reason, upload it so your next master resume includes it.`
      : `There's no ${word} on file yet. Add each one when it closes, for any reason, so your master resume is built from your whole record.`,
  };
}

export type HomeStepInput = {
  daysUntilEas: number | null;
  done: ReadonlySet<string>;
  separating: boolean;
  profileExists: boolean;
  hasSourceDocuments: boolean;
  hasMasterResume: boolean;
  hasTargetedResume: boolean;
  /** Career line stage (lib/career-line.ts), or null. 0 is "While you serve", 5 is EAS and after. */
  stageIndex: number | null;
  fitrep: Parameters<typeof fitrepStep>[0];
};

/**
 * Home's "Do this next": deadlines first, then the records a resume needs,
 * then the FITREP prompt, then the plan while serving, then the job hunt.
 */
export function homeStep(input: HomeStepInput): NextStep | FitrepPrompt {
  const deadline = deadlineStep(input.daysUntilEas, input.done, input.separating);
  if (deadline) return deadline;
  if (!input.profileExists || !input.hasSourceDocuments || !input.hasMasterResume) {
    return pipelineStep(input.profileExists, input.hasSourceDocuments, input.hasMasterResume, input.hasTargetedResume);
  }
  const fitrep = fitrepStep({ ...input.fitrep, out: input.fitrep.out || input.stageIndex === 5 });
  if (fitrep) return fitrep;
  if (input.stageIndex === 0) {
    return {
      href: "/app/timeline",
      label: "Look ahead on your plan",
      detail: "Your plan shows what to do while you serve, with real dates. A little now saves a scramble later.",
    };
  }
  return pipelineStep(true, true, true, input.hasTargetedResume);
}

// "AI tools for where you are" on Home (docs/SHELL_REDESIGN_PRD.md, 3.3).
// Deterministic: no AI picks these. Upcoming plan items that a tool does come
// first, each with the item as its reason; the stage's default tools fill the
// rest. Retirement-only tools show only to members retiring, and a tool the
// member cannot open (lib/tools/preview.ts) never shows.

import { monthYear } from "@/lib/career-line";
import type { DatedTask, PlanTaskLike } from "@/lib/plan-upcoming";
import { toolTitleFor } from "@/lib/tools/registry";
import type { SeparationType } from "@/lib/career-stage";

export const PICK_COUNT = 3;

const T = {
  mos: "/app/tools/mos-translator",
  master: "/app/tools/fitrep-bullets",
  targeted: "/app/tools/resume-targeter",
  jd: "/app/tools/jd-decoder",
  linkedin: "/app/tools/linkedin-builder",
  interview: "/app/tools/interview-strategist",
  va: "/app/tools/va-rating-navigator",
  calculator: "/app/tools/retirement-calculator",
  sbp: "/app/tools/sbp-advisor",
  invite: "/app/tools/retirement-invitation",
  appendixJ: "/app/tools/appendix-j",
  card: "/app/tools/business-card",
} as const;

/** Tools that only make sense for a member who is retiring. */
export const RETIREMENT_ONLY = new Set<string>([T.calculator, T.sbp, T.invite, T.appendixJ]);

/** Default picks by career line stage (lib/career-line.ts), best first. */
export const STAGE_DEFAULTS: string[][] = [
  /* While you serve */ [T.mos, T.master, T.linkedin, T.card],
  /* 24 months out   */ [T.mos, T.jd, T.linkedin, T.targeted, T.calculator],
  /* 12 months out   */ [T.targeted, T.jd, T.va, T.calculator, T.linkedin],
  /* 6 months out    */ [T.interview, T.targeted, T.va, T.sbp, T.calculator],
  /* Final approach  */ [T.sbp, T.va, T.interview, T.targeted, T.invite],
  /* EAS and after   */ [T.targeted, T.interview, T.va, T.jd],
];
/** No stage known: start at the beginning. */
export const NO_STAGE_DEFAULTS = [T.mos, T.master, T.targeted, T.jd];

export type PickContext = {
  /** FITREPs and EVALs on file. */
  evalCount: number;
  /** "FITREP" for Marines, "evaluation" otherwise. */
  evalWord: string;
};

function defaultReason(href: string, ctx: PickContext): string {
  switch (href) {
    case T.mos:
      return "See where your experience already fits";
    case T.master:
      return ctx.evalCount > 0
        ? `Turn your ${ctx.evalCount} ${ctx.evalWord}${ctx.evalCount === 1 ? "" : "s"} into one civilian resume`
        : "Turn your records into one civilian resume";
    case T.linkedin:
      return "A full LinkedIn profile from your master resume";
    case T.targeted:
      return "Aim your resume at one real job posting";
    case T.jd:
      return "See what a job posting really wants";
    case T.interview:
      return "Rehearse for a real interview";
    case T.va:
      return "See how VA rates each condition you claim";
    case T.calculator:
      return "Your real monthly income after you retire";
    case T.sbp:
      return "Weigh the Survivor Benefit Plan with your numbers";
    case T.invite:
      return "One page for your ceremony and celebration";
    case T.appendixJ:
      return "Your retirement request, filled in and ready to sign";
    case T.card:
      return "A card to share at job fairs and events";
    default:
      return "Open the tool";
  }
}

export type ToolPick = { href: string; title: string; reason: string };

export function pickTools(input: {
  stageIndex: number | null;
  separationType: SeparationType | null | undefined;
  upcoming: DatedTask<PlanTaskLike>[];
  canOpen: (href: string) => boolean;
  context: PickContext;
}): ToolPick[] {
  const retiring = input.separationType === "retire";
  const allowed = (href: string) => toolTitleFor(href) !== null && input.canOpen(href) && (retiring || !RETIREMENT_ONLY.has(href));

  const picks: ToolPick[] = [];
  const taken = new Set<string>();
  const add = (href: string, reason: string) => {
    if (picks.length >= PICK_COUNT || taken.has(href) || !allowed(href)) return;
    taken.add(href);
    picks.push({ href, title: toolTitleFor(href) as string, reason });
  };

  // 1. Plan items a tool does, soonest first.
  for (const task of input.upcoming) {
    if (!task.tool_link) continue;
    const href = task.tool_link.split(/[?#]/)[0];
    add(href, `For “${task.title},” due ${monthYear(task.date)}`);
  }

  // 2. The stage's defaults.
  const defaults = input.stageIndex === null ? NO_STAGE_DEFAULTS : STAGE_DEFAULTS[input.stageIndex] ?? NO_STAGE_DEFAULTS;
  for (const href of defaults) add(href, defaultReason(href, input.context));

  return picks;
}

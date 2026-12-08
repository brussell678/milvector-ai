import type { CareerStage, SeparationType } from "@/lib/career-stage";

// "What have you already done?" (docs/SHELL_REDESIGN_PRD.md 5.1). Optional:
// shown at the end of sign-up with a Skip, and any time from My Plan. Each
// answer checks off fixed plan items (by external_id), nothing else, and the
// member can undo any of it.

export type AlreadyDoneQuestion = {
  id: string;
  label: string;
  /** Plan items this answer checks off. */
  tasks: string[];
  /** Only for members retiring (or not sure yet). */
  retireOnly?: boolean;
};

export const ALREADY_DONE: AlreadyDoneQuestion[] = [
  { id: "trs", label: "I've finished TRS, the Transition Readiness Seminar", tasks: ["mv-0001"] },
  { id: "appendix_j", label: "My retirement request (Appendix J) is in", tasks: ["mv-0009"], retireOnly: true },
  { id: "capstone", label: "Capstone and CO verification are done", tasks: ["mv-0034", "mv-0035"] },
  { id: "outbound", label: "I've done my outbound interview", tasks: ["mv-0036"] },
  { id: "va_claim", label: "I've filed my VA disability claim", tasks: ["mv-0014"] },
  { id: "va_health", label: "I've applied for VA health care", tasks: ["mv-0033"] },
  // Applying means the earlier SkillBridge steps (decide, reach out, endorsement) are done too.
  { id: "skillbridge", label: "I've applied for SkillBridge", tasks: ["mv-0057", "mv-0058", "mv-0059", "mv-0060"] },
  { id: "resume", label: "My civilian resume is done", tasks: ["mv-0062"] },
  { id: "linkedin", label: "My LinkedIn profile is up to date", tasks: ["mv-0067"] },
  { id: "job", label: "I have a civilian job lined up", tasks: ["mv-0076"] },
  { id: "sbp", label: "I've made my Survivor Benefit Plan decision", tasks: ["mv-0084"], retireOnly: true },
];

/** No checklist for members 3 or more years out: none of these items has started. */
export function offersAlreadyDone(stage: CareerStage | null | undefined): boolean {
  return stage !== "serving";
}

/** The questions that fit the member: retirement-only ones are hidden from members separating. */
export function questionsFor(separationType: SeparationType | null | undefined): AlreadyDoneQuestion[] {
  return ALREADY_DONE.filter((q) => !q.retireOnly || separationType !== "separate");
}

/** The plan items checked off by these answers, and the ones a "no" leaves to undo. */
export function tasksForAnswers(yes: readonly string[], asked: readonly AlreadyDoneQuestion[] = ALREADY_DONE): { check: string[]; uncheck: string[] } {
  const chosen = new Set(yes);
  const check = new Set<string>();
  const uncheck = new Set<string>();
  for (const q of asked) for (const task of q.tasks) (chosen.has(q.id) ? check : uncheck).add(task);
  // A task under two questions stays checked if either says yes.
  for (const task of check) uncheck.delete(task);
  return { check: [...check], uncheck: [...uncheck] };
}

/** Which answers are "yes" today: every task of the question was checked off by the checklist. */
export function answersFromCompletions(signupTasks: ReadonlySet<string>, asked: readonly AlreadyDoneQuestion[] = ALREADY_DONE): string[] {
  return asked.filter((q) => q.tasks.every((task) => signupTasks.has(task))).map((q) => q.id);
}

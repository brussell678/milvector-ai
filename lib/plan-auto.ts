// Plan items a MilVector tool checks off by itself (docs/SHELL_REDESIGN_PRD.md,
// plan project, decision 3). When the member has already done an item's work
// in a tool, the item counts as done, with a line that says why. Unchecking
// it records that it is not done, so it stays unchecked (migration 0052).
// Only tools whose result IS the task: the VA Navigator is not filing the
// claim, the SBP Advisor is not the DD 2656 election, practice is not an
// interview, and an estimate is not a financial assessment.

export type ToolSignals = {
  masterResume: boolean;
  linkedinProfile: boolean;
  mosRun: boolean;
  businessCard: boolean;
  invitation: boolean;
};

export const NO_SIGNALS: ToolSignals = { masterResume: false, linkedinProfile: false, mosRun: false, businessCard: false, invitation: false };

export const AUTO_CHECKS: { signal: keyof ToolSignals; tasks: string[]; because: string }[] = [
  { signal: "masterResume", tasks: ["mv-0062", "mv-wys-03"], because: "You have a master resume on file." },
  { signal: "linkedinProfile", tasks: ["mv-0067", "mv-wys-06"], because: "You built your LinkedIn profile in MilVector." },
  { signal: "mosRun", tasks: ["mv-0069", "mv-wys-02"], because: "You looked at where your experience fits with the MOS Translator." },
  { signal: "businessCard", tasks: ["mv-0070"], because: "Your Digital Business Card is published." },
  { signal: "invitation", tasks: ["mv-0089", "mv-0092"], because: "Your retirement invitation page is published." },
];

/**
 * Task id to the reason it is checked off, for every task a tool has done
 * that the member has not marked not done. `dismissed` is null when migration
 * 0052 has not run: then nothing is checked off, since it could not be undone.
 */
export function autoChecked(
  tasks: { id: string; external_id?: string | null }[],
  signals: ToolSignals,
  dismissed: ReadonlySet<string> | null
): Map<string, string> {
  const out = new Map<string, string>();
  if (!dismissed) return out;
  const idByExternal = new Map(tasks.filter((t) => t.external_id).map((t) => [t.external_id as string, t.id]));
  for (const rule of AUTO_CHECKS) {
    if (!signals[rule.signal]) continue;
    for (const external of rule.tasks) {
      const id = idByExternal.get(external);
      // Only real task rows can be checked or unchecked.
      if (!id || id.startsWith("fallback:") || dismissed.has(id)) continue;
      out.set(id, rule.because);
    }
  }
  return out;
}

/** Checked by hand or at sign-up, plus what the tools did. */
export function effectiveCompleted(handChecked: Iterable<string>, auto: Map<string, string>): Set<string> {
  return new Set([...handChecked, ...auto.keys()]);
}

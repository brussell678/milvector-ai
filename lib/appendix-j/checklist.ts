// What the member signs on Appendix J, in plain words, and which of their
// answers flags each part. The wording is reviewed in
// docs/content-review/appendix-j.md; lib/appendix-j/appendix-j.test.ts keeps
// the sheet and this file the same.

import type { Corps } from "@/lib/appendix-j/rules";

export type FlagId = "education" | "promotion" | "terminal" | "ptadJob" | "priorPay";

export type ChecklistItem = {
  ref: string;
  heading: string;
  plain: string;
  /** Shown flagged when the member's answer says it applies. */
  flag?: FlagId;
  /** Only for one corps (2a enlisted, 2b officers). */
  corps?: Corps;
};

export const CHECKLIST: ChecklistItem[] = [
  { ref: "1a", heading: "General", plain: "You still go where you are sent and train until the day you leave active duty." },
  { ref: "1b", heading: "General", plain: "HQMC can approve a different date than the one you ask for, because of the needs of the service, service limits, or the law." },
  { ref: "1c", heading: "General", plain: "You cannot take on a new voluntary obligation, such as orders, a school or a bonus, that runs past your date." },
  { ref: "1d", heading: "General", plain: "If the Marine Corps paid for advanced education that came with a service obligation, you may have to pay back the part you will not serve.", flag: "education" },
  {
    ref: "2a",
    heading: "Promotion",
    corps: "enlisted",
    flag: "promotion",
    plain: "Asking to retire takes you off promotion eligibility, and takes your name off a selection list if it is on one. One exception: if you have twice failed selection and your EAS is after the board adjourns, you can ask to be considered anyway, by message to MMSR-2 and MMPR-2 when you submit.",
  },
  {
    ref: "2b",
    heading: "Promotion",
    corps: "officer",
    flag: "promotion",
    plain: "If you are selected after you submit, you must withdraw the request or decline the promotion in writing to MMPR. An approved date within 90 days of a board you are in zone for removes you from the zone, and counts as a failure of selection if you later withdraw.",
  },
  { ref: "3a", heading: "Changing your mind", plain: "Once it reaches HQMC, you can cancel or change the date only for a documented hardship that came up after you applied, or when HQMC decides it is in the Marine Corps' interest. Your command cannot decide that." },
  { ref: "3b", heading: "Changing your mind", plain: "Canceled PCS orders are not a reason to cancel or change it." },
  { ref: "3c", heading: "Changing your mind", plain: "You retire on the approved date unless HQMC puts you on legal or medical hold first. At service limits, a medical delay needs a complete medical board accepted by the PEB, or CMC (MMSR) approval." },
  { ref: "3d", heading: "Changing your mind", plain: "A request to change the date needs a justification and command endorsements at least 45 days before the approved date." },
  { ref: "4a", heading: "Terminal leave", flag: "terminal", plain: "Terminal leave needs at least 4 months between your request and your date, so HQMC can slate your replacement. Today's rule (MARADMIN 175/24) already asks for 6." },
  { ref: "4b", heading: "Terminal leave", flag: "terminal", plain: "Terminal leave and PTAD are not guaranteed. Your commander decides." },
  { ref: "4c", heading: "Terminal leave", flag: "terminal", plain: "Neither you nor your command can push your date back just to fit terminal leave." },
  { ref: "4d", heading: "Terminal leave", flag: "terminal", plain: "Terminal leave starts only after your date is approved and all your retirement processing is done." },
  { ref: "4e", heading: "Terminal leave", flag: "terminal", plain: "Leaving on terminal leave confirms your medical and administrative requirements are complete." },
  { ref: "4f", heading: "Terminal leave", flag: "ptadJob", plain: "No civilian job while you are on PTAD. You may work a civilian job on terminal leave." },
  { ref: "5a", heading: "Retired pay", plain: "DFAS Cleveland computes your retired pay by law, from your grade, years of service and retirement plan." },
  { ref: "5b", heading: "Retired pay", plain: "A longevity pay step needs the full years of service plus one day. MilVector checks this for each date it shows you." },
  { ref: "5c", heading: "Retired pay", plain: "What counts as service for retirement is in the Separation and Retirement Manual, chapter 1, section 4." },
  { ref: "5d", heading: "Retired pay", plain: "Once you request a date, you cannot move it later just to raise your retired pay. Pick the date now." },
  { ref: "5e", heading: "Retired pay", flag: "priorPay", plain: "If you were ever paid separation, severance or readjustment pay, DFAS takes it back from your retired pay until it is repaid." },
  { ref: "6", heading: "More information", plain: "Your retirement is a milestone. The Separation and Retirement Branch web page has more." },
  { ref: "Signatures", heading: "Signatures", plain: "You sign that all of this was covered with you, and you write your date and reason. Your commanding officer signs that they know you are asking and have talked with you about a ceremony." },
];

export type Answer = "yes" | "no" | "unsure";
export type Answers = Partial<Record<FlagId, Answer>>;

export type Question = { flag: FlagId; ask: string; corps?: Corps; after?: FlagId };

export const QUESTIONS: Question[] = [
  { flag: "terminal", ask: "Do you plan to take terminal leave or PTAD?" },
  { flag: "ptadJob", ask: "Do you plan to start a civilian job while you are on PTAD?", after: "terminal" },
  { flag: "promotion", ask: "Are you on a promotion selection list, or in zone for a board before your date?" },
  { flag: "education", ask: "Did the Marine Corps pay for a degree or advanced school that came with a service obligation you have not finished?" },
  { flag: "priorPay", ask: "Were you ever paid separation, severance or readjustment pay?" },
];

/** The questions to ask this member, in order. */
export function questionsFor(corps: Corps, answers: Answers): Question[] {
  return QUESTIONS.filter((q) => (!q.corps || q.corps === corps) && (!q.after || answers[q.after] === "yes"));
}

/** The parts of the form for this member, with the ones their answers flag. */
export function checklistFor(corps: Corps, answers: Answers): (ChecklistItem & { flagged: boolean })[] {
  return CHECKLIST.filter((item) => !item.corps || item.corps === corps).map((item) => ({
    ...item,
    flagged: !!item.flag && (answers[item.flag] === "yes" || answers[item.flag] === "unsure"),
  }));
}

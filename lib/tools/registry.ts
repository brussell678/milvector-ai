// Single source of truth for the Tools hub. The page renders from this, so
// adding, retiring, or moving a tool is a data change here, not a page edit.

export type Requirement = {
  text: string;
  // When set, the bullet becomes a live check against workspace state
  check?: "sources" | "master" | "profile";
};

export type ChecksState = {
  sources: boolean;
  master: boolean;
  profile: boolean;
};

export type ToolCard = {
  href: string;
  title: string;
  desc: string;
  /** One line for the compact list on the AI Tools page. */
  blurb: string;
  requirements?: Requirement[];
  // Also open to visitors with no account, at this public page. Members use href.
  publicHref?: string;
  // A calculator that runs in the browser: no AI run, nothing logged
  isCalculator?: boolean;
  // Builds a page the member publishes (a card, an invitation): no AI run,
  // nothing logged
  isBuilder?: boolean;
  // Shown only to members with preview access (see lib/tools/preview.ts)
  isPreview?: boolean;
};

export type ToolGroupDef = {
  kicker: string;
  title: string;
  description: string;
  tools: ToolCard[];
};

export const toolGroups: ToolGroupDef[] = [
  {
    kicker: "FIRST",
    title: "Figure out where you fit",
    description:
      "See which civilian jobs your experience fits, then build the master resume and LinkedIn profile that everything else uses.",
    tools: [
      {
        href: "/app/tools/mos-translator",
        title: "MOS Translator",
        blurb: "Civilian jobs your experience already fits",
        desc: "Enter your MOS and see which civilian jobs match your experience, in the words hiring managers use. Pick one as your target role and the resume builders aim at it.",
      },
      {
        href: "/app/tools/fitrep-bullets",
        title: "Master Resume Builder",
        blurb: "Your records, turned into one civilian resume",
        desc: "Turn your uploaded military records into one master resume, the base every other tool builds on. Already have a master resume? Skip this and upload yours in My Files instead.",
        requirements: [
          { text: "Records uploaded (FITREPs, EVALs, JST, or VMET)", check: "sources" },
          { text: "Awards, if you have them: upload the Summary of Action to add depth to the billet you held (optional)." },
          { text: "Review the result, polish it, and upload your final version as a Master Resume." },
        ],
      },
      {
        href: "/app/tools/linkedin-builder",
        title: "LinkedIn Profile Builder",
        blurb: "A full LinkedIn profile from your resume",
        desc: "Turn your master resume into a complete LinkedIn profile: headline, sections, career suggestions, and a banner.",
        requirements: [
          { text: "Master resume saved (or be ready to paste one)", check: "master" },
          { text: "Know roughly what role and industry you want." },
        ],
      },
      {
        href: "/app/tools/business-card",
        title: "Digital Business Card",
        blurb: "Share your contact info with a tap or QR",
        desc: "A card you share with a tap, a link, or a QR code. Add it to Apple or Google Wallet, let people send their details back, and see how often it is viewed.",
        requirements: [{ text: "The contact details you want a recruiter or new connection to have." }],
        isBuilder: true,
      },
    ],
  },
  {
    kicker: "THEN",
    title: "Go after a job",
    description: "When you find a job you want: see what the posting wants, build a resume for it, and get ready for the interview. The job carries from one tool to the next. Retiring? Know your retired pay first, so you know what an offer has to cover.",
    tools: [
      {
        href: "/app/tools/resume-targeter",
        title: "Targeted Resume Builder",
        blurb: "A resume for one job, every line checked",
        desc: "Build a resume aimed at one specific job, written only from your master resume. See how you fit first, then check every figure and new phrase before it downloads.",
        requirements: [
          { text: "Master resume saved", check: "master" },
          { text: "Profile saved, because your contact info goes on the resume", check: "profile" },
          { text: "Copy the full job posting so you can paste it in." },
        ],
      },
      {
        href: "/app/tools/jd-decoder",
        title: "Job Description Decoder",
        blurb: "What a posting really wants, and how you fit",
        desc: "Paste a job posting and see what they really want, what to watch out for, and how well you fit, all before you apply.",
      },
      {
        href: "/app/tools/interview-strategist",
        title: "Interview Strategist",
        blurb: "Practice questions and a mock interview",
        desc: "Prepare for one real interview: what the hiring manager cares about, likely questions with answers from your record, then a spoken mock interview with feedback.",
        requirements: [
          { text: "A resume saved (or be ready to paste the one you applied with)", check: "master" },
          { text: "Copy the full job posting so you can paste it in." },
          { text: "Know the company name." },
        ],
      },
      {
        href: "/app/tools/retirement-calculator",
        publicHref: "/retirement-calculator",
        title: "Retirement Pay Calculator",
        blurb: "Your monthly income after retirement, before you negotiate",
        desc: "See your full monthly income after retirement: retired pay, VA disability, CRDP or CRSC, SBP, and taxes together. Know it before you talk salary, so you know what an offer has to cover. Runs in your browser and saves nothing.",
        requirements: [{ text: "Your pay grade and years of service at retirement, or your High-3 if you know it." }],
        isCalculator: true,
      },
    ],
  },
  {
    kicker: "ALONG THE WAY",
    title: "Make the big decisions",
    description: "Decisions with long-term consequences: your retirement request, your VA rating, and the Survivor Benefit Plan.",
    tools: [
      {
        href: "/app/tools/appendix-j",
        title: "Appendix J Request",
        blurb: "Your retirement request, filled in and ready to sign",
        desc: "Pick your retirement or FMCR date and see when you can submit it, and any later date where your pay steps up. Then read what you sign in plain words, write your reason, and download the official form. You add your EDIPI and sign it yourself.",
        requirements: [
          { text: "The month you want to retire or transfer to the FMCR." },
          { text: "Your Pay Entry Base Date from your LES, to see pay step dates (optional, never saved)." },
        ],
      },
      {
        href: "/app/tools/va-rating-navigator",
        title: "VA Rating Navigator",
        blurb: "How VA would rate each condition you claim",
        desc: "See how VA would rate each condition you plan to claim: the criteria from the regulation, an exam checklist, your evidence gaps, and an estimated combined rating.",
        requirements: [{ text: "Know the conditions you plan to claim, and how each one affects you day to day." }],
      },
      {
        href: "/app/tools/sbp-advisor",
        title: "SBP Decision Advisor",
        blurb: "SBP or life insurance, with your numbers",
        desc: "Compare the Survivor Benefit Plan with life insurance using your real numbers, and see which approach fits your family before you sign.",
        requirements: [{ text: "Your estimated monthly retired pay, your age, and your spouse's age." }, { text: "A term life quote, if you have one (optional)." }],
      },
      {
        href: "/app/tools/retirement-invitation",
        title: "Retirement Invitation Builder",
        blurb: "Your ceremony page, shared by link or QR",
        desc: "One page for your retirement ceremony and the celebration after it. Share it with a link or one QR code, and guests get the times, places, dress, and directions on their phone.",
        requirements: [{ text: "Your ceremony date, time, and place, plus any reception or party details." }],
        isBuilder: true,
      },
    ],
  },
];

// Display names for tool_runs.tool_name values.
export const toolLabels: Record<string, string> = {
  fitrep_bullets: "Master Resume Builder",
  mos_translator: "MOS Translator",
  jd_decoder: "Job Description Decoder",
  resume_targeter: "Targeted Resume Builder",
  linkedin_builder: "LinkedIn Profile Builder",
  interview_strategist: "Interview Strategist",
  va_rating_navigator: "VA Rating Navigator",
  sbp_advisor: "SBP Decision Advisor",
  appendix_j: "Appendix J Request",
};

/** A tool's name for a link to it, such as a Timeline task's button. */
export function toolTitleFor(href: string): string | null {
  const path = href.split(/[?#]/)[0];
  const card = toolGroups.flatMap((group) => group.tools).find((tool) => tool.href === path);
  return card ? card.title.replace(/\s*\(Preview\)$/, "") : null;
}

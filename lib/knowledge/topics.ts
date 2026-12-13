// The Knowledge Base by topic (docs/content-review/knowledge-base.md). Each
// topic gathers what MilVector already has on it: its articles, the vetted
// links and the documents in My Files, the MilVector tools, and the plan items.
// The links and documents stay in My Files too; the topics point at them.
// lib/knowledge/topics.test.ts checks that every plan item, link and document
// sits in one topic, and that the intros match the review sheet.

export type TopicId =
  | "request"
  | "transition"
  | "ceremony"
  | "pay"
  | "va"
  | "medical"
  | "translation"
  | "jobs"
  | "skillbridge"
  | "education"
  | "entrepreneurship";

export type Topic = {
  id: TopicId;
  title: string;
  intro: string;
  /** Only for Marines retiring: said on the topic, never hidden. */
  retireOnly?: boolean;
  /** Knowledge Base articles in these categories. */
  articleCategories: string[];
  /** Library links: whole categories, plus single links by external id. */
  linkCategories: string[];
  linkIds?: string[];
  /** Documents in docs/public, by the start of the file name. */
  docPrefixes: string[];
  tools: string[];
  /** Plan items, by external id. */
  plan: string[];
};

export const TOPICS: Topic[] = [
  {
    id: "request",
    title: "Your retirement request",
    retireOnly: true,
    intro:
      "Your request goes in no more than 18 and no less than 6 months before your date, and most Marines submit close to 18. Pick the date first: once it is in, you cannot move it just to raise your pay.",
    articleCategories: [],
    linkCategories: ["Appendix J Submission"],
    docPrefixes: ["0 - "],
    tools: ["/app/tools/appendix-j"],
    plan: ["mv-0009", "mv-0046", "mv-0047"],
  },
  {
    id: "transition",
    title: "Transition planning and TRS",
    intro:
      "Your plan counts back from your EAS, and from the day your terminal leave or PTAD starts. TRS comes first: SkillBridge needs it done, and it is a good idea before you submit your retirement request.",
    articleCategories: ["Transition Planning"],
    linkCategories: ["TRS", "Registration", "Transition Planning"],
    linkIds: [],
    docPrefixes: ["1a ", "1b ", "1c ", "1d "],
    tools: [],
    plan: ["mv-wys-01", "mv-0001", "mv-0031", "mv-0032", "mv-0034", "mv-0035", "mv-0036", "mv-0037", "mv-0041", "mv-0045", "mv-0050", "mv-0051", "mv-0052", "mv-0053", "mv-0054", "mv-0055", "mv-0056", "mv-0109", "mv-0110", "mv-0113"],
  },
  {
    id: "ceremony",
    title: "Your retirement ceremony",
    retireOnly: true,
    intro:
      "Pick the date, ask your retiring officer, and book the venue early. The templates here cover the letter of instruction, the program, certificates and invitations, and the Invitation Builder puts it all on one page your guests open on their phones.",
    articleCategories: [],
    linkCategories: [],
    docPrefixes: ["2a ", "2b ", "2c ", "3a ", "3b ", "3c ", "3d ", "3e ", "3f ", "3g ", "4 ", "5 ", "6 ", "7 ", "8a ", "8b "],
    tools: ["/app/tools/retirement-invitation"],
    plan: ["mv-0085", "mv-0087", "mv-0088", "mv-0089", "mv-0090", "mv-0091", "mv-0092", "mv-0093", "mv-0094", "mv-0095", "mv-0096", "mv-0097", "mv-0098", "mv-0099"],
  },
  {
    id: "pay",
    title: "Retired pay, SBP and money",
    intro:
      "Know your monthly income after retirement before you choose a date, weigh SBP, or talk salary. Then get the paperwork in order: allotments, insurance, wills and powers of attorney.",
    articleCategories: [],
    linkCategories: ["Retiree Pay", "Estate Planning"],
    linkIds: ["link-0022", "link-0024"],
    docPrefixes: [],
    tools: ["/app/tools/retirement-calculator", "/app/tools/sbp-advisor"],
    plan: ["mv-0049", "mv-0064", "mv-0078", "mv-0079", "mv-0080", "mv-0081", "mv-0082", "mv-0083", "mv-0084", "mv-0104", "mv-0105", "mv-0112"],
  },
  {
    id: "va",
    title: "VA benefits",
    intro:
      "File your disability claim 180 to 90 days before your EAS (Benefits Delivery at Discharge), with your retirement physical done. An accredited VSO can help you file for free.",
    articleCategories: ["VA Benefits"],
    linkCategories: ["VA Benefits", "VA Reference"],
    docPrefixes: [],
    tools: ["/app/tools/va-rating-navigator"],
    plan: ["mv-0014", "mv-0033", "mv-0102", "mv-0103", "mv-0111", "mv-0114"],
  },
  {
    id: "medical",
    title: "TRICARE and medical records",
    intro:
      "Retiree TRICARE and FEDVIP dental and vision are separate enrollments with their own deadlines. Get copies of your medical and dental records before you turn them in.",
    articleCategories: [],
    linkCategories: ["Medical"],
    docPrefixes: [],
    tools: [],
    plan: ["mv-0038", "mv-0039", "mv-0040", "mv-0042", "mv-0043", "mv-0044", "mv-0048", "mv-0100", "mv-0101", "mv-0106"],
  },
  {
    id: "translation",
    title: "Military to civilian translation",
    intro:
      "Hiring managers read civilian words. Find the jobs your experience fits, then build one master resume and a LinkedIn profile in their language.",
    articleCategories: ["Military to Civilian Translation"],
    linkCategories: [],
    linkIds: ["link-0029", "link-0030"],
    docPrefixes: [],
    tools: ["/app/tools/mos-translator", "/app/tools/fitrep-bullets", "/app/tools/linkedin-builder"],
    plan: ["mv-wys-02", "mv-wys-03", "mv-wys-06", "mv-0062", "mv-0065", "mv-0066", "mv-0067", "mv-0069"],
  },
  {
    id: "jobs",
    title: "Job search",
    intro:
      "Aim each resume at one real posting, research the pay, and practice for the interview. Get the offer in writing before you count on it.",
    articleCategories: ["Employment"],
    linkCategories: ["Job Seeking", "Employment"],
    linkIds: ["link-0021", "link-0025"],
    docPrefixes: [],
    tools: ["/app/tools/jd-decoder", "/app/tools/resume-targeter", "/app/tools/interview-strategist", "/app/tools/business-card"],
    plan: ["mv-0063", "mv-0068", "mv-0070", "mv-0071", "mv-0072", "mv-0073", "mv-0074", "mv-0075", "mv-0076", "mv-0077"],
  },
  {
    id: "skillbridge",
    title: "SkillBridge",
    intro:
      "SkillBridge lets you train with a civilian employer in your last months of service. You need TRS done and your command's endorsement before you apply, so start about 18 months out.",
    articleCategories: ["SkillBridge"],
    linkCategories: ["SkillBridge"],
    docPrefixes: [],
    tools: [],
    plan: ["mv-0057", "mv-0058", "mv-0059", "mv-0060", "mv-0061"],
  },
  {
    id: "education",
    title: "Education and the GI Bill",
    intro: "While you serve, Tuition Assistance and COOL pay for classes and credentials. Before you use your GI Bill, compare schools and programs and check which ones take part in Yellow Ribbon.",
    articleCategories: ["Education"],
    linkCategories: ["Education"],
    docPrefixes: [],
    tools: [],
    plan: ["mv-wys-04", "mv-wys-05", "mv-wys-07", "mv-0107", "mv-0108"],
  },
  {
    id: "entrepreneurship",
    title: "Starting a business",
    intro: "Thinking about your own business after you get out? Articles on this are coming.",
    articleCategories: ["Entrepreneurship"],
    linkCategories: [],
    docPrefixes: [],
    tools: [],
    plan: [],
  },
];

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

export function topicHref(id: TopicId): string {
  return `/app/knowledge-base#topic-${id}`;
}

/** The topic a plan item belongs to, if any. */
export function topicForPlanItem(externalId: string | null | undefined): Topic | null {
  if (!externalId) return null;
  return TOPICS.find((t) => t.plan.includes(externalId)) ?? null;
}

/** The topic for an article: by its category, or Transition planning when the category is unknown. */
export function topicForArticle(category: string): Topic {
  return TOPICS.find((t) => t.articleCategories.some((c) => norm(c) === norm(category))) ?? TOPICS.find((t) => t.id === "transition")!;
}

/** The topic for a library link: a single link first, then its category. */
export function topicForLink(link: { external_id?: string | null; category: string }): Topic | null {
  const byId = link.external_id ? TOPICS.find((t) => t.linkIds?.includes(link.external_id!)) : undefined;
  return byId ?? TOPICS.find((t) => t.linkCategories.some((c) => norm(c) === norm(link.category))) ?? null;
}

/** The topic for a document in docs/public, by its file name. */
export function topicForDoc(name: string): Topic | null {
  return TOPICS.find((t) => t.docPrefixes.some((p) => name.startsWith(p))) ?? null;
}

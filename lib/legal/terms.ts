// MilVector Terms of Use. DRAFT: not in effect until counsel has reviewed it
// and Brandon signs it off on the admin portal (docs/SHELL_REDESIGN_PRD.md,
// section 9). The review sheet, docs/content-review/terms-of-use.md, carries
// the same sections with a note on what each one protects against;
// lib/legal/terms.test.ts keeps the two in step.
//
// Bracketed text is a fact to confirm before sign-off; the test refuses to
// let a signed-off version keep any.

export const TERMS_VERSION = "draft-2026-12-08";

export type TermsSection = { id: string; heading: string; paragraphs: string[] };

export const TERMS_SECTIONS: TermsSection[] = [
  {
    id: "who",
    heading: "Who we are and what these terms cover",
    paragraphs: [
      "MilVector AI (\"MilVector\") is a product of Russell Innovation Group LLC (\"we\" or \"us\"). These terms cover your use of milvector.org, the MilVector workspace, and every tool in it.",
      "By creating an account or using MilVector, you agree to these terms and to our Privacy Policy. If you do not agree, do not use MilVector.",
    ],
  },
  {
    id: "affiliation",
    heading: "Not a government service",
    paragraphs: [
      "MilVector is not affiliated with, endorsed by, or operated by the Department of Defense, the Department of the Navy, the U.S. Marine Corps, the Department of Veterans Affairs, or any other branch or agency. Nothing here is official guidance.",
      "Your command, your installation transition office, and the agencies that run your benefits have the final word. When MilVector and an official source disagree, follow the official source.",
    ],
  },
  {
    id: "eligibility",
    heading: "Your account",
    paragraphs: [
      "You must be at least [MINIMUM AGE TO CONFIRM] years old to create an account. Keep your sign-in details to yourself; you are responsible for what happens under your account.",
      "Give accurate information. The tools work from what you enter and upload.",
    ],
  },
  {
    id: "ai",
    heading: "AI output can be wrong",
    paragraphs: [
      "MilVector uses artificial intelligence to translate experience, draft resumes, decode job postings, and answer questions. AI can misunderstand, leave things out, or state something false with confidence.",
      "Check everything before you rely on it or send it to anyone: every resume line, figure, date, credential and benefit estimate. You are responsible for what you submit to an employer, an agency or anyone else.",
      "The VA Rating Navigator, the SBP Decision Advisor and the Retirement Pay Calculator give educational information and estimates. They are not legal, financial, tax or medical advice, and they do not decide anything for you.",
    ],
  },
  {
    id: "uploads",
    heading: "What you upload is yours",
    paragraphs: [
      "You keep ownership of everything you upload or create in MilVector. You give us permission to store it and process it only to run the tools for you, including sending text to the AI service that powers a tool, as the Privacy Policy describes.",
      "You can delete individual files, and you can delete your account in Profile. Deleting your account deletes your records, documents and saved work, as the Privacy Policy describes.",
    ],
  },
  {
    id: "classified",
    heading: "Never upload classified or controlled information",
    paragraphs: [
      "Do not upload or paste classified information, Controlled Unclassified Information (CUI), operational details, or anything your command has not cleared for release. MilVector is not approved to hold any of it.",
      "Fitness reports and evaluations can contain personal information. MilVector removes Social Security numbers and DoD ID numbers automatically, but you are responsible for what you choose to upload.",
    ],
  },
  {
    id: "conduct",
    heading: "Acceptable use",
    paragraphs: [
      "Do not use MilVector to break the law, harass anyone, impersonate anyone, post someone else's private information, or misrepresent your service, rank, awards or credentials.",
      "Do not try to break, overload, scrape or get around the limits of the site or its tools, or use them to build a competing product.",
      "In the Community, be civil and keep it useful. We may remove posts and limit or close accounts that break these rules.",
    ],
  },
  {
    id: "public-pages",
    heading: "Pages you publish",
    paragraphs: [
      "A digital business card or retirement invitation you publish is a public page that anyone with its link can see. Put on it only what you would hand to a stranger. You are responsible for its content, and you can unpublish or delete it at any time.",
    ],
  },
  {
    id: "availability",
    heading: "Changes and availability",
    paragraphs: [
      "MilVector is free and provided as it is. We may change, pause or retire any tool, and the site may be unavailable at times. Keep your own copies of anything important.",
      "We may update these terms. When we make a material change, we will say so on the site before it takes effect. Using MilVector after that means you accept the updated terms.",
    ],
  },
  {
    id: "liability",
    heading: "Warranty disclaimer and limit of liability",
    paragraphs: [
      "To the fullest extent the law allows, MilVector is provided \"as is\" and \"as available\", without warranties of any kind, including any warranty that its output is accurate, complete, or fit for a particular purpose.",
      "To the fullest extent the law allows, Russell Innovation Group LLC is not liable for any indirect, incidental, special or consequential loss, or for any loss that comes from relying on MilVector's output, such as a missed job, a benefit decision, or a submitted document. Because MilVector is free, our total liability for any claim is limited to [LIABILITY CAP TO CONFIRM, placeholder 100 U.S. dollars].",
      "Some places do not allow these limits, so some of them may not apply to you.",
    ],
  },
  {
    id: "law",
    heading: "Governing law",
    paragraphs: ["These terms are governed by the laws of [STATE TO CONFIRM], without regard to its conflict-of-law rules."],
  },
  {
    id: "contact",
    heading: "Questions",
    paragraphs: ["Questions about these terms go through the Support page in your workspace, or the feedback page on the public site."],
  },
];

/** True while any section still holds a bracketed fact to confirm. */
export function termsHavePlaceholders(sections: TermsSection[] = TERMS_SECTIONS): boolean {
  return sections.some((section) => section.paragraphs.some((paragraph) => /\[[^\]]+\]/.test(paragraph)));
}

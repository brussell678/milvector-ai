// The four Knowledge Base articles that were one-line stubs, rewritten for the
// Knowledge Base review (docs/content-review/knowledge-base.md). Migration
// 0055 puts them in knowledge_articles, matched by their old titles;
// lib/knowledge/topics.test.ts keeps the sheet, this file and the migration
// the same. Built from the signed-off plan (data/milvector_transition_tasks.json).

export type ArticleRewrite = { was: string; title: string; category: string; content: string };

export const ARTICLE_REWRITES: ArticleRewrite[] = [
  {
    was: "Build Your Transition Timeline",
    title: "How your plan is timed",
    category: "Transition Planning",
    content: [
      "My Plan counts back from your EAS. Add the day your terminal leave or PTAD starts and your ceremony date to your profile, and the steps that hang on them move to fit: checkout and your DD-214 count from the day your terminal leave starts, and the ceremony steps count from your ceremony date.",
      "Each step opens on a date and stays open for a while, and some wait for another step first. Your retirement request, for one, opens 18 months out and stays open until 12 months out. The rule is no more than 18 and no less than 6 months before your date.",
      "Start with TRS. SkillBridge needs it done, and it is a good idea before you submit your retirement request. Capstone comes about a year out, and it has to be done before your outbound interview at 6 months.",
      "If you are separating rather than retiring, the retirement-only steps (the ceremony, Appendix J, SBP and retiree TRICARE) do not show. Tap any step to see what it takes, the tool that helps, and where to read more.",
    ].join("\n\n"),
  },
  {
    was: "How to Translate MOS into Civilian Language",
    title: "How to translate your MOS into civilian language",
    category: "Military to Civilian Translation",
    content: [
      "Hiring managers do not know what your MOS or your billet means. Translating is saying the same work in the words their job postings use.",
      "Start with the jobs. The MOS Translator shows the civilian roles your experience fits and the keywords each one uses. O*NET and My Next Move for Veterans show what those jobs involve day to day.",
      "Then write it once, in full. Your master resume holds every billet, deployment, school and award in civilian terms: what you were responsible for, how many people and how much equipment, and what changed because of you. Numbers carry over. Acronyms and unit names do not.",
      "Each job you apply for later gets a targeted copy cut from the master, aimed at the words in that posting. Your LinkedIn profile comes from the same master, so the two always agree.",
    ].join("\n\n"),
  },
  {
    was: "VA Benefits Quick Start",
    title: "VA benefits: what to do while you are still in",
    category: "VA Benefits",
    content: [
      "Set up your VA.gov sign-in about a year out, with Login.gov or ID.me. Your claim, your VA letters and your claim status all live there.",
      "Book your retirement physical early, for about 6 months before your EAS. Appointments fill up, and the physical has to be done while you are still on active duty.",
      "File your disability claim 180 to 90 days before your EAS, through Benefits Delivery at Discharge. Gather your medical and dental records first, list every condition, and work with an accredited VSO, who helps you file for free. The VA Rating Navigator shows how VA rates each condition from the regulation itself, so you know what the exam will look for.",
      "You get your DD-214 the day your terminal leave starts. Send your VSO a copy then. VA alone decides your rating.",
    ].join("\n\n"),
  },
  {
    was: "SkillBridge Planning",
    title: "Planning for SkillBridge",
    category: "SkillBridge",
    content: [
      "SkillBridge lets you spend up to your last 180 days of service training or working with a civilian employer, while you are still paid as a Marine. It takes planning.",
      "About 18 months out, decide whether you want it. You need TRS done to apply.",
      "About 14 months out, talk to the program contacts and the providers you are interested in, so you know your command's requirements and each provider's timeline.",
      "About a year out, get your command's written endorsement, then submit the complete package.",
      "If it is approved, you can start as early as 180 days before your EAS, when the timeline, the provider and your command all line up. The Marine Corps policy and the DoD list of approved programs are linked under this topic.",
    ].join("\n\n"),
  },
];

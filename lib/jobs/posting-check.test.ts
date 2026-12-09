import { describe, expect, it } from "vitest";
import { notPostingMessage, postingProblem, postingSignals } from "./posting-check";

const POSTING = `Readiness Program Manager

What you'll do: lead a team of twelve, manage the readiness reporting program, and support senior leaders.

Requirements:
${Array.from({ length: 40 }, (_, i) => `- ${i + 3} years of experience with logistics program number ${i + 1} and the skills it takes`).join("\n")}

Preferred qualifications: a degree in business.`;

// Lever's apply page as it reads, the case that started this.
const APPLY_PAGE = `AI Deployment Strategist

New York / Austin, Texas / San Francisco / Toronto / United States

Professional Services - Professional Services /

Full Time /

Remote

Pigment Home Page

We may use artificial intelligence (AI) tools to support parts of the hiring process, such as reviewing applications, analyzing resumes, or assessing responses and identifying potential inconsistencies or verification signals in application materials based on available information. These tools assist our recruitment team but do not replace human judgment. Final hiring decisions are ultimately made by humans. If you would like more information about how your data is processed, please contact us.

Jobs powered by`;

describe("postingSignals", () => {
  it("lets a full posting with a title go straight on", () => {
    expect(postingSignals({ title: "Readiness Program Manager", text: POSTING })).toEqual({ looksOff: false, reasons: [] });
  });

  it("flags an apply page: few duties, and short", () => {
    const s = postingSignals({ title: "AI Deployment Strategist", text: APPLY_PAGE, fromPageText: true });
    expect(s.looksOff).toBe(true);
    expect(s.reasons.join(" ")).toMatch(/duties or qualifications/);
    expect(s.reasons.join(" ")).toMatch(/short/);
  });

  it("flags a sign-in or cookie page read from the page text", () => {
    const s = postingSignals({ title: "Careers", text: `${POSTING}\n\nSign in to continue. Accept all cookies.`, fromPageText: true });
    expect(s.reasons).toContain("It reads like a sign-in or cookie page.");
  });

  it("flags a read with no title", () => {
    expect(postingSignals({ title: null, text: POSTING }).reasons).toEqual(["We could not find a job title."]);
  });

  it("asks about a shortish page that gave no posting data, and not a long one", () => {
    const shortish = POSTING.split("\n").slice(0, 22).join("\n");
    expect(postingSignals({ title: "Readiness Program Manager", text: shortish, fromPageText: true }).looksOff).toBe(true);
    expect(postingSignals({ title: "Readiness Program Manager", text: `${POSTING}\n${POSTING}`, fromPageText: true }).looksOff).toBe(false);
  });
});

describe("postingProblem", () => {
  it("is null for a posting, and when the model did not say", () => {
    expect(postingProblem({ is_job_posting: true, posting_problem: "" })).toBeNull();
    expect(postingProblem({ requirements: [] })).toBeNull();
    expect(postingProblem(null)).toBeNull();
  });

  it("gives the model's reason when the text is not a posting, or a plain one", () => {
    expect(postingProblem({ is_job_posting: false, posting_problem: "It is an application form with a privacy notice." })).toBe("It is an application form with a privacy notice.");
    expect(postingProblem({ is_job_posting: false })).toBe("It does not describe a job's duties or qualifications.");
  });
});

describe("notPostingMessage", () => {
  it("says what the text is, the way in, and whether the run came back", () => {
    expect(notPostingMessage("It is an application form", true)).toBe(
      "That is not the job posting. It is an application form. Paste the posting, or add screenshots of it. This one does not count toward today's runs.",
    );
    expect(notPostingMessage("It is a sign-in page.", false)).toBe("That is not the job posting. It is a sign-in page. Paste the posting, or add screenshots of it.");
  });
});

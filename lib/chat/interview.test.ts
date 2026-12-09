import { describe, expect, it } from "vitest";
import {
  EMPTY_SETUP,
  EMPTY_STATE,
  END_MOCK,
  interviewContext,
  interviewName,
  interviewSuggestions,
  nextQuestion,
  readinessLine,
  replyMode,
  resumeLabel,
  setupProblem,
  SKIP_ONE,
  SKIP_REST,
  type InterviewState,
  type Prepare,
} from "@/lib/chat/interview";
import { interviewTranscript } from "@/lib/chat/interview-transcript";
import { InterviewContextSchema } from "@/lib/chat/schemas";
import { promptChatSystem } from "@/lib/llm/prompts-chat";

const prepare: Prepare = {
  role_analysis: { what_the_hiring_manager_cares_about: ["Runs a team of 12"], top_competencies: ["Leadership"], likely_interview_format: "Panel", likely_tone: "Formal" },
  resume_read: { strongest_evidence: ["Led 40 Marines"], gaps_or_vague_areas: ["No P&L"] },
  clarifying_questions: [
    { id: "q1", question: "Have you owned a budget?", why_it_matters: "They ask about cost." },
    { id: "q2", question: "Any civilian certifications?", why_it_matters: "Screening." },
  ],
};

const posting = "Operations Manager. ".repeat(10);
const setup = { ...EMPTY_SETUP, title: "Operations Manager", company: "Acme", posting };

describe("the interview chat's steps", () => {
  it("asks each question once, in order", () => {
    expect(nextQuestion(prepare, [])).toMatchObject({ id: "q1", n: 1, total: 2 });
    expect(nextQuestion(prepare, [{ id: "q1", question: "", answer: "" }])).toMatchObject({ id: "q2", n: 2, total: 2 });
    expect(nextQuestion(prepare, [{ id: "q1", question: "", answer: "yes" }, { id: "q2", question: "", answer: "" }])).toBeNull();
    expect(nextQuestion(null, [])).toBeNull();
    expect(nextQuestion({ ...prepare, clarifying_questions: [] }, [])).toBeNull();
  });

  it("sends the reply box to the question, the interviewer, or a follow-up", () => {
    expect(replyMode({ prepare: null, answers: [], pkg: null, mock: null })).toBe("chat");
    expect(replyMode({ prepare, answers: [], pkg: null, mock: null })).toBe("clarify");
    const answered = [
      { id: "q1", question: "", answer: "" },
      { id: "q2", question: "", answer: "" },
    ];
    expect(replyMode({ prepare, answers: answered, pkg: null, mock: null })).toBe("chat");
    const pkg = { elevator_pitch: "Hi" };
    expect(replyMode({ prepare, answers: answered, pkg, mock: { transcript: [{ role: "interviewer", text: "Why us?" }], done: false, total: 6 } })).toBe("mock");
    // Waiting on the interviewer, or finished: the box asks follow-ups.
    expect(replyMode({ prepare, answers: answered, pkg, mock: { transcript: [{ role: "interviewer", text: "Why us?" }, { role: "candidate", text: "Because" }], done: false, total: 6 } })).toBe("chat");
    expect(replyMode({ prepare, answers: answered, pkg, mock: { transcript: [{ role: "interviewer", text: "Why us?" }], done: true, total: 6 } })).toBe("chat");
  });

  it("offers skips while asking, an early end once answered, and follow-ups after", () => {
    expect(interviewSuggestions({ mode: "clarify", hasPackage: false, hasReview: false, answered: 0, asked: [] })).toEqual([SKIP_ONE, SKIP_REST]);
    expect(interviewSuggestions({ mode: "mock", hasPackage: true, hasReview: false, answered: 0, asked: [] })).toEqual([]);
    expect(interviewSuggestions({ mode: "mock", hasPackage: true, hasReview: false, answered: 1, asked: [] })).toEqual([END_MOCK]);
    expect(interviewSuggestions({ mode: "chat", hasPackage: false, hasReview: false, answered: 0, asked: [] })).toEqual([]);
    const chips = interviewSuggestions({ mode: "chat", hasPackage: true, hasReview: false, answered: 0, asked: ["what questions should I ask them?"] });
    expect(chips).toHaveLength(2);
    expect(chips.every((c) => c.length < 70)).toBe(true);
  });

  it("names the job and the resume plainly", () => {
    expect(interviewName({ title: "Operations Manager", company: "Acme" })).toBe("Operations Manager at Acme");
    expect(interviewName({ title: "", company: "" })).toBe("This job");
    expect(resumeLabel("master", [], "Master 2026")).toBe("your master resume (Master 2026)");
    expect(resumeLabel("artifact:a1", [{ id: "a1", title: "Acme resume" }], null)).toBe("Acme resume");
    expect(resumeLabel("paste", [], null)).toBe("the resume you pasted");
  });

  it("says what is missing before anything runs", () => {
    expect(setupProblem(EMPTY_SETUP)).toMatch(/link/);
    expect(setupProblem({ ...EMPTY_SETUP, link: "https://jobs.example.com/1" })).toBeNull();
    expect(setupProblem({ ...EMPTY_SETUP, posting: "short" })).toMatch(/100 characters/);
    expect(setupProblem({ ...EMPTY_SETUP, posting })).toMatch(/job title/);
    expect(setupProblem(setup)).toBeNull();
    expect(setupProblem({ ...setup, resume: "paste", pasted: "too short" })).toMatch(/resume/);
  });

  it("reads the overall score only when it is a number", () => {
    expect(readinessLine({ scores: { overall_readiness: 7 } })).toBe("7 of 10 overall");
    expect(readinessLine({ scores: {} })).toBeNull();
    expect(readinessLine(null)).toBeNull();
  });
});

describe("follow-up questions", () => {
  const state: InterviewState = {
    ...EMPTY_STATE,
    setup,
    prepare,
    answers: [
      { id: "q1", question: "Have you owned a budget?", answer: "Yes, a $2M maintenance budget." },
      { id: "q2", question: "Any civilian certifications?", answer: "" },
    ],
    pkg: { battle_card: { biggest_risk: "No civilian title", lead_story: "The deployment" }, elevator_pitch: "I lead teams.", likely_questions: [{ question: "Why us?", type: "common", why_they_ask: "", strong_answer: "Because", experience_to_lean_on: "" }] },
    mock: { transcript: [{ role: "interviewer", text: "Why us?" }, { role: "candidate", text: "Because I like logistics." }], done: true, total: 6 },
    review: { scores: { overall_readiness: 6, made_up: 9 }, summary: "Solid.", top_three_improvements: ["Use numbers"] },
  };

  it("sends nothing before the role is read", () => {
    expect(interviewContext(EMPTY_STATE)).toEqual({ job: null, read: null, answers: [], pkg: null, mock: [], review: null });
  });

  it("sends the job, the read, only answered questions, the package, the mock and the debrief, and the endpoint takes it", () => {
    const context = interviewContext(state);
    expect(context.answers).toEqual([{ question: "Have you owned a budget?", answer: "Yes, a $2M maintenance budget." }]);
    expect(context.review?.scores).toEqual({ overall_readiness: 6 });
    expect(context.mock).toHaveLength(2);
    const parsed = InterviewContextSchema.safeParse(context);
    expect(parsed.success).toBe(true);
    const prompt = promptChatSystem("interview_strategist", parsed.data!);
    expect(prompt).toContain("THIS TOOL: the Interview Strategist");
    expect(prompt).toContain("Operations Manager, at Acme");
    expect(prompt).toContain("A: Yes, a $2M maintenance budget.");
    expect(prompt).toContain("Biggest risk: No civilian title");
    expect(prompt).toContain("MEMBER: Because I like logistics.");
    expect(prompt).toContain("Overall readiness 6 of 10");
    expect(prompt).not.toMatch(/[\u2013\u2014]/);
  });

  it("tells the model how to start when nothing is prepared", () => {
    const parsed = InterviewContextSchema.parse({});
    expect(promptChatSystem("interview_strategist", parsed)).toContain("taps Get Ready");
  });
});

describe("the Word file", () => {
  it("writes each step, the member's answers, and leaves out the page's own lines", () => {
    const job = { title: "Operations Manager", company: "Acme" };
    const t = interviewTranscript(
      [
        { role: "user", text: "Get ready for: Operations Manager at Acme", action: true },
        { role: "assistant", kind: "result", result: { step: "read", prepare }, inputs: job },
        { role: "assistant", kind: "text", text: "A few questions first.", local: true },
        { role: "assistant", kind: "result", result: { step: "ask", id: "q1", question: "Have you owned a budget?", why: "", n: 1, total: 2 }, inputs: job },
        { role: "user", text: "Yes, a $2M budget." },
        { role: "assistant", kind: "result", result: { step: "package", pkg: { elevator_pitch: "I lead teams." } }, inputs: job },
        { role: "assistant", kind: "result", result: { step: "interviewer", text: "Why us?", n: 1, total: 6 }, inputs: job },
        { role: "user", text: "Because." },
        { role: "assistant", kind: "result", result: { step: "feedback", feedback: { what_to_fix: "Add a number." } }, inputs: job },
        { role: "assistant", kind: "result", result: { step: "debrief", review: { scores: { overall_readiness: 6 }, summary: "Solid." } }, inputs: job },
        { role: "assistant", kind: "notice", text: "Saved." },
      ],
      job,
    );
    expect(t.title).toBe("Interview Strategist chat, Operations Manager at Acme");
    const text = JSON.stringify(t.blocks);
    expect(text).toContain("Runs a team of 12");
    expect(text).toContain("Yes, a $2M budget.");
    expect(text).toContain("Two-minute pitch");
    expect(text).toContain("Interviewer, question 1 of 6");
    expect(text).toContain("Add a number.");
    expect(text).toContain("Overall readiness: 6 of 10");
    expect(text).not.toContain("A few questions first.");
    expect(text).not.toContain("Saved.");
  });
});

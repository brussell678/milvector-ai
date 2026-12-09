import { describe, expect, it } from "vitest";
import { promptJdDecoder } from "@/lib/llm/prompts";
import { promptFitMap } from "@/lib/llm/prompts-resume";
import { checkShots, MAX_SHOT_CHARS, MAX_SHOTS, promptPostingFromScreenshots, readShotsOutput } from "./screenshots";

const SHOT = `data:image/jpeg;base64,${"A".repeat(200)}`;

describe("checkShots", () => {
  it("takes one to four screenshots", () => {
    expect(checkShots([SHOT])).toEqual({ ok: true, shots: [SHOT] });
    expect(checkShots(Array(MAX_SHOTS).fill(SHOT)).ok).toBe(true);
  });

  it("refuses none, too many, and anything that is not an image", () => {
    expect(checkShots([]).ok).toBe(false);
    expect(checkShots(undefined).ok).toBe(false);
    expect(checkShots(Array(MAX_SHOTS + 1).fill(SHOT)).ok).toBe(false);
    expect(checkShots(["data:text/html;base64,PGgxPg=="]).ok).toBe(false);
    expect(checkShots(["https://example.com/shot.png"]).ok).toBe(false);
  });

  it("refuses a picture too large to be a shrunk screenshot", () => {
    expect(checkShots([`data:image/png;base64,${"A".repeat(MAX_SHOT_CHARS)}`]).ok).toBe(false);
  });
});

describe("readShotsOutput", () => {
  it("keeps what the model read, and blanks become null", () => {
    expect(readShotsOutput({ title: " AI Deployment Strategist ", company: "", location: "Remote", text: "Duties..." })).toEqual({ title: "AI Deployment Strategist", company: null, location: "Remote", text: "Duties..." });
    expect(readShotsOutput("nonsense")).toEqual({ title: null, company: null, location: null, text: "" });
  });
});

describe("the posting check in each prompt", () => {
  it("asks the fit, the decode and the screenshot read whether the text is a job posting", () => {
    const fit = promptFitMap({ jobTitle: "PM", jobDescriptionText: "text", recordText: "record" });
    const decode = promptJdDecoder({ jobDescriptionText: "text" });
    for (const prompt of [fit, decode, promptPostingFromScreenshots(2)]) {
      expect(prompt).toContain('"is_job_posting"');
      expect(prompt).toContain('"posting_problem"');
    }
    expect(fit).toMatch(/application form, a sign-in or cookie page/);
  });
});

import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildTargetedResumeText, renderTargetedResumeDocx, resumeContactLines, RESUME_FONT, type StructuredTargetedResume } from "@/lib/resume-template";
import { estimatePages, estimatePoints, PAGE_PT, wrapLines } from "@/lib/resume/layout";

const contact = {
  full_name: "Jordan Reyes",
  phone_number: "910-555-0142",
  professional_email: "jordan.reyes@example.com",
  linkedin_url: "linkedin.com/in/jordan-reyes",
  location: "Jacksonville, NC",
  security_clearance: "Active Secret",
};

const resume: StructuredTargetedResume = {
  target_title: "Director of AI Enablement",
  tagline: "AI Adoption | Change Leadership | Governance",
  executive_summary: "Maintenance leader who builds the data products and habits that move readiness.",
  core_skills: ["Change Strategy", "Readiness Reporting", "Lean Six Sigma"],
  highlights: [{ heading: "Selected adoption outcomes", bullets: ["Cut recurring preparation from 35.5 to 13.5 hours."] }],
  experience: [
    { role_title: "Battalion Maintenance Officer", organization: "2d LAR", location: "Camp Lejeune, NC", dates: "Oct 2023 - Present", bullets: ["Led maintenance for 118 vehicles."] },
    { role_title: "Maintenance Officer", organization: "PM LAV", location: "", dates: "Jun 2022 - Oct 2023", bullets: ["Advised the program office."] },
  ],
  off_duty_education: ["B.S. Organizational Leadership"],
  civilian_certifications: ["Lean Six Sigma Green Belt", "PMP"],
  additional_training: [],
};

async function wordParts() {
  const zip = await JSZip.loadAsync(await renderTargetedResumeDocx({ contact, resume }));
  const read = async (pattern: RegExp) => {
    const names = Object.keys(zip.files).filter((name) => pattern.test(name));
    return (await Promise.all(names.map((name) => zip.file(name)!.async("string")))).join("\n");
  };
  return { body: await read(/^word\/document\.xml$/), headers: await read(/^word\/header\d*\.xml$/), footers: await read(/^word\/footer\d*\.xml$/) };
}

const EMOJI = /\p{Extended_Pictographic}/u;

describe("the Word resume, in Application Studio's layout", () => {
  it("sets every run in Arial and prints no emoji", async () => {
    const { body } = await wordParts();
    const fonts = new Set([...body.matchAll(/w:ascii="([^"]+)"/g)].map((m) => m[1]));
    expect([...fonts]).toEqual([RESUME_FONT]);
    expect(EMOJI.test(body)).toBe(false);
  });

  it("prints the name and title in capitals, then plain contact lines", async () => {
    const { body } = await wordParts();
    expect(body).toContain("<w:caps/>");
    expect(body).toContain("Jacksonville, NC | 910-555-0142 | jordan.reyes@example.com | linkedin.com/in/jordan-reyes");
    expect(body).toContain("Active Secret Clearance");
  });

  it("keeps each heading and role line on the page with what follows, and no bullet splits", async () => {
    const { body } = await wordParts();
    const paragraphs = body.split("<w:p>").slice(1);
    const headings = paragraphs.filter((p) => p.includes("<w:pBdr>"));
    expect(headings.length).toBeGreaterThanOrEqual(5);
    expect(headings.every((p) => p.includes("<w:keepNext/>"))).toBe(true);
    const bullets = paragraphs.filter((p) => p.includes("• "));
    expect(bullets.length).toBe(3);
    expect(bullets.every((p) => p.includes("<w:keepLines/>"))).toBe(true);
    expect(body).toContain("Battalion Maintenance Officer  |  2d LAR");
    expect(body).toContain("Camp Lejeune, NC  |  Oct 2023 - Present");
  });

  it("numbers every page and names the resume in a header from page 2", async () => {
    const { body, headers, footers } = await wordParts();
    expect(body).toContain("<w:titlePg/>");
    expect(headers).toContain("JORDAN REYES | DIRECTOR OF AI ENABLEMENT");
    expect(footers).toMatch(/PAGE/);
    expect(footers).toMatch(/NUMPAGES/);
  });
});

describe("contact lines", () => {
  it("lead with where and how to reach you, then the clearance on its own line", () => {
    expect(resumeContactLines(contact)).toEqual([
      "Jacksonville, NC | 910-555-0142 | jordan.reyes@example.com | linkedin.com/in/jordan-reyes",
      "Active Secret Clearance",
    ]);
  });

  it("do not say Clearance twice, and drop a missing line", () => {
    expect(resumeContactLines({ security_clearance: "TS/SCI clearance" })).toEqual(["TS/SCI clearance"]);
    expect(resumeContactLines({ professional_email: "a@example.com" })).toEqual(["a@example.com"]);
    expect(resumeContactLines({})).toEqual([]);
  });
});

describe("the plain-text resume", () => {
  it("follows the Word file's order and wording", () => {
    const text = buildTargetedResumeText({ contact, resume });
    const order = ["PROFESSIONAL PROFILE", "CORE EXPERTISE", "SELECTED ADOPTION OUTCOMES", "PROFESSIONAL EXPERIENCE", "EDUCATION AND CREDENTIALS"];
    expect(order.map((heading) => text.indexOf(heading))).toEqual([...order.map((heading) => text.indexOf(heading))].sort((a, b) => a - b));
    expect(text).toContain("Change Strategy | Readiness Reporting | Lean Six Sigma");
    expect(text).toContain("Battalion Maintenance Officer  |  2d LAR\nCamp Lejeune, NC  |  Oct 2023 - Present\n- Led maintenance");
    expect(text).toContain("Certifications: Lean Six Sigma Green Belt | PMP");
    expect(EMOJI.test(text)).toBe(false);
  });
});

describe("page estimate", () => {
  it("wraps by Arial's widths: narrow letters fit more on a line than wide ones", () => {
    expect(wrapLines("i".repeat(200), { width: 537 })).toBe(1);
    expect(wrapLines("W".repeat(200), { width: 537 })).toBeGreaterThan(2);
    // "word" is 21.7 points at 10 point and a space 2.8, so 22 words fit a 537 point line.
    expect(wrapLines("word ".repeat(22), { width: 537 })).toBe(1);
    expect(wrapLines("word ".repeat(23), { width: 537 })).toBe(2);
  });

  it("counts the space Word leaves when a bullet or a heading will not split across pages", () => {
    const bullet = "Directed maintenance operations for a 300-person battalion, sustaining 118 vehicles at 96 percent readiness across two deployments.";
    const input = (n: number) => ({ hasTitleLine: true, contactLines: 2, summary: "", skillsLine: "", education: [] as string[], roles: [{ heading: "Role  |  Org", place: "2020 - 2024", bullets: Array(n).fill(bullet) }] });
    const flowing = (n: number) => estimatePoints(input(n)) / PAGE_PT;
    const sizes = Array.from({ length: 40 }, (_, n) => n + 1);
    // Paginated, the resume is never shorter than the same text poured onto one long page...
    expect(sizes.every((n) => estimatePages(input(n)) >= Math.round(flowing(n) * 100) / 100 - 0.01)).toBe(true);
    // ...and once it crosses a page, a bullet that would split leaves a gap.
    expect(sizes.some((n) => estimatePages(input(n)) > flowing(n) + 0.005)).toBe(true);
  });
});

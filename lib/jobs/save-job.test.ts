import { describe, expect, it } from "vitest";
import { jobKey, normalLink } from "@/lib/jobs/save-job";

describe("normalLink", () => {
  it("drops what changes between visits to one posting", () => {
    expect(normalLink("https://www.Example.com/jobs/123/?utm_source=linkedin&ref=abc#apply")).toBe("example.com/jobs/123");
    expect(normalLink("https://jobs.lever.co/acme/abc-123?lever-source=LinkedIn")).toBe("jobs.lever.co/acme/abc-123");
    expect(normalLink("https://boards.greenhouse.io/acme/jobs/456?gh_src=xyz&gh_jid=456")).toBe("boards.greenhouse.io/acme/jobs/456?gh_jid=456");
  });

  it("keeps what names the job", () => {
    expect(normalLink("https://www.indeed.com/viewjob?jk=abc123")).toBe("indeed.com/viewjob?jk=abc123");
  });

  it("is not a link: null", () => {
    expect(normalLink("not a link")).toBeNull();
    expect(normalLink("javascript:alert(1)")).toBeNull();
    expect(normalLink("")).toBeNull();
  });
});

describe("jobKey", () => {
  const posting = "Program Manager. Lead the readiness program. ".repeat(5);

  it("uses the link first", () => {
    expect(jobKey({ link: "https://example.com/jobs/1?utm_medium=email", title: "PM", company: "Acme", posting })).toBe("link:example.com/jobs/1");
  });

  it("finds a fit and a decode of one posting by its link, whatever each called the job", () => {
    expect(jobKey({ link: "https://example.com/jobs/1", title: "Program Manager", company: "Acme", posting })).toBe(jobKey({ link: "https://www.example.com/jobs/1/", title: "Readiness Program Manager", posting }));
  });

  it("then title and company, ignoring case and spacing", () => {
    expect(jobKey({ title: " Program  Manager", company: "ACME", posting })).toBe("tc:program manager|acme");
    expect(jobKey({ link: "not a link", title: "Program Manager", company: "Acme", posting })).toBe("tc:program manager|acme");
  });

  it("then the posting's text", () => {
    const key = jobKey({ title: "Program Manager", posting });
    expect(key).toMatch(/^text:[0-9a-f]{32}$/);
    expect(jobKey({ posting: posting.toUpperCase().replace(/ /g, "   ") })).toBe(key);
    expect(jobKey({ posting: "Another posting entirely. ".repeat(5) })).not.toBe(key);
  });
});

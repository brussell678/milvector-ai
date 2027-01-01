import { describe, expect, it } from "vitest";
import { readText } from "@/lib/read-text";

describe("My Files, Saved", () => {
  it("loads the member's added resumes and offers their existing download route", () => {
    const page = readText("app/app/library/page.tsx");
    expect(page).toContain('.eq("user_id", user.id).in("doc_type", ["MASTER_RESUME", "TARGETED_RESUME"])');
    expect(page).toContain("savedResumeFiles(resumeArtifacts,");
    expect(page).toContain("resumeFiles.map((doc)");
    expect(page).toContain("`/api/documents/${doc.id}/download`");
  });
});

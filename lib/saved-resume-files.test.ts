import { describe, expect, it } from "vitest";
import { savedResumeFiles } from "@/lib/saved-resume-files";

const artifacts = [
  { id: "aabbccdd-0000-4000-8000-000000000001", artifact_type: "master_resume", rendered_document_id: null },
  { id: "11223344-0000-4000-8000-000000000002", artifact_type: "targeted_resume", rendered_document_id: "built-target" },
];
const documents = [
  { id: "uploaded-master", doc_type: "MASTER_RESUME", filename: "My resume.docx", created_at: "2027-01-01" },
  { id: "uploaded-target", doc_type: "TARGETED_RESUME", filename: "My job resume.pdf", created_at: "2027-01-02" },
  { id: "draft-copy", doc_type: "MASTER_RESUME", filename: "master_resume_2027-01-01_aabbccdd.txt", created_at: "2027-01-03" },
  { id: "built-target", doc_type: "TARGETED_RESUME", filename: "Built resume.docx", created_at: "2027-01-04" },
  { id: "record", doc_type: "FITREP", filename: "report.pdf", created_at: "2027-01-05" },
];

describe("resumes in My Files, Saved", () => {
  it("shows added master and targeted resumes but not records or duplicate built files", () => {
    expect(savedResumeFiles(artifacts, documents).map((doc) => doc.id)).toEqual(["uploaded-master", "uploaded-target"]);
  });

  it("still shows a built file when its saved resume entry is missing", () => {
    expect(savedResumeFiles([], documents).map((doc) => doc.id)).toEqual(["uploaded-master", "uploaded-target", "draft-copy", "built-target"]);
  });
});

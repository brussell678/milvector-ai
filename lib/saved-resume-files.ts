// Resume files shown in My Files, Saved. A built resume already has a saved
// resume entry, so its file copy does not need a second entry.
export type SavedResumeArtifact = {
  id: string;
  artifact_type: string;
  rendered_document_id?: string | null;
};

export type SavedResumeDocument = {
  id: string;
  doc_type: string;
  filename: string;
  created_at: string;
};

export function savedResumeFiles(artifacts: SavedResumeArtifact[], documents: SavedResumeDocument[]): SavedResumeDocument[] {
  const rendered = new Set(artifacts.map((artifact) => artifact.rendered_document_id).filter(Boolean));
  const masterDrafts = new Set(
    artifacts.filter((artifact) => artifact.artifact_type === "master_resume").map((artifact) => artifact.id.slice(0, 8).toLowerCase())
  );

  return documents.filter((doc) => {
    if (doc.doc_type !== "MASTER_RESUME" && doc.doc_type !== "TARGETED_RESUME") return false;
    if (rendered.has(doc.id)) return false;
    const copy = /^master_resume_\d{4}-\d{2}-\d{2}_([0-9a-f]{8})\.txt$/i.exec(doc.filename);
    return !(copy && masterDrafts.has(copy[1].toLowerCase()));
  });
}

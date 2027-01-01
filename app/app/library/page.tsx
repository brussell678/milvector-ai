import Link from "next/link";
import { ArrowUpRight, Download } from "lucide-react";
import { FilesSegment } from "@/components/layout/files-segment";
import { supabaseServer } from "@/lib/supabase/server";
import { getLibraryLinkFallbacks, mergeLibraryLinks } from "@/lib/transition-data";
import { PageHeader } from "@/components/layout/page-header";
import { getPublicDocs } from "@/lib/public-docs";
import { topicForLink, topicHref } from "@/lib/knowledge/topics";
import { savedResumeFiles, type SavedResumeDocument } from "@/lib/saved-resume-files";

// My Files, Saved: what the member built, the forms and templates, and the
// links worth keeping. Uploads have their own tab; the Knowledge Base has the
// articles, so neither is repeated here.

type ResumeArtifact = {
  id: string;
  artifact_type: "master_bullets" | "master_resume" | "targeted_resume";
  title: string;
  created_at: string;
  rendered_document_id?: string | null;
};

type LibraryLink = {
  id: string;
  external_id?: string | null;
  title: string;
  description: string | null;
  category: string;
  url: string;
  source: string | null;
  review_status: "ready" | "needs_review";
  raw_reference?: string | null;
};

const ARTIFACT_LABEL: Record<ResumeArtifact["artifact_type"], string> = {
  master_bullets: "Master resume bullets",
  master_resume: "Master resume",
  targeted_resume: "Targeted resume",
};

function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  const kb = value / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

function sectionId(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export default async function LibraryPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [uploadsRes, resumeFilesRes, artifactRes, linksRes, publicDocs, linkFallbacks] = await Promise.all([
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("documents").select("id,doc_type,filename,created_at").eq("user_id", user.id).in("doc_type", ["MASTER_RESUME", "TARGETED_RESUME"]).order("created_at", { ascending: false }),
    supabase
      .from("resume_artifacts")
      .select("id,artifact_type,title,created_at,rendered_document_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("library_links")
      .select("id,external_id,title,description,category,url,source,review_status")
      .order("created_at", { ascending: false }),
    getPublicDocs(),
    getLibraryLinkFallbacks(),
  ]);

  const uploadCount = uploadsRes.count ?? 0;
  const resumeArtifacts = (artifactRes.data ?? []) as ResumeArtifact[];
  const resumeFiles = savedResumeFiles(resumeArtifacts, (resumeFilesRes.data ?? []) as SavedResumeDocument[]);
  const dbLinks = (linksRes.data ?? []) as LibraryLink[];
  const links = mergeLibraryLinks(dbLinks, linkFallbacks).filter((link) => link.url);
  const linkCategories = [...new Set(links.map((link) => link.category))].sort((a, b) => a.localeCompare(b));

  return (
    <main className="page-shell">
      <PageHeader title="My Files" line="What you built, plus the forms and links worth keeping." />

      <FilesSegment active="saved" />

      <section className="section-card scroll-mt-28" id="built">
        <h2 className="section-title">Resumes you built</h2>
        {resumeArtifacts.length === 0 && resumeFiles.length === 0 ? (
          <p className="section-description">
            Nothing yet. Resumes from the{" "}
            <Link href="/app/tools/fitrep-bullets" className="font-semibold text-[var(--accent)] underline underline-offset-2">
              Master Resume Builder
            </Link>{" "}
            and the{" "}
            <Link href="/app/tools/resume-targeter" className="font-semibold text-[var(--accent)] underline underline-offset-2">
              Targeted Resume Builder
            </Link>{" "}
            land here.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--line-soft)]">
            {resumeArtifacts.map((artifact) => (
              <li key={artifact.id} className="py-3">
                <p className="text-xs font-semibold text-[var(--accent)]">{ARTIFACT_LABEL[artifact.artifact_type] ?? "Resume"}</p>
                <p className="mt-0.5 break-words font-semibold">{artifact.title}</p>
                <p className="text-xs text-[var(--muted)]">{new Date(artifact.created_at).toLocaleDateString()}</p>
                <div className="mt-1 flex flex-wrap gap-x-5">
                  <a className="mv-quiet" href={`/api/resume-artifacts/${artifact.id}/download?format=docx`}>
                    <Download className="h-4 w-4" aria-hidden /> Word
                  </a>
                  <a className="mv-quiet" href={`/api/resume-artifacts/${artifact.id}/download`}>
                    Plain text
                  </a>
                  {artifact.rendered_document_id && (
                    <a className="mv-quiet" href={`/api/documents/${artifact.rendered_document_id}/download`}>
                      The file as saved
                    </a>
                  )}
                </div>
              </li>
            ))}
            {resumeFiles.map((doc) => (
              <li key={doc.id} className="py-3">
                <p className="text-xs font-semibold text-[var(--accent)]">{doc.doc_type === "MASTER_RESUME" ? "Master resume" : "Targeted resume"}</p>
                <p className="mt-0.5 break-words font-semibold">{doc.filename}</p>
                <p className="text-xs text-[var(--muted)]">{new Date(doc.created_at).toLocaleDateString()}</p>
                <a className="mv-quiet mt-1" href={`/api/documents/${doc.id}/download`}>
                  <Download className="h-4 w-4" aria-hidden /> Download
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-[var(--muted)]">
          {uploadCount === 0 ? "No uploads yet. " : `You have ${uploadCount} upload${uploadCount === 1 ? "" : "s"}. `}
          <Link href="/app/documents" className="font-semibold text-[var(--accent)] underline underline-offset-2">
            {uploadCount === 0 ? "Add your records" : "See them on Uploads"}
          </Link>
        </p>
      </section>

      <details className="section-card scroll-mt-28" id="public-documents">
        <summary className="mv-summary text-lg font-bold">
          Forms and templates <span className="text-sm font-semibold text-[var(--muted)]">({publicDocs.length})</span>
        </summary>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Retirement forms and ceremony templates, free to download. The{" "}
          <Link href={topicHref("request")} className="font-semibold text-[var(--accent)] underline underline-offset-2">
            Knowledge Base
          </Link>{" "}
          has them by topic, with what to know about each.
        </p>
        {publicDocs.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">No forms or templates found.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--line-soft)]">
            {publicDocs.map((file) => (
              <li key={file.name}>
                <a
                  href={`/api/public-docs/${encodeURIComponent(file.name)}`}
                  className="flex min-h-11 items-center justify-between gap-3 py-2 hover:text-[var(--accent)]"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="min-w-0">
                    <span className="block break-words font-medium">{file.name}</span>
                    <span className="block text-xs text-[var(--muted)]">{formatBytes(file.size)}</span>
                  </span>
                  <Download className="h-4 w-4 flex-none text-[var(--accent)]" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        )}
      </details>

      <details className="section-card scroll-mt-28" id="links">
        <summary className="mv-summary text-lg font-bold">
          Links <span className="text-sm font-semibold text-[var(--muted)]">({links.length})</span>
        </summary>
        <p className="mt-2 text-sm text-[var(--muted)]">Official sites and tools, by subject. Each opens in a new tab.</p>
        <div className="mt-2">
          {links.length === 0 && <p className="text-sm text-[var(--muted)]">No links yet.</p>}
          {linkCategories.map((category) => {
            const categoryLinks = links.filter((link) => link.category === category);
            const topic = topicForLink({ category });
            return (
              <details key={category} id={`links-${sectionId(category)}`} className="scroll-mt-28 border-t border-[var(--line-soft)]">
                <summary className="mv-summary font-semibold">
                  {category} <span className="text-xs text-[var(--muted)]">({categoryLinks.length})</span>
                </summary>
                <ul className="mb-3">
                  {categoryLinks.map((link) => (
                    <li key={link.id}>
                      <a
                        href={link.url}
                        className="flex min-h-11 items-center justify-between gap-3 py-1.5 hover:text-[var(--accent)]"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span className="min-w-0">
                          <span className="block break-words font-medium leading-snug">{link.title}</span>
                          <span className="block text-xs text-[var(--muted)]">{host(link.url)}</span>
                        </span>
                        <ArrowUpRight className="h-4 w-4 flex-none text-[var(--accent)]" aria-hidden />
                      </a>
                    </li>
                  ))}
                </ul>
                {topic && (
                  <Link href={topicHref(topic.id)} className="mv-quiet mb-2">
                    Read about this in the Knowledge Base: {topic.title}
                  </Link>
                )}
              </details>
            );
          })}
        </div>
      </details>
    </main>
  );
}

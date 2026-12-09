import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { toolVisible } from "@/lib/tools/preview";
import { toolGroups, toolLabels, type ChecksState, type ToolCard } from "@/lib/tools/registry";
import { PageHeader } from "@/components/layout/page-header";
import { SavedChatList } from "@/components/chat/saved-chats";
import { ACCOUNT_CHAT_TOOLS, isAccountChatTool, keptSince, RECENT_LIST, type ConversationSummary } from "@/lib/chat/conversations";

// ─── Types ────────────────────────────────────────────────────────────

type ArtifactRow = { artifact_type: string };
type RunRow = { tool_name: string; status: string; created_at: string };

// ─── Helpers ──────────────────────────────────────────────────────────

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

// ─── Sub-components ───────────────────────────────────────────────────

function ToolCardUI({ tool, checks }: { tool: ToolCard; checks: ChecksState }) {
  return (
    <article className="subtle-panel flex flex-col gap-3 p-5">
      <h3 className="font-bold text-base leading-tight">{tool.title}</h3>
      <p className="text-sm text-[var(--muted)] leading-relaxed">{tool.desc}</p>
      {tool.requirements?.length ? (
        <div className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-3">
          <p className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--muted)]">You&apos;ll need</p>
          <ul className="mt-2 space-y-1.5 text-sm text-[var(--muted)]">
            {tool.requirements.map((r) => {
              const met = r.check ? checks[r.check] : undefined;
              return (
                <li key={r.text} className="flex gap-2">
                  {met === undefined ? (
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden />
                  ) : met ? (
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-white" aria-label="Done">
                      ✓
                    </span>
                  ) : (
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--panel)]" aria-label="Not yet" />
                  )}
                  <span className={met ? "text-[var(--foreground)]" : undefined}>{r.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <Link href={tool.href} className="btn btn-primary text-sm">
          Open Tool
        </Link>
      </div>
    </article>
  );
}

function ToolGroup({
  kicker,
  title,
  description,
  tools,
  checks,
}: {
  kicker: string;
  title: string;
  description: string;
  tools: ToolCard[];
  checks: ChecksState;
}) {
  return (
    <section className="tool-section">
      <div>
        <p className="tool-kicker">{kicker}</p>
        <h2 className="section-title mt-1">{title}</h2>
        <p className="section-description">{description}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {tools.map((tool) => (
          <ToolCardUI key={tool.href} tool={tool} checks={checks} />
        ))}
      </div>
    </section>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────

export default async function ToolsPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [artifactsRes, recentRunsRes, docsRes, profileRes, uploadedMasterRes, chatsRes] = await Promise.all([
    supabase
      .from("resume_artifacts")
      .select("artifact_type")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("tool_runs")
      .select("tool_name, status, created_at")
      .eq("user_id", user.id)
      // One row per member action, not the internal calls inside it (see lib/usage-limit.ts)
      .is("input_json->>_step", null)
      // Chat follow-up questions are not tool runs (lib/chat/limit.ts)
      .is("input_json->>_chat", null)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("text_extracted", true)
      // A chat saved to My Files is not a record
      .neq("doc_type", "CHAT_TRANSCRIPT"),
    supabase.from("profiles").select("id, full_name, mos").eq("id", user.id).maybeSingle(),
    // An uploaded master resume counts the same as one MilVector built
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("doc_type", "MASTER_RESUME")
      .eq("text_extracted", true),
    // Chats saved on the account (migration 0050; none until it runs)
    supabase
      .from("tool_conversations")
      .select("id, tool, title, updated_at")
      .eq("user_id", user.id)
      .in("tool", [...ACCOUNT_CHAT_TOOLS])
      .gte("updated_at", keptSince())
      .order("updated_at", { ascending: false })
      .limit(RECENT_LIST),
  ]);
  const savedChats: ConversationSummary[] = (chatsRes.data ?? [])
    .filter((row) => isAccountChatTool(row.tool))
    .map((row) => ({ id: row.id, tool: row.tool, title: row.title, updatedAt: row.updated_at }));

  const artifacts: ArtifactRow[] = artifactsRes.data ?? [];
  const recentRuns: RunRow[] = recentRunsRes.data ?? [];
  const extractedDocCount = docsRes.count ?? 0;

  const uploadedMasterCount = uploadedMasterRes.count ?? 0;
  const masterResumeCount =
    artifacts.filter((a) => a.artifact_type === "master_resume" || a.artifact_type === "master_bullets").length +
    uploadedMasterCount;

  const hasSources = extractedDocCount > 0;
  const hasMasterResume = masterResumeCount > 0;
  const checks: ChecksState = {
    sources: hasSources,
    master: hasMasterResume,
    profile: !!profileRes.data,
  };

  return (
    <main className="page-shell">

      <PageHeader title="AI Tools" line="Every tool works from your own record. Build your master resume first; the rest build on it." actions={[{ href: "/app/tools/fitrep-bullets", label: "Build Master Resume" }, { href: "/app/documents", label: "Upload Records" }]} />

      <SavedChatList userId={user.id} initial={savedChats} />

      {/* ── Recent Activity ────────────────────────────────────────── */}
      {recentRuns.length > 0 && (
        <section className="tool-section">
          <div className="flex items-center justify-between gap-4">
            <p className="tool-kicker">RECENT ACTIVITY</p>
            <span className="text-xs text-[var(--muted)]">Last {recentRuns.length} runs</span>
          </div>
          <div className="grid gap-0.5">
            {recentRuns.map((run, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-4 rounded-lg px-3 py-2.5 transition-colors hover:bg-[var(--surface)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      run.status === "success" ? "bg-[var(--accent)]" : "bg-[#e85858]"
                    }`}
                    aria-hidden
                  />
                  <span className="truncate text-sm font-medium">
                    {toolLabels[run.tool_name] ?? run.tool_name}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span
                    className={`tool-badge ${
                      run.status === "success" ? "tool-badge-success" : "tool-badge-error"
                    }`}
                  >
                    {run.status === "success" ? "Done" : "Failed"}
                  </span>
                  <span className="text-xs text-[var(--muted)]">{relativeTime(run.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Tool groups ────────────────────────────────────────────── */}
      {toolGroups.map((group) => (
        <ToolGroup
          key={group.kicker}
          {...group}
          tools={group.tools.filter((tool) => toolVisible(tool, user.email))}
          checks={checks}
        />
      ))}
    </main>
  );
}

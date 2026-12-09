import Link from "next/link";
import type { ChecksState, ToolCard } from "@/lib/tools/registry";

// One career moment on the AI Tools page (lib/tools/registry.ts toolGroups).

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

export function ToolGroup({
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

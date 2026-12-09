import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { toolIcon } from "@/components/tools/tool-icons";
import type { ChecksState, Requirement, ToolCard, ToolGroupDef } from "@/lib/tools/registry";

// Every tool on the AI Tools page, by career moment (lib/tools/registry.ts),
// as compact rows: three columns on a wide screen, one list per moment on a
// phone. A row says what the tool needs only when the member is missing it;
// the tool's own page explains the rest.

const NEEDS: Record<NonNullable<Requirement["check"]>, string> = {
  sources: "Upload your records first",
  master: "Needs your master resume",
  profile: "Needs your profile",
};

function missing(tool: ToolCard, checks: ChecksState): string | null {
  const check = tool.requirements?.find((r) => r.check && !checks[r.check])?.check;
  return check ? NEEDS[check] : null;
}

export function ToolMoments({ groups, checks }: { groups: ToolGroupDef[]; checks: ChecksState }) {
  const shown = groups.filter((group) => group.tools.length > 0);
  return (
    <section id="all-tools" className="tool-moments scroll-mt-20" aria-labelledby="all-tools-title">
      <h2 id="all-tools-title" className="tool-moments-title">
        All tools
      </h2>
      <div className="tool-moments-grid">
        {shown.map((group) => (
          <div key={group.kicker} className="tool-moment">
            <div className="tool-moment-head">
              <p className="tool-kicker">{group.kicker}</p>
              <h3 className="tool-moment-name">{group.title}</h3>
            </div>
            <ul className="tool-rows">
              {group.tools.map((tool) => {
                const Icon = toolIcon(tool.href);
                const need = missing(tool, checks);
                return (
                  <li key={tool.href}>
                    <Link href={tool.href} className="tool-row">
                      <span className="tool-row-icon" aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <span className="tool-row-text">
                        <span className="tool-row-name">{tool.title}</span>
                        <span className="tool-row-blurb">{tool.blurb}</span>
                        {need ? <span className="tool-row-need">{need}</span> : null}
                      </span>
                      <ChevronRight size={16} className="tool-row-go" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

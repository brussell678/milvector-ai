import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { toolIcon } from "@/components/tools/tool-icons";
import type { ToolPick } from "@/lib/tools/picks";

// Home and the AI Tools page show the same picks (lib/tools/member-plan.ts);
// each page names the section and where "All tools" goes.
export function ToolPicks({ picks, toolCount, title = "AI tools for where you are", allHref = "/app/tools" }: { picks: ToolPick[]; toolCount: number; title?: string; allHref?: string }) {
  if (!picks.length) return null;
  return (
    <section aria-labelledby="home-picks-title" className="home-picks">
      <div className="home-section-head">
        <h2 id="home-picks-title" className="home-h2">
          <Sparkles size={18} className="home-sparkle" aria-hidden />
          {title}
          <span className="home-h2-note">Picked from your plan; they change as your date gets closer.</span>
        </h2>
        <Link href={allHref} className="home-more-link">
          All {toolCount} tools
        </Link>
      </div>
      <div className="home-pick-grid">
        {picks.map((pick) => {
          const Icon = toolIcon(pick.href);
          return (
            <Link key={pick.href} href={pick.href} className="home-card home-pick">
              <span className="home-pick-icon" aria-hidden>
                <Icon size={20} />
              </span>
              <span className="home-pick-text">
                <span className="home-pick-title">{pick.title}</span>
                <span className="home-pick-reason">{pick.reason}</span>
              </span>
              <ArrowRight size={18} className="home-pick-arrow" aria-hidden />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

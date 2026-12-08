import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Compass,
  Crosshair,
  FileText,
  HeartHandshake,
  IdCard,
  MessagesSquare,
  PartyPopper,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { ToolPick } from "@/lib/tools/picks";

const ICONS: Record<string, LucideIcon> = {
  "/app/tools/mos-translator": Compass,
  "/app/tools/fitrep-bullets": FileText,
  "/app/tools/resume-targeter": Crosshair,
  "/app/tools/jd-decoder": ScanSearch,
  "/app/tools/linkedin-builder": UserRound,
  "/app/tools/interview-strategist": MessagesSquare,
  "/app/tools/va-rating-navigator": ShieldCheck,
  "/app/tools/retirement-calculator": Calculator,
  "/app/tools/sbp-advisor": HeartHandshake,
  "/app/tools/retirement-invitation": PartyPopper,
  "/app/tools/business-card": IdCard,
};

export function ToolPicks({ picks, toolCount }: { picks: ToolPick[]; toolCount: number }) {
  if (!picks.length) return null;
  return (
    <section aria-labelledby="home-picks-title" className="home-picks">
      <div className="home-section-head">
        <h2 id="home-picks-title" className="home-h2">
          <Sparkles size={18} className="home-sparkle" aria-hidden />
          AI tools for where you are
          <span className="home-h2-note">Picked from your plan; they change as your date gets closer.</span>
        </h2>
        <Link href="/app/tools" className="home-more-link">
          All {toolCount} tools
        </Link>
      </div>
      <div className="home-pick-grid">
        {picks.map((pick) => {
          const Icon = ICONS[pick.href] ?? Sparkles;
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

import { Calculator, Compass, Crosshair, FileSignature, FileText, HeartHandshake, IdCard, MessagesSquare, PartyPopper, ScanSearch, ShieldCheck, Sparkles, UserRound, type LucideIcon } from "lucide-react";

// One icon per tool, shared by the start picks and the full list.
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
  "/app/tools/appendix-j": FileSignature,
};

export const toolIcon = (href: string): LucideIcon => ICONS[href] ?? Sparkles;

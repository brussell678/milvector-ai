import Link from "next/link";
import { RetirementCalculator } from "@/components/retirement-calculator";
import { RetirementPayRules } from "@/components/retirement-calculator-page";
import { PageHeader } from "@/components/layout/page-header";
import { parseCalculatorStart } from "@/lib/retirement/calculator-start";

// The calculator inside the workspace, so a signed-in member keeps the
// workspace menus and is never offered an account they already have. The
// public page at /retirement-calculator serves visitors and search. Another
// tool can open it on a grade, date and service (see calculator-start.ts).
export default async function WorkspaceRetirementCalculatorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const start = parseCalculatorStart(await searchParams);
  return (
    <main className="page-shell">
      <PageHeader title="Retirement Pay Calculator" line="Know your real monthly income before you retire." />
      <RetirementCalculator start={start} />
      <RetirementPayRules
        actions={
          <>
            <Link href="/app/tools/sbp-advisor" className="btn btn-primary">
              Compare your SBP options
            </Link>
            <Link href="/app/tools/appendix-j" className="btn btn-secondary">
              Request your retirement date
            </Link>
            <Link href="/app/tools/va-rating-navigator" className="btn btn-secondary">
              Estimate your VA rating
            </Link>
            <Link href="/app/tools" className="btn btn-secondary">
              Back to Tools
            </Link>
          </>
        }
      />
    </main>
  );
}

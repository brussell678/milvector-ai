import { PageHeader } from "@/components/layout/page-header";
import { DonateOptions, DonateWhy } from "@/components/donate-options";

// Donate in the workspace: the ways to give first, then why it matters.
export default function AppDonatePage() {
  return (
    <main className="page-shell">
      <PageHeader title="Donate" line="Help keep MilVector free, useful, and built around trust." />
      <DonateOptions />
      <DonateWhy />
    </main>
  );
}

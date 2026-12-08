import { FeedbackForm } from "@/components/feedback-form";
import { PageHeader } from "@/components/layout/page-header";

export default function AppFeedbackPage() {
  return (
    <main className="page-shell">
      <PageHeader title="Support" line="Report issues, request features, and track every case to resolution." />

      <FeedbackForm />
    </main>
  );
}

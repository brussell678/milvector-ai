import { MessageBoard } from "@/components/message-board";
import { PageHeader } from "@/components/layout/page-header";

export default function AppMessageBoardPage() {
  return (
    <main className="page-shell">
      <PageHeader title="Community" line="Ask questions, share what worked, help the next Marine." />
      <MessageBoard />
    </main>
  );
}

import { supabaseServer } from "@/lib/supabase/server";
import { KnowledgeBaseSections } from "@/components/knowledge-base-sections";
import { PageHeader } from "@/components/layout/page-header";
import { loadKnowledge } from "@/lib/knowledge/load";

export default async function AppKnowledgeBasePage() {
  const supabase = await supabaseServer();
  const topics = await loadKnowledge(supabase);

  return (
    <main className="page-shell">
      <PageHeader title="Knowledge Base" line="What to know, by topic, with the tools, plan steps, links and forms for each." />

      <KnowledgeBaseSections topics={topics} />
    </main>
  );
}

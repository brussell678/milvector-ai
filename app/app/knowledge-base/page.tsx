import { supabaseServer } from "@/lib/supabase/server";
import { KnowledgeBaseSections } from "@/components/knowledge-base-sections";
import { PageHeader } from "@/components/layout/page-header";

type Article = {
  id: string;
  title: string;
  category: string;
  content: string;
};

export default async function AppKnowledgeBasePage() {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("knowledge_articles")
    .select("id,title,category,content")
    .order("created_at", { ascending: false });

  const articles = (data ?? []) as Article[];

  return (
    <main className="page-shell">
      <PageHeader title="Knowledge Base" line="Transition guidance, organized like a field manual." />

      <KnowledgeBaseSections articles={articles} />
    </main>
  );
}

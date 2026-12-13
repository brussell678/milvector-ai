import { permanentRedirect } from "next/navigation";

// The public Resource Library was retired on 2026-12-12: the Knowledge Base
// lists the same links and forms by topic, with what to know about each.
// Old links and search results land there.
export default function LibraryPage() {
  permanentRedirect("/knowledge-base");
}

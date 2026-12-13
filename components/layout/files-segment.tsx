import Link from "next/link";

// The switch between the two views of My Files: what you uploaded, and what
// you saved or MilVector built. Drawn as a switch (.mv-segment), never as a
// solid green button.
export function FilesSegment({ active }: { active: "uploads" | "saved" }) {
  return (
    <nav className="mv-segment" aria-label="My Files views">
      <Link href="/app/documents" aria-current={active === "uploads" ? "page" : undefined}>
        Uploads
      </Link>
      <Link href="/app/library" aria-current={active === "saved" ? "page" : undefined}>
        Saved
      </Link>
    </nav>
  );
}

import Link from "next/link";

// Home's right column: what the member has on file, and the board's latest.

export function RecordCard({
  evalLabel,
  evalCount,
  masterUpdated,
  certifications,
}: {
  evalLabel: string;
  evalCount: number;
  masterUpdated: string | null;
  certifications: number;
}) {
  return (
    <section aria-labelledby="home-record-title" className="home-card home-side">
      <h2 id="home-record-title" className="home-h3">
        Your record so far
      </h2>
      <dl className="home-record">
        <div>
          <dt>{evalLabel} on file</dt>
          <dd className="home-num">{evalCount}</dd>
        </div>
        <div>
          <dt>Master resume</dt>
          <dd>{masterUpdated ? `Updated ${masterUpdated}` : "Not yet"}</dd>
        </div>
        <div>
          <dt>Certifications</dt>
          <dd className="home-num">{certifications}</dd>
        </div>
      </dl>
      <Link href="/app/documents" className="home-more-link">
        Open My Files
      </Link>
    </section>
  );
}

export type CommunityThread = { id: string; title: string; meta: string };

export function CommunityCard({ threads }: { threads: CommunityThread[] }) {
  return (
    <section aria-labelledby="home-community-title" className="home-card home-side">
      <h2 id="home-community-title" className="home-h3">
        From the community
      </h2>
      {threads.length ? (
        threads.map((thread) => (
          <Link key={thread.id} href={`/app/message-board#thread-${thread.id}`} className="home-thread">
            <span className="home-thread-title">{thread.title}</span>
            <span className="home-thread-meta">{thread.meta}</span>
          </Link>
        ))
      ) : (
        <p className="home-thread-meta">No threads yet. Ask the first question.</p>
      )}
      <Link href="/app/message-board" className="home-more-link">
        Open Community
      </Link>
    </section>
  );
}

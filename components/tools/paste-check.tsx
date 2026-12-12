// Shared by the Targeted Resume Builder chat: the label of each line's check,
// and the size check under a pasted resume or posting. (Moved from the classic
// builder when AI Tools Phase 7 retired it.)

export const LEVEL: Record<string, { label: string; badge: string }> = {
  pass: { label: "Pass", badge: "tool-badge-success" },
  warn: { label: "Fixed", badge: "tool-badge-warn" },
  fail: { label: "Needs you", badge: "tool-badge-error" },
};

/**
 * What the box holds, so a member can tell the whole paste went in: its size,
 * and its last words to compare with the end of what they copied.
 */
export function PasteCheck({ id, text, limit, what }: { id: string; text: string; limit: number; what: string }) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const words = trimmed.split(/\s+/).length;
  const over = trimmed.length - limit;
  const tail = trimmed.replace(/\s+/g, " ").slice(-70);
  return (
    <p id={id} className="text-xs text-[var(--muted)]" aria-live="polite">
      {trimmed.length.toLocaleString("en-US")} characters, about {words.toLocaleString("en-US")} words.{" "}
      {over > 0 ? (
        <span className="tool-text-error font-semibold">
          That is {over.toLocaleString("en-US")} over the {limit.toLocaleString("en-US")} limit for {what}. Cut the benefits and company boilerplate and keep the duties and requirements.
        </span>
      ) : (
        <>
          Ends with: <span className="text-[var(--foreground)]">{trimmed.length > 70 ? "..." : ""}{tail}</span>
        </>
      )}
    </p>
  );
}

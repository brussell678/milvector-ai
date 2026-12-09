"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

// The end of a chat saved on the account (docs/AI_TOOLS_PRD.md 3b): where it
// is kept, and the way to delete it, right where the conversation stops.
export function ChatKept({ onDelete }: { onDelete: () => Promise<boolean> }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm("Delete this chat? It is removed from your account and this device, and cannot be brought back.")) return;
    setDeleting(true);
    setError(null);
    const ok = await onDelete();
    setDeleting(false);
    if (!ok) setError("That chat was not deleted. Check your connection and try again.");
  }

  return (
    <div className="chat-kept">
      <p>Saved to your account for 90 days after you last use it.</p>
      <button type="button" className="chat-kept-delete" onClick={() => void remove()} disabled={deleting}>
        <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
        {deleting ? "Deleting" : "Delete this chat"}
      </button>
      {error ? (
        <p role="alert" className="chat-kept-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

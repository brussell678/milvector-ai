"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { MESSAGE_BOARD_LINK_OPTIONS, MESSAGE_BOARD_REPORT_REASONS } from "@/lib/message-board";

type BoardPost = {
  id: string;
  userId: string;
  parentPostId: string | null;
  title: string | null;
  body: string;
  authorLabel: string;
  createdAt: string;
  editedAt: string | null;
  lastActivityAt: string | null;
  status: "active" | "hidden" | "removed";
  isPinned: boolean;
  isLocked: boolean;
  linkedToolSlug: string | null;
  linkedResourceType: string | null;
  linkedResourcePath: string | null;
  linkedResourceLabel: string | null;
  score: number;
  userVote: number;
};

type Thread = BoardPost & { replies: BoardPost[] };
type BoardNotification = {
  id: string;
  postId: string;
  type: "thread_reply" | "followed_thread_reply";
  message: string;
  readAt: string | null;
  createdAt: string;
};
type StatusState = { kind: "success" | "error" | "info"; message: string } | null;
type SortMode = "top" | "new" | "active";
type FilterMode = "all" | "my_posts" | "unanswered" | "pinned" | "locked";
type ReportReason = (typeof MESSAGE_BOARD_REPORT_REASONS)[number];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function buildThreads(posts: BoardPost[]) {
  const repliesByParent = new Map<string, BoardPost[]>();
  for (const post of posts) {
    if (!post.parentPostId) continue;
    const replies = repliesByParent.get(post.parentPostId) ?? [];
    replies.push(post);
    repliesByParent.set(post.parentPostId, replies);
  }

  return posts
    .filter((post) => !post.parentPostId)
    .map((post) => ({
      ...post,
      replies: (repliesByParent.get(post.id) ?? []).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    }));
}

async function requestJson(url: string, init?: RequestInit) {
  try {
    const res = await fetch(url, init);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false as const, error: data.error ?? "Request failed.", data: null };
    return { ok: true as const, data };
  } catch {
    return { ok: false as const, error: "Network request failed. Please try again.", data: null };
  }
}

export function MessageBoard() {
  const [posts, setPosts] = useState<BoardPost[]>([]);
  const [notifications, setNotifications] = useState<BoardNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<StatusState>(null);
  const [posting, setPosting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [votingPostId, setVotingPostId] = useState<string | null>(null);
  const [adminBusyId, setAdminBusyId] = useState<string | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  const [canPost, setCanPost] = useState(false);
  const [requiresSavedProfile, setRequiresSavedProfile] = useState(true);
  const [postingBlocked, setPostingBlocked] = useState(false);
  const [postingBlockReason, setPostingBlockReason] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>("top");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>(MESSAGE_BOARD_REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [reporting, setReporting] = useState(false);
  const [seedingStarters, setSeedingStarters] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);

  async function loadBoard() {
    setLoading(true);
    const result = await requestJson("/api/message-board", { cache: "no-store" });
    if (!result.ok) {
      setStatus({ kind: "error", message: result.error });
      setLoading(false);
      return;
    }
    setPosts((result.data.posts ?? []) as BoardPost[]);
    setCanPost(Boolean(result.data.canPost));
    setRequiresSavedProfile(Boolean(result.data.requiresSavedProfile));
    setPostingBlocked(Boolean(result.data.postingBlocked));
    setPostingBlockReason((result.data.postingBlockReason as string | null) ?? null);
    setIsAdmin(Boolean(result.data.isAdmin));
    setCurrentUserId((result.data.currentUserId as string | null) ?? null);
    setLoading(false);
  }

  // Activity shows only once there is some, so it needs no loading state.
  async function loadNotifications() {
    const result = await requestJson("/api/message-board/notifications", { cache: "no-store" });
    if (!result.ok) return;
    setNotifications((result.data.notifications ?? []) as BoardNotification[]);
  }

  useEffect(() => {
    // Fetch on mount; loadBoard sets its loading flag first by design.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadBoard();
    void loadNotifications();
  }, []);

  const unreadNotifications = notifications.filter((item) => !item.readAt);

  const threads = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const built = buildThreads(posts);
    const filtered = built.filter((thread) => {
      if (filterMode === "my_posts" && currentUserId) {
        const matchesMine = thread.userId === currentUserId || thread.replies.some((reply) => reply.userId === currentUserId);
        if (!matchesMine) return false;
      }
      if (filterMode === "unanswered" && thread.replies.length > 0) return false;
      if (filterMode === "pinned" && !thread.isPinned) return false;
      if (filterMode === "locked" && !thread.isLocked) return false;

      if (!normalizedQuery) return true;

      const haystacks = [
        thread.title ?? "",
        thread.body,
        thread.authorLabel,
        thread.linkedResourceLabel ?? "",
        ...thread.replies.flatMap((reply) => [reply.body, reply.authorLabel]),
      ].join("\n").toLowerCase();

      return haystacks.includes(normalizedQuery);
    });

    return filtered.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (sortMode === "new") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortMode === "active") return new Date(b.lastActivityAt ?? b.createdAt).getTime() - new Date(a.lastActivityAt ?? a.createdAt).getTime();
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [posts, searchQuery, filterMode, sortMode, currentUserId]);

  async function submitPost(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canPost) {
      setStatus({ kind: "error", message: "Save your MilVector profile before posting on the message board." });
      return;
    }
    setPosting(true);
    setStatus({ kind: "info", message: "Posting your message..." });
    // React clears currentTarget once the handler awaits, so keep the form.
    const formElement = e.currentTarget;
    try {
      const form = new FormData(formElement);
      const result = await requestJson("/api/message-board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.get("title")?.toString() ?? "",
          body: form.get("body")?.toString() ?? "",
          linkKey: form.get("linkKey")?.toString() || null,
        }),
      });
      if (!result.ok) {
        setStatus({ kind: "error", message: result.error ?? "Unable to create post." });
        return;
      }
      formElement.reset();
      setComposeOpen(false);
      setStatus({ kind: "success", message: "Your message has been posted." });
      await Promise.all([loadBoard(), loadNotifications()]);
    } finally {
      setPosting(false);
    }
  }

  async function submitReply(postId: string) {
    if (!canPost) {
      setStatus({ kind: "error", message: "Save your MilVector profile before replying on the message board." });
      return;
    }
    const body = replyDrafts[postId]?.trim() ?? "";
    if (!body) {
      setStatus({ kind: "error", message: "Reply text cannot be empty." });
      return;
    }
    setPosting(true);
    setStatus({ kind: "info", message: "Posting your reply..." });
    try {
      const result = await requestJson("/api/message-board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parentPostId: postId, body }),
      });
      if (!result.ok) {
        setStatus({ kind: "error", message: result.error ?? "Unable to add reply." });
        return;
      }
      setReplyDrafts((current) => ({ ...current, [postId]: "" }));
      setReplyingTo(null);
      setExpandedReplies((current) => ({ ...current, [postId]: true }));
      setStatus({ kind: "success", message: "Your reply has been posted." });
      await Promise.all([loadBoard(), loadNotifications()]);
    } finally {
      setPosting(false);
    }
  }

  async function castVote(postId: string, value: 1 | -1) {
    setVotingPostId(postId);
    setStatus(null);
    try {
      const result = await requestJson("/api/message-board/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, value }),
      });
      if (!result.ok) {
        setStatus({ kind: "error", message: result.error ?? "Unable to record vote." });
        return;
      }
      await loadBoard();
    } finally {
      setVotingPostId(null);
    }
  }

  async function moderatePost(postId: string, updates: Record<string, unknown>, successMessage: string) {
    setAdminBusyId(postId);
    setStatus(null);
    try {
      const result = await requestJson(`/api/message-board/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (!result.ok) {
        setStatus({ kind: "error", message: result.error ?? "Unable to update thread." });
        return;
      }
      setStatus({ kind: "success", message: successMessage });
      await loadBoard();
    } finally {
      setAdminBusyId(null);
    }
  }

  function beginEdit(post: BoardPost) {
    setEditingPostId(post.id);
    setEditTitle(post.title ?? "");
    setEditBody(post.body);
  }

  async function saveEdit(post: BoardPost) {
    const payload: Record<string, unknown> = { body: editBody };
    if (!post.parentPostId) payload.title = editTitle;
    const result = await requestJson(`/api/message-board/${post.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!result.ok) {
      setStatus({ kind: "error", message: result.error ?? "Unable to save changes." });
      return;
    }
    setEditingPostId(null);
    setStatus({ kind: "success", message: "Post updated." });
    await loadBoard();
  }

  async function deleteOwnPost(post: BoardPost) {
    const confirmed = window.confirm("Delete this post or reply? This cannot be undone.");
    if (!confirmed) return;
    const result = await requestJson(`/api/message-board/${post.id}`, { method: "DELETE" });
    if (!result.ok) {
      setStatus({ kind: "error", message: result.error ?? "Unable to delete post." });
      return;
    }
    setStatus({ kind: "success", message: "Post deleted." });
    await Promise.all([loadBoard(), loadNotifications()]);
  }

  async function submitReport(post: BoardPost) {
    setReporting(true);
    const result = await requestJson("/api/message-board/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        postId: post.id,
        reason: reportReason,
        details: reportDetails.trim() || null,
      }),
    });
    if (!result.ok) {
      setStatus({ kind: "error", message: result.error ?? "Unable to submit report." });
      setReporting(false);
      return;
    }
    setStatus({ kind: "success", message: "Report submitted for admin review." });
    setReporting(false);
    setReportingPostId(null);
    setReportDetails("");
    setReportReason(MESSAGE_BOARD_REPORT_REASONS[0]);
  }

  async function markNotificationsRead(ids?: string[]) {
    const result = await requestJson("/api/message-board/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    if (!result.ok) {
      setStatus({ kind: "error", message: result.error ?? "Unable to update notifications." });
      return;
    }
    await loadNotifications();
  }

  async function seedStarterThreads() {
    setSeedingStarters(true);
    const result = await requestJson("/api/message-board/starter-threads", { method: "POST" });
    if (!result.ok) {
      setStatus({ kind: "error", message: result.error ?? "Unable to seed starter threads." });
      setSeedingStarters(false);
      return;
    }
    const created = Number(result.data.created ?? 0);
    setStatus({
      kind: "success",
      message: created > 0 ? `Starter threads created: ${created}.` : "Starter threads were already in place.",
    });
    setSeedingStarters(false);
    await loadBoard();
  }

  function statusBadge(post: BoardPost) {
    const labels = [];
    if (post.isPinned) labels.push("Pinned");
    if (post.isLocked) labels.push("Locked");
    if (post.status !== "active") labels.push(post.status === "hidden" ? "Hidden" : "Removed");
    return labels;
  }

  function canManageOwn(post: BoardPost, thread: Thread) {
    return currentUserId === post.userId && !thread.isLocked;
  }

  function visibleReplies(thread: Thread) {
    if (expandedReplies[thread.id] || thread.replies.length <= 1) return thread.replies;
    return [thread.replies[thread.replies.length - 1]];
  }

  function renderLinkedReference(post: BoardPost) {
    if (!post.linkedResourcePath || !post.linkedResourceLabel) return null;
    return (
      <div className="mt-4 rounded-md border border-[var(--line)] bg-[var(--surface)] p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">Linked Resource</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="text-sm text-[var(--muted)]">{post.linkedResourceLabel}</span>
          <Link href={post.linkedResourcePath} className="btn btn-secondary text-sm">
            Open Resource
          </Link>
        </div>
      </div>
    );
  }

  // Nothing is said about posting until the board has loaded.
  const blockedLine = loading
    ? null
    : postingBlocked
    ? postingBlockReason?.trim() || "Your account is blocked from posting on the board."
    : requiresSavedProfile && !canPost
      ? "Save your profile once before you post or reply, so everyone on the board is a real member."
      : null;

  return (
    <div className="space-y-4">
      {notifications.length > 0 ? (
        <section className="panel p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-3">
            <h2 className="text-lg font-bold">Your activity</h2>
            {unreadNotifications.length > 0 ? (
              <button type="button" className="mv-quiet" onClick={() => void markNotificationsRead()}>
                Mark all read
              </button>
            ) : null}
          </div>
          <ul className="mt-1 divide-y divide-[var(--line-soft)]">
            {notifications.map((notification) => (
              <li key={notification.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
                <Link href={`/app/message-board#thread-${notification.postId}`} className="min-w-0 py-1 text-sm hover:text-[var(--accent)]">
                  <span className={notification.readAt ? "" : "font-semibold"}>{notification.message}</span>
                  <span className="block text-xs text-[var(--muted)]">{formatDate(notification.createdAt)}</span>
                </Link>
                {!notification.readAt ? (
                  <button type="button" className="mv-quiet text-xs" onClick={() => void markNotificationsRead([notification.id])}>
                    Mark read
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="panel grid gap-3 p-5">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Search the board</span>
          <input className="input" type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Posts, replies, authors or linked tools" />
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div role="group" aria-label="Sort" className="mv-segment min-w-0 sm:flex-1">
            {(["top", "new", "active"] as const).map((mode) => (
              <button key={mode} type="button" aria-pressed={sortMode === mode} onClick={() => setSortMode(mode)}>
                {mode === "top" ? "Top" : mode === "new" ? "New" : "Active"}
              </button>
            ))}
          </div>
          <label className="block space-y-1 sm:min-w-48">
            <span className="text-sm font-medium">Show</span>
            <select className="input" value={filterMode} onChange={(e) => setFilterMode(e.target.value as FilterMode)}>
              <option value="all">All posts</option>
              <option value="my_posts">My posts</option>
              <option value="unanswered">Unanswered</option>
              <option value="pinned">Pinned</option>
              <option value="locked">Locked</option>
            </select>
          </label>
        </div>
      </section>

      {blockedLine ? (
        <p className="panel p-4 text-sm text-[var(--muted)]">
          {blockedLine}{" "}
          {!postingBlocked ? (
            <Link href="/app/profile" className="font-semibold text-[var(--accent)] underline underline-offset-2">
              Open Profile
            </Link>
          ) : null}
        </p>
      ) : composeOpen ? (
        <form className="panel grid gap-3 p-5" onSubmit={submitPost}>
          <div className="flex flex-wrap items-start justify-between gap-x-3">
            <h2 className="text-lg font-bold">Start a discussion</h2>
            <button type="button" className="mv-quiet" onClick={() => setComposeOpen(false)}>
              Cancel
            </button>
          </div>
          <label className="block space-y-1">
            <span className="text-sm font-medium">Title</span>
            <input name="title" className="input" required minLength={3} maxLength={140} disabled={posting} autoFocus />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">What should the community know or weigh in on?</span>
            <textarea name="body" className="input min-h-32" required minLength={3} maxLength={4000} disabled={posting} />
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">Link a MilVector tool or page <span className="font-normal text-[var(--muted)]">(optional)</span></span>
            <select name="linkKey" className="input" defaultValue="" disabled={posting}>
              <option value="">None</option>
              {MESSAGE_BOARD_LINK_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <div>
            <button className="btn btn-primary" type="submit" disabled={posting}>
              {posting ? "Posting..." : "Post to the board"}
            </button>
          </div>
        </form>
      ) : (
        <div>
          <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={() => setComposeOpen(true)}>
            Start a discussion
          </button>
        </div>
      )}

      {status ? <div className={`alert-base ${status.kind === "error" ? "alert-error" : status.kind === "info" ? "alert-info" : "alert-success"}`} aria-live="polite">{status.message}</div> : null}

      <section className="space-y-4">
        {loading ? (
          <div className="panel p-6 text-sm text-[var(--muted)]">Loading board...</div>
        ) : threads.length === 0 ? (
          <div className="panel p-6">
            <h2 className="text-base font-bold">No posts here yet.</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">Try another search or Show choice, or start a discussion.</p>
          </div>
        ) : (
          threads.map((thread) => (
            <article key={thread.id} id={`thread-${thread.id}`} className="panel p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 flex-1">
                  {editingPostId === thread.id ? (
                    <div className="space-y-3">
                      <input className="input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} minLength={3} maxLength={140} />
                      <textarea className="input min-h-32" value={editBody} onChange={(e) => setEditBody(e.target.value)} minLength={3} maxLength={4000} />
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className="btn btn-primary text-sm" onClick={() => void saveEdit(thread)}>Save changes</button>
                        <button type="button" className="btn btn-secondary text-sm" onClick={() => setEditingPostId(null)}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold">{thread.title}</h3>
                        {statusBadge(thread).map((label) => (
                          <span key={`${thread.id}-${label}`} className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                            {label}
                          </span>
                        ))}
                        <span className="rounded-full bg-[var(--background)] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                          {thread.replies.length} repl{thread.replies.length === 1 ? "y" : "ies"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[var(--muted)]">
                        {thread.authorLabel} | {formatDate(thread.createdAt)}{thread.editedAt ? ` | edited ${formatDate(thread.editedAt)}` : ""} | active {formatDate(thread.lastActivityAt ?? thread.createdAt)}
                      </p>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{thread.body}</p>
                      {renderLinkedReference(thread)}
                    </>
                  )}
                </div>

                <div className="flex min-w-32 items-center gap-2 md:flex-col md:items-stretch">
                  <button type="button" className="btn btn-secondary aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent)]" aria-pressed={thread.userVote === 1} onClick={() => castVote(thread.id, 1)} disabled={votingPostId === thread.id || thread.status !== "active"}>
                    Upvote
                  </button>
                  <div className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-center text-sm font-semibold">Score {thread.score}</div>
                  <button type="button" className="btn btn-secondary aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent)]" aria-pressed={thread.userVote === -1} onClick={() => castVote(thread.id, -1)} disabled={votingPostId === thread.id || thread.status !== "active"}>
                    Downvote
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" className="btn btn-secondary" disabled={!canPost || thread.isLocked || thread.status !== "active"} onClick={() => setReplyingTo((current) => current === thread.id ? null : thread.id)}>
                  {replyingTo === thread.id ? "Cancel reply" : `Reply${thread.replies.length ? ` (${thread.replies.length})` : ""}`}
                </button>
                {thread.replies.length > 1 ? (
                  <button type="button" className="btn btn-secondary text-sm" onClick={() => setExpandedReplies((current) => ({ ...current, [thread.id]: !current[thread.id] }))}>
                    {expandedReplies[thread.id] ? "Hide replies" : `Show all replies (${thread.replies.length})`}
                  </button>
                ) : null}
                {canManageOwn(thread, thread) && editingPostId !== thread.id ? (
                  <>
                    <button type="button" className="btn btn-secondary text-sm" onClick={() => beginEdit(thread)}>Edit</button>
                    <button type="button" className="btn btn-secondary text-sm" onClick={() => void deleteOwnPost(thread)}>Delete</button>
                  </>
                ) : null}
                {currentUserId && currentUserId !== thread.userId ? (
                  <button type="button" className="btn btn-secondary text-sm" onClick={() => setReportingPostId((current) => current === thread.id ? null : thread.id)}>
                    {reportingPostId === thread.id ? "Cancel Report" : "Report"}
                  </button>
                ) : null}
                {isAdmin ? (
                  <>
                    <button type="button" className="btn btn-secondary text-sm" disabled={adminBusyId === thread.id} onClick={() => void moderatePost(thread.id, { isPinned: !thread.isPinned }, thread.isPinned ? "Thread unpinned." : "Thread pinned.")}>
                      {thread.isPinned ? "Unpin" : "Pin"}
                    </button>
                    <button type="button" className="btn btn-secondary text-sm" disabled={adminBusyId === thread.id} onClick={() => void moderatePost(thread.id, { isLocked: !thread.isLocked }, thread.isLocked ? "Thread unlocked." : "Thread locked.")}>
                      {thread.isLocked ? "Unlock" : "Lock"}
                    </button>
                    <button type="button" className="btn btn-secondary text-sm" disabled={adminBusyId === thread.id} onClick={() => void moderatePost(thread.id, { status: thread.status === "active" ? "hidden" : "active" }, thread.status === "active" ? "Thread hidden." : "Thread restored.")}>
                      {thread.status === "active" ? "Hide" : "Restore"}
                    </button>
                  </>
                ) : null}
              </div>

              {reportingPostId === thread.id ? (
                <div className="mt-4 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4">
                  <div className="grid gap-3 md:grid-cols-[220px,1fr]">
                    <label className="space-y-1">
                      <span className="text-sm font-medium">Reason</span>
                      <select className="input" value={reportReason} onChange={(e) => setReportReason(e.target.value as ReportReason)}>
                        {MESSAGE_BOARD_REPORT_REASONS.map((reason) => (
                          <option key={reason} value={reason}>
                            {reason}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-sm font-medium">Details</span>
                      <textarea className="input min-h-24" value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="Optional context for admin review" maxLength={1000} />
                    </label>
                  </div>
                  <div className="mt-3">
                    <button type="button" className="btn btn-primary text-sm" disabled={reporting} onClick={() => void submitReport(thread)}>
                      {reporting ? "Submitting..." : "Send report"}
                    </button>
                  </div>
                </div>
              ) : null}

              {replyingTo === thread.id ? (
                <div className="mt-4 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4">
                  <textarea className="input min-h-24" placeholder="Add your reply" value={replyDrafts[thread.id] ?? ""} onChange={(e) => setReplyDrafts((current) => ({ ...current, [thread.id]: e.target.value }))} maxLength={4000} />
                  <div className="mt-3">
                    <button type="button" className="btn btn-primary" onClick={() => submitReply(thread.id)} disabled={posting || !canPost}>
                      {posting ? "Posting..." : "Submit Reply"}
                    </button>
                  </div>
                </div>
              ) : null}

              {thread.replies.length > 0 ? (
                <div className="mt-4 space-y-3 border-t border-[var(--line)] pt-4">
                  {visibleReplies(thread).map((reply) => (
                    <div key={reply.id} className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-4">
                      {editingPostId === reply.id ? (
                        <div className="space-y-3">
                          <textarea className="input min-h-24" value={editBody} onChange={(e) => setEditBody(e.target.value)} minLength={3} maxLength={4000} />
                          <div className="flex flex-wrap gap-2">
                            <button type="button" className="btn btn-primary text-sm" onClick={() => void saveEdit(reply)}>Save changes</button>
                            <button type="button" className="btn btn-secondary text-sm" onClick={() => setEditingPostId(null)}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold">{reply.authorLabel}</p>
                              <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(reply.createdAt)}{reply.editedAt ? ` | edited ${formatDate(reply.editedAt)}` : ""}</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {canManageOwn(reply, thread) ? (
                                <>
                                  <button type="button" className="btn btn-secondary text-sm" onClick={() => beginEdit(reply)}>Edit</button>
                                  <button type="button" className="btn btn-secondary text-sm" onClick={() => void deleteOwnPost(reply)}>Delete</button>
                                </>
                              ) : null}
                              {currentUserId && currentUserId !== reply.userId ? (
                                <button type="button" className="btn btn-secondary text-sm" onClick={() => setReportingPostId((current) => current === reply.id ? null : reply.id)}>
                                  {reportingPostId === reply.id ? "Cancel Report" : "Report"}
                                </button>
                              ) : null}
                              {isAdmin ? (
                                <button type="button" className="btn btn-secondary text-sm" disabled={adminBusyId === reply.id} onClick={() => void moderatePost(reply.id, { status: reply.status === "active" ? "hidden" : "active" }, reply.status === "active" ? "Reply hidden." : "Reply restored.")}>
                                  {reply.status === "active" ? "Hide" : "Restore"}
                                </button>
                              ) : null}
                            </div>
                          </div>
                          <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{reply.body}</p>
                          {reportingPostId === reply.id ? (
                            <div className="mt-4 rounded-md border border-[var(--line)] bg-[var(--background)] p-4">
                              <div className="grid gap-3 md:grid-cols-[220px,1fr]">
                                <label className="space-y-1">
                                  <span className="text-sm font-medium">Reason</span>
                                  <select className="input" value={reportReason} onChange={(e) => setReportReason(e.target.value as ReportReason)}>
                                    {MESSAGE_BOARD_REPORT_REASONS.map((reason) => (
                                      <option key={reason} value={reason}>
                                        {reason}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className="space-y-1">
                                  <span className="text-sm font-medium">Details</span>
                                  <textarea className="input min-h-24" value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="Optional context for admin review" maxLength={1000} />
                                </label>
                              </div>
                              <div className="mt-3">
                                <button type="button" className="btn btn-primary text-sm" disabled={reporting} onClick={() => void submitReport(reply)}>
                                  {reporting ? "Submitting..." : "Send report"}
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              ) : null}
            </article>
          ))
        )}
      </section>

      <details className="panel group px-5 py-2">
        <summary className="mv-summary font-semibold">How the board works</summary>
        <div className="space-y-2 pb-3 text-sm text-[var(--muted)]">
          <p>Ask questions, share what worked, and help the next Marine. Upvotes move a post up the board. Link a post to a MilVector tool so the talk leads somewhere.</p>
          <p>Give enough context for others to answer, check for a post on the same thing first, and keep it practical.</p>
          <p>Report spam, unsafe advice or anything sensitive. The admin can review, hide, lock and pin threads.</p>
          {isAdmin ? (
            <button type="button" className="mv-quiet" disabled={seedingStarters} onClick={() => void seedStarterThreads()}>
              {seedingStarters ? "Seeding..." : "Seed starter threads"}
            </button>
          ) : null}
        </div>
      </details>
    </div>
  );
}

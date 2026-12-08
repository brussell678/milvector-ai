// How the workspace names the signed-in member: the sidebar profile row and
// the avatar initials. Rank and name come from Profile; with neither, the
// email stands in so the row is never blank.

export type MemberNameFields = { full_name?: string | null; rank?: string | null } | null | undefined;

export function memberDisplay(profile: MemberNameFields, email?: string | null): { displayName: string; initials: string } {
  const name = profile?.full_name?.trim() ?? "";
  const rank = profile?.rank?.trim() ?? "";
  const fallback = email?.trim() || "Your profile";

  const displayName = name ? [rank, name].filter(Boolean).join(" ") : fallback;

  const words = name.split(/\s+/).filter(Boolean);
  const initials = words.length
    ? (words.length === 1 ? words[0].slice(0, 2) : `${words[0][0]}${words[words.length - 1][0]}`).toUpperCase()
    : (fallback.match(/[a-z0-9]/i)?.[0] ?? "?").toUpperCase();

  return { displayName, initials };
}

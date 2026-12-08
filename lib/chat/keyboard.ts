// How far a phone keyboard covers the bottom of the page, so the chat's reply
// box can sit above it (components/chat/chat-shell.tsx). The layout viewport
// keeps its height when the keyboard opens (Android Chrome, iOS Safari); the
// visual viewport shrinks, and may also be scrolled down by offsetTop. What
// is left under the visible area is the keyboard. Pinch zoom shrinks the
// visual viewport too, so nothing counts unless the member is typing.

export function keyboardInset(view: { innerHeight: number; visualHeight: number; visualOffsetTop: number; typing: boolean }): number {
  if (!view.typing) return 0;
  return Math.max(0, Math.round(view.innerHeight - view.visualHeight - view.visualOffsetTop));
}

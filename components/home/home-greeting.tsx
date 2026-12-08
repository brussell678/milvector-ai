"use client";

import { useSyncExternalStore } from "react";

// The date and "Good morning" come from the member's own clock, so they read
// right in any time zone. The server renders a neutral "Hello" first.

const noop = () => () => {};

function nowParts(): string {
  const now = new Date();
  const hour = now.getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const date = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(now);
  return `${part}|${date}`;
}

export function HomeGreeting({ firstName, line }: { firstName: string | null; line: string }) {
  const parts = useSyncExternalStore(noop, nowParts, () => null);
  const [part, date] = parts ? parts.split("|") : [null, null];
  const hello = part ? `Good ${part}` : "Hello";

  return (
    <header className="home-greeting">
      <p className="home-date" aria-hidden={!date}>
        {date ?? " "}
      </p>
      <h1 className="home-hello">
        {hello}
        {firstName ? `, ${firstName}` : ""}.
      </h1>
      <p className="home-line">{line}</p>
    </header>
  );
}

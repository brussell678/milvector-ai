import Link from "next/link";
import type { ReactNode } from "react";

// The plain header every workspace page opens with: the page's name and one
// line about it. Actions, when a page has them, are quiet links on the right;
// solid green stays reserved for the one action the screen wants. The dark
// glow is not used here: a screen gets one glowing moment at most, and it is
// never the header.

export type PageHeaderAction = { href: string; label: string };

export function PageHeader({
  title,
  line,
  actions,
  aside,
}: {
  title: ReactNode;
  line?: ReactNode;
  actions?: PageHeaderAction[];
  /** A small status on the right, such as Profile's "3 of 4 sections". */
  aside?: ReactNode;
}) {
  return (
    <header className="ws-page-header">
      <div className="min-w-0">
        <h1 className="ws-page-title">{title}</h1>
        {line ? <p className="ws-page-line">{line}</p> : null}
      </div>
      {actions?.length || aside ? (
        <div className="ws-page-actions">
          {aside}
          {actions?.map((action) => (
            <Link key={action.href} href={action.href} className="ws-page-action">
              {action.label}
            </Link>
          ))}
        </div>
      ) : null}
    </header>
  );
}

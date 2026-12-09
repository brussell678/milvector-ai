import { Fragment } from "react";
import type { TargetedRole } from "@/lib/resume/build";
import type { BuildResult } from "@/lib/resume/build-result";
import { markSegments, type LineMark } from "@/lib/resume/line-marks";

// A built targeted resume as text on screen, shared by the classic builder
// and the chat. The Word file is the real thing; this is for reading it over.
// In the chat's resume panel the lines to check are highlighted, and tapping
// one opens it in the line check (docs/AI_TOOLS_PRD.md, Phase 2).

export type PreviewMarks = {
  lines: LineMark[];
  checked: (index: number) => boolean;
  selected?: number;
  onPick: (index: number) => void;
};

function Run({ text, marks }: { text: string; marks?: PreviewMarks }) {
  if (!marks || marks.lines.length === 0) return <>{text}</>;
  return (
    <>
      {markSegments(text, marks.lines).map((part, i) =>
        part.index === undefined ? (
          <Fragment key={i}>{part.text}</Fragment>
        ) : (
          // A span, not a button: a button cannot wrap across lines inside a sentence.
          <span
            key={i}
            role="button"
            tabIndex={0}
            className="resume-line"
            data-checked={marks.checked(part.index) ? "" : undefined}
            data-selected={marks.selected === part.index ? "" : undefined}
            aria-label={`Line ${part.index + 1}, ${marks.checked(part.index) ? "checked" : "to check"}: ${part.text}`}
            onClick={() => marks.onPick(part.index!)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              marks.onPick(part.index!);
            }}
          >
            {part.text}
          </span>
        ),
      )}
    </>
  );
}

function RoleBlock({ role, marks }: { role: TargetedRole; marks?: PreviewMarks }) {
  return (
    <div className="mt-4">
      <p className="text-sm font-bold">{role.title}</p>
      {(role.organization || role.dates) && <p className="text-xs italic text-[var(--muted)]">{[role.organization, role.dates].filter(Boolean).join(" | ")}</p>}
      <ul className="mt-1.5 grid gap-1.5">
        {role.bullets.map((b, i) => (
          <li key={i} className="text-sm">
            • <Run text={b.text} marks={marks} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ResumePreview({ resume, marks }: { resume: BuildResult["resume"]; marks?: PreviewMarks }) {
  const extras = [...resume.education, ...resume.certifications, ...resume.training];
  return (
    <div className="tool-resume-preview">
      {resume.targetTitle && <p className="font-bold">{resume.targetTitle}</p>}
      {resume.tagline && <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">{resume.tagline}</p>}
      {resume.summary && (
        <p className="mt-2 text-sm">
          <Run text={resume.summary} marks={marks} />
        </p>
      )}
      {resume.skills.length > 0 && <p className="mt-2 text-sm text-[var(--muted)]">{resume.skills.join(" | ")}</p>}
      {(resume.highlights ?? []).map((group) => (
        <div key={group.heading} className="mt-4">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--muted)]">{group.heading}</p>
          <ul className="mt-1.5 grid gap-1.5">
            {group.bullets.map((b, i) => (
              <li key={i} className="text-sm">
                • <Run text={b.text} marks={marks} />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {resume.jobs.map((role) => (
        <RoleBlock key={role.roleId} role={role} marks={marks} />
      ))}
      {resume.projects.length > 0 && (
        <>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--muted)]">Selected projects</p>
          {resume.projects.map((role) => (
            <RoleBlock key={role.roleId} role={role} marks={marks} />
          ))}
        </>
      )}
      {extras.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-bold">Education and professional development</p>
          <ul className="mt-1 grid gap-1 text-sm">
            {extras.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

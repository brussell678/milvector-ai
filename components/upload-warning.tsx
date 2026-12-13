import { ShieldCheck } from "lucide-react";

// The one privacy note shown wherever a member uploads a file (My Files,
// Support, library submissions). Say it once per screen.
export const UPLOAD_WARNING_TEXT =
  "SSN and DoD ID (EDIPI) numbers are removed automatically. Black out anything else you would not want kept, such as your date of birth, home address or family details.";

export function UploadWarning() {
  return (
    <p className="flex items-start gap-2 text-sm leading-6 text-[var(--muted)]">
      <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-[var(--accent)]" aria-hidden />
      <span>{UPLOAD_WARNING_TEXT}</span>
    </p>
  );
}

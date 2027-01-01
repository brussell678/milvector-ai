import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { redactPII } from "@/lib/redact";
import { toolGroups } from "@/lib/tools/registry";

// What the support desk may see of a support case, and how its key is checked
// (app/api/support-bridge). The desk is software that reads cases, drafts a fix
// or an answer, and waits for the owner's approval. It never receives a name,
// an email address, a branch, a file, or an account id.

export const KEY_MIN = 32;

/** "off" when no key is set here, so the address does not exist; otherwise whether the caller holds the key. */
export function keyCheck(header: string | null, key: string | undefined): "off" | "no" | "yes" {
  if (!key || key.length < KEY_MIN) return "off";
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(header ?? ""), digest(`Bearer ${key}`)) ? "yes" : "no";
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The message with people taken out: SSN and DoD ID numbers, emails, phone numbers, links that carry a token, and the sender's own name. */
export function scrubMessage(message: string, person: { name?: string | null; email?: string | null } = {}): string {
  let text = redactPII(message).text;
  if (person.email) text = text.replace(new RegExp(escapeRegExp(person.email.trim()), "gi"), "[email]");
  text = text
    .replace(/[\w.+-]+\s*@\s*[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/\bhttps?:\/\/\S*[?#]\S*/gi, "[link]")
    .replace(/(?<!\w)(?:\+?1[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}(?!\w)/g, "[phone]")
    .replace(/(?<!\w)\d{8,}(?!\w)/g, "[number]");
  // The whole name as typed, then each part written as a name: "Will" goes, "will" stays.
  const name = (person.name ?? "").trim();
  if (name.length > 2) text = text.replace(new RegExp(`(?<!\\p{L})${escapeRegExp(name)}(?!\\p{L})`, "giu"), "[name]");
  for (const part of name.split(/[\s,]+/).filter((word) => word.replace(/\W/g, "").length > 2)) {
    for (const form of new Set([part[0].toUpperCase() + part.slice(1).toLowerCase(), part.toUpperCase()])) {
      text = text.replace(new RegExp(`(?<!\\p{L})${escapeRegExp(form)}(?!\\p{L})`, "gu"), "[name]");
    }
  }
  return text;
}

export type FeedbackRow = {
  id: string;
  created_at: string;
  user_id: string | null;
  name: string | null;
  email: string | null;
  feedback_type: string;
  message: string;
  suggested_tool: string | null;
  attachment_url: string | null;
  status: string;
};

/** One case as the desk sees it. `reporter` tells two cases from one person apart from two people, and says nothing else. */
export function bridgeTicket(row: FeedbackRow, key: string) {
  const who = row.user_id ?? row.email?.trim().toLowerCase();
  const message = row.suggested_tool ? `${row.message}\n\nSuggested tool: ${row.suggested_tool}` : row.message;
  return {
    id: row.id,
    created_at: row.created_at,
    type: row.feedback_type,
    message: scrubMessage(message, row),
    status: row.status,
    reporter: who ? createHmac("sha256", key).update(who).digest("hex").slice(0, 32) : null,
    can_reply: Boolean(row.email),
    has_attachment: Boolean(row.attachment_url),
  };
}

/** What each tool is for, in the site's own words, so an answer about a tool comes from the site and not from a guess. */
export function helpText() {
  return toolGroups.flatMap((group) =>
    group.tools.map((tool) => ({
      title: tool.title,
      text: [tool.desc, ...(tool.requirements ?? []).map((need) => need.text)].join(" "),
    }))
  );
}

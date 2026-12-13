import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
} from "docx";

export type StructuredExperience = {
  role_title: string;
  organization: string;
  location: string;
  dates: string;
  bullets: string[];
};

export type StructuredTargetedResume = {
  target_title: string;
  // Themes under the title, "A | B | C". Optional: older saved resumes have none.
  tagline?: string;
  executive_summary: string;
  core_skills: string[];
  experience: StructuredExperience[];
  // Sections of a master resume without dates (projects, selected work),
  // printed under their own heading instead of as jobs with no dates.
  selected_projects?: StructuredExperience[];
  // Themed sections after the core expertise, named for what the posting most
  // wants, each with the strongest evidence for it from anywhere in the career.
  highlights?: { heading: string; bullets: string[] }[];
  off_duty_education: string[];
  civilian_certifications: string[];
  additional_training: string[];
};

/**
 * True when a saved artifact's structured_output can be rendered as a resume.
 * Downloads re-render from it to pick up the member's current contact details;
 * anything else is served from the stored file instead of rendering blank.
 */
export function isStructuredTargetedResume(value: unknown): value is StructuredTargetedResume {
  if (!value || typeof value !== "object") return false;
  const resume = value as Partial<StructuredTargetedResume>;
  return Array.isArray(resume.experience) && resume.experience.length > 0 && resume.experience.every((role) => !!role && Array.isArray(role.bullets));
}

export type ResumeContactInfo = {
  full_name?: string | null;
  phone_number?: string | null;
  professional_email?: string | null;
  linkedin_url?: string | null;
  location?: string | null;
  security_clearance?: string | null;
};

function clean(value?: string | null) {
  return (value ?? "").trim();
}

function uniqueItems(items: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items.map((value) => value.trim()).filter(Boolean)) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function hasItems(items?: string[] | null) {
  return (items ?? []).map((item) => item.trim()).filter(Boolean).length > 0;
}

// The Word layout is Application Studio's resume (Brandon, 2026-12-13): Arial,
// the name in capitals, plain contact lines, a thin rule under each heading,
// "Title | Organization" over "Location | Dates", a running header from page 2
// and "Name | 1 of 2" at the foot. Sizes keep MilVector's floor: 10 point is
// the smallest anything on the page may be (Brandon, 2026-11-21), so it holds
// fewer bullets than Application Studio's 9 point. lib/resume/layout.ts
// estimates the page count from these numbers; change one, recalibrate there.
export const RESUME_FONT = "Arial";

// Type sizes in half points (Word's unit).
const SIZE = { body: 20, heading: 24, title: 24, name: 40 } as const;

// Spacing in twentieths of a point, and page geometry in twips (1/1440 inch),
// from Application Studio's measured layout.
const SPACE = {
  headingBefore: 240, // 12 pt of white space above each section
  headingAfter: 48,
  roleBefore: 40,
  bulletAfter: 10,
  line: 245, // 1.021 line spacing
} as const;
const PAGE_MARGIN = { top: 648, bottom: 662, left: 749, right: 749, header: 432, footer: 432 } as const;
const BULLET_INDENT = { left: 259, hanging: 187 } as const;
const SEPARATOR = "  |  ";

/** Contact details as printed: where and how to reach you, then the clearance. */
export function resumeContactLines(contact: ResumeContactInfo): string[] {
  const reach = [contact.location, contact.phone_number, contact.professional_email, contact.linkedin_url].map(clean).filter(Boolean);
  const clearance = clean(contact.security_clearance);
  const lines = [reach.join(" | ")];
  if (clearance) lines.push(/clearance/i.test(clearance) ? clearance : `${clearance} Clearance`);
  return lines.filter(Boolean);
}

function roleLines(entry: StructuredExperience) {
  const heading = [clean(entry.role_title), clean(entry.organization)].filter(Boolean).join(SEPARATOR);
  const place = [clean(entry.location), clean(entry.dates)].filter(Boolean).join(SEPARATOR);
  return { heading, place };
}

/** Education, certifications and training, one line each: "Label: a | b". */
export function educationLines(resume: Pick<StructuredTargetedResume, "off_duty_education" | "civilian_certifications" | "additional_training">) {
  const groups = [
    ["Education", resume.off_duty_education ?? []],
    ["Certifications", resume.civilian_certifications ?? []],
    ["Training", resume.additional_training ?? []],
  ] as const;
  return groups
    .map(([label, items]) => ({ label, items: uniqueItems(items) }))
    .filter((group) => group.items.length > 0)
    .map((group) => ({ label: group.label, text: group.items.join(" | ") }));
}

function run(text: string, options: { bold?: boolean; size?: number; caps?: boolean } = {}) {
  return new TextRun({ text, bold: options.bold, allCaps: options.caps, font: RESUME_FONT, size: options.size ?? SIZE.body });
}

function centered(text: string, options: { bold?: boolean; size?: number; caps?: boolean; after?: number }) {
  return new Paragraph({
    children: [run(text, options)],
    alignment: AlignmentType.CENTER,
    spacing: { after: options.after ?? 0 },
    keepNext: true,
  });
}

function sectionHeading(text: string) {
  return new Paragraph({
    children: [run(text.toUpperCase(), { bold: true, size: SIZE.heading })],
    spacing: { before: SPACE.headingBefore, after: SPACE.headingAfter },
    border: { bottom: { color: "000000", space: 1, style: BorderStyle.SINGLE, size: 4 } },
    keepNext: true,
  });
}

function bodyParagraph(children: TextRun[], after = 0) {
  return new Paragraph({ children, spacing: { after, line: SPACE.line }, keepLines: true });
}

function bulletParagraph(text: string) {
  return new Paragraph({
    children: [run(`${String.fromCodePoint(0x2022)} ${text}`)],
    spacing: { after: SPACE.bulletAfter, line: SPACE.line },
    indent: BULLET_INDENT,
    keepLines: true,
  });
}

function rolesSection(rows: StructuredExperience[]) {
  const paragraphs: Paragraph[] = [];
  rows.forEach((row, index) => {
    const { heading, place } = roleLines(row);
    if (heading) {
      paragraphs.push(new Paragraph({ children: [run(heading, { bold: true })], spacing: { before: index ? SPACE.roleBefore : 0 }, keepNext: true }));
    }
    if (place) paragraphs.push(new Paragraph({ children: [run(place)], spacing: { after: 10 }, keepNext: true }));
    for (const bullet of uniqueItems(row.bullets ?? [])) paragraphs.push(bulletParagraph(bullet));
  });
  return paragraphs;
}

/** Highlight groups worth printing, with their headings in capitals. */
function highlightGroups(resume: StructuredTargetedResume) {
  return (resume.highlights ?? [])
    .map((group) => ({ heading: clean(group.heading).toUpperCase(), bullets: uniqueItems((group.bullets ?? []).map((item) => item.trim()).filter(Boolean)) }))
    .filter((group) => group.heading && group.bullets.length > 0);
}

function experienceRows(resume: StructuredTargetedResume) {
  return (resume.experience ?? []).filter(
    (row) => clean(row.role_title) || clean(row.organization) || clean(row.location) || clean(row.dates) || hasItems(row.bullets)
  );
}

function projectRows(resume: StructuredTargetedResume) {
  return (resume.selected_projects ?? []).filter((row) => clean(row.role_title) && hasItems(row.bullets));
}

/** The resume as plain text, in the same order and wording as the Word file. */
export function buildTargetedResumeText(args: {
  contact: ResumeContactInfo;
  resume: StructuredTargetedResume;
}) {
  const { contact, resume } = args;
  const lines: string[] = [];

  if (clean(contact.full_name)) lines.push(clean(contact.full_name));
  if (clean(resume.target_title)) lines.push(clean(resume.target_title));
  if (clean(resume.tagline)) lines.push(clean(resume.tagline).toUpperCase());
  lines.push(...resumeContactLines(contact));
  if (lines.length > 0) lines.push("");

  if (clean(resume.executive_summary)) {
    lines.push("PROFESSIONAL PROFILE", resume.executive_summary.trim(), "");
  }

  const coreSkills = uniqueItems(resume.core_skills ?? []);
  if (coreSkills.length > 0) lines.push("CORE EXPERTISE", coreSkills.join(" | "), "");

  for (const group of highlightGroups(resume)) {
    lines.push(group.heading);
    for (const bullet of group.bullets) lines.push(`- ${bullet}`);
    lines.push("");
  }

  const sections = [
    ["PROFESSIONAL EXPERIENCE", experienceRows(resume)],
    ["SELECTED PROJECTS", projectRows(resume)],
  ] as const;
  for (const [heading, rows] of sections) {
    if (rows.length === 0) continue;
    lines.push(heading);
    for (const row of rows) {
      const { heading: roleHeading, place } = roleLines(row);
      if (roleHeading) lines.push(roleHeading);
      if (place) lines.push(place);
      for (const bullet of uniqueItems(row.bullets ?? [])) lines.push(`- ${bullet}`);
      lines.push("");
    }
  }

  const education = educationLines(resume);
  if (education.length > 0) {
    lines.push("EDUCATION AND CREDENTIALS");
    for (const group of education) lines.push(`${group.label}: ${group.text}`);
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function buildTargetedResumeFilename(args: {
  createdAt: Date;
  jobTitle?: string | null;
  company?: string | null;
}) {
  const datePart = args.createdAt.toISOString().slice(0, 10);
  const normalize = (value?: string | null) =>
    (value ?? "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 48);

  const pieces = [datePart, normalize(args.jobTitle) || "targeted_resume"];
  const company = normalize(args.company);
  if (company) pieces.push(company);
  return `${pieces.join("_")}.docx`;
}

export async function renderTargetedResumeDocx(args: {
  contact: ResumeContactInfo;
  resume: StructuredTargetedResume;
}) {
  const { contact, resume } = args;
  const name = clean(contact.full_name);
  const title = clean(resume.target_title);
  const tagline = clean(resume.tagline);
  const paragraphs: Paragraph[] = [];

  if (name) paragraphs.push(centered(name, { bold: true, size: SIZE.name, caps: true, after: 10 }));
  if (title) paragraphs.push(centered(title, { bold: true, size: SIZE.title, caps: true, after: 8 }));
  if (tagline) paragraphs.push(centered(tagline, { bold: true, caps: true, after: 8 }));
  const contactLines = resumeContactLines(contact);
  contactLines.forEach((line, index) => {
    const last = index === contactLines.length - 1;
    paragraphs.push(new Paragraph({ children: [run(line)], alignment: AlignmentType.CENTER, spacing: { after: last ? 36 : 0 }, keepNext: !last }));
  });

  if (clean(resume.executive_summary)) {
    paragraphs.push(sectionHeading("Professional profile"));
    paragraphs.push(bodyParagraph([run(resume.executive_summary.trim())]));
  }

  const coreSkills = uniqueItems(resume.core_skills ?? []);
  if (coreSkills.length > 0) {
    paragraphs.push(sectionHeading("Core expertise"));
    paragraphs.push(bodyParagraph([run(coreSkills.join(" | "))]));
  }

  for (const group of highlightGroups(resume)) {
    paragraphs.push(sectionHeading(group.heading));
    for (const bullet of group.bullets) paragraphs.push(bulletParagraph(bullet));
  }

  const roles = experienceRows(resume);
  if (roles.length > 0) {
    paragraphs.push(sectionHeading("Professional experience"));
    paragraphs.push(...rolesSection(roles));
  }

  const projects = projectRows(resume);
  if (projects.length > 0) {
    paragraphs.push(sectionHeading("Selected projects"));
    paragraphs.push(...rolesSection(projects));
  }

  const education = educationLines(resume);
  if (education.length > 0) {
    paragraphs.push(sectionHeading("Education and credentials"));
    education.forEach((group, index) => {
      paragraphs.push(bodyParagraph([run(`${group.label}:  `, { bold: true }), run(group.text)], index < education.length - 1 ? 20 : 0));
    });
  }

  // From page 2 on, a header names whose resume it is and the job it is for
  // (the themes line runs too long at 10 point); every page is numbered.
  const running = [name.toUpperCase(), (title || tagline).toUpperCase()].filter(Boolean).join(" | ");
  const pageFooter = () =>
    new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              children: [name ? `${name} | ` : "", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES],
              font: RESUME_FONT,
              size: SIZE.body,
            }),
          ],
        }),
      ],
    });

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: RESUME_FONT, size: SIZE.body },
          paragraph: { spacing: { line: 240, after: 0 } },
        },
      },
    },
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            size: { width: 12240, height: 15840 },
            margin: { ...PAGE_MARGIN },
          },
        },
        headers: {
          first: new Header({ children: [new Paragraph("")] }),
          default: new Header({
            children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run(running)] })],
          }),
        },
        footers: { first: pageFooter(), default: pageFooter() },
        children: paragraphs.length > 0 ? paragraphs : [new Paragraph("")],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

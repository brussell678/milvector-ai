import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  Paragraph,  TextRun,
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

function buildContactLines(contact: ResumeContactInfo) {
  const phoneIcon = String.fromCodePoint(0x1f4de);
  const emailIcon = String.fromCodePoint(0x2709, 0xfe0f);
  const linkIcon = String.fromCodePoint(0x1f517);
  const locationIcon = String.fromCodePoint(0x1f4cd);
  const clearanceIcon = String.fromCodePoint(0x1f6e1, 0xfe0f);

  const primary = [
    clean(contact.phone_number) ? `${phoneIcon} ${clean(contact.phone_number)}` : "",
    clean(contact.professional_email) ? `${emailIcon} ${clean(contact.professional_email)}` : "",
  ].filter(Boolean);

  const secondary = [
    clean(contact.linkedin_url) ? `${linkIcon} ${clean(contact.linkedin_url)}` : "",
    clean(contact.location) ? `${locationIcon} ${clean(contact.location)}` : "",
    clean(contact.security_clearance) ? `${clearanceIcon} ${clean(contact.security_clearance)} Clearance` : "",
  ].filter(Boolean);

  return {
    primary: primary.join(" | "),
    secondary: secondary.join(" | "),
  };
}

function buildOrgLine(experience: StructuredExperience) {
  return [clean(experience.organization), clean(experience.location), clean(experience.dates)]
    .filter(Boolean)
    .join(" | ");
}

// Type sizes for the targeted resume, in half points (Word's unit). 10 point is
// the smallest anything on the page may be (Brandon, 2026-11-21): body text
// fits about 22 to 25 bullets in two pages, where 11 point held 12 to 18.
// Headings and the name keep Application Studio's proportions to the body.
const SIZE = { body: 20, heading: 24, title: 24, name: 40 } as const;

function blankParagraph() {
  return new Paragraph({ spacing: { after: 40 } });
}

function sectionRule() {
  return new Paragraph({
    border: {
      bottom: {
        color: "A0A0A0",
        space: 1,
        style: BorderStyle.SINGLE,
        size: 6,
      },
    },
    spacing: { after: 40 },
  });
}

function sectionHeading(text: string) {
  return new Paragraph({
    children: [
      new TextRun({
        text,
        bold: true,
        font: "Aptos",
        size: SIZE.heading,
      }),
    ],
    spacing: { after: 20 },
  });
}

function bodyParagraph(text: string, options?: { italics?: boolean; bold?: boolean; centered?: boolean }) {
  return new Paragraph({
    children: [
      new TextRun({
        text,
        italics: options?.italics,
        bold: options?.bold,
        font: "Aptos",
        size: SIZE.body,
      }),
    ],
    alignment: options?.centered ? AlignmentType.CENTER : undefined,
    spacing: { after: 40 },
  });
}

function bulletParagraph(text: string) {
  return new Paragraph({
    children: [
      new TextRun({
        text: `${String.fromCodePoint(0x2022)} ${text}`,
        font: "Aptos",
        size: SIZE.body,
      }),
    ],
    spacing: { after: 20 },
    indent: { left: 180, hanging: 120 },
  });
}

function experienceHeadingParagraph(entry: StructuredExperience) {
  const role = clean(entry.role_title);
  const orgLine = buildOrgLine(entry);
  const paragraphs: Paragraph[] = [];

  if (role) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: role, bold: true, font: "Aptos", size: SIZE.body })],
        spacing: { after: 10 },
      })
    );
  }

  if (orgLine) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: orgLine, italics: true, font: "Aptos", size: SIZE.body })],
        spacing: { after: 20 },
      })
    );
  }

  return paragraphs.length > 0 ? paragraphs : [bodyParagraph(role || orgLine, { bold: true })];
}

function compactCoreSkills(skills: string[]) {
  return uniqueItems(skills).join(` ${String.fromCodePoint(0x2022)} `);
}

function educationCategoryParagraph(label: string) {
  return new Paragraph({
    children: [new TextRun({ text: label, bold: true, font: "Aptos", size: SIZE.body })],
    spacing: { after: 10 },
  });
}

function pushEducationSection(paragraphs: Paragraph[], resume: StructuredTargetedResume) {
  const education = uniqueItems((resume.off_duty_education ?? []).map((item) => item.trim()).filter(Boolean));
  const certifications = uniqueItems((resume.civilian_certifications ?? []).map((item) => item.trim()).filter(Boolean));
  const training = uniqueItems((resume.additional_training ?? []).map((item) => item.trim()).filter(Boolean));

  if (education.length === 0 && certifications.length === 0 && training.length === 0) return;

  paragraphs.push(sectionRule());
  paragraphs.push(sectionHeading("EDUCATION & PROFESSIONAL DEVELOPMENT"));

  const sections = [
    ["Education", education],
    ["Certifications", certifications],
    ["Training", training],
  ] as const;

  for (const [label, items] of sections) {
    if (items.length === 0) continue;
    paragraphs.push(educationCategoryParagraph(label));
    for (const item of items) {
      paragraphs.push(bulletParagraph(item));
    }
  }
}

/** Highlight groups worth printing, with their headings in capitals. */
function highlightGroups(resume: StructuredTargetedResume) {
  return (resume.highlights ?? [])
    .map((group) => ({ heading: clean(group.heading).toUpperCase(), bullets: uniqueItems((group.bullets ?? []).map((item) => item.trim()).filter(Boolean)) }))
    .filter((group) => group.heading && group.bullets.length > 0);
}

export function buildTargetedResumeText(args: {
  contact: ResumeContactInfo;
  resume: StructuredTargetedResume;
}) {
  const { contact, resume } = args;
  const lines: string[] = [];

  if (clean(contact.full_name)) lines.push(clean(contact.full_name));
  if (clean(resume.target_title)) lines.push(clean(resume.target_title));
  if (clean(resume.tagline)) lines.push(clean(resume.tagline).toUpperCase());

  const contactLines = buildContactLines(contact);
  if (contactLines.primary) lines.push(contactLines.primary);
  if (contactLines.secondary) lines.push(contactLines.secondary);

  if (lines.length > 0) lines.push("");

  if (clean(resume.executive_summary)) {
    lines.push("EXECUTIVE SUMMARY");
    lines.push(resume.executive_summary.trim());
    lines.push("");
  }

  const coreSkills = uniqueItems((resume.core_skills ?? []).map((item) => item.trim()).filter(Boolean));
  if (coreSkills.length > 0) {
    lines.push("CORE EXPERTISE");
    lines.push(coreSkills.join(" | "));
    lines.push("");
  }

  for (const group of highlightGroups(resume)) {
    lines.push(group.heading);
    for (const bullet of group.bullets) lines.push(`- ${bullet}`);
    lines.push("");
  }

  const experienceRows = (resume.experience ?? []).filter(
    (row) => clean(row.role_title) || clean(row.organization) || clean(row.location) || clean(row.dates) || hasItems(row.bullets)
  );
  if (experienceRows.length > 0) {
    lines.push("PROFESSIONAL EXPERIENCE");
    for (const row of experienceRows) {
      if (clean(row.role_title)) lines.push(clean(row.role_title));
      const orgLine = buildOrgLine(row);
      if (orgLine) lines.push(orgLine);
      for (const bullet of uniqueItems((row.bullets ?? []).map((item) => item.trim()).filter(Boolean))) {
        lines.push(`- ${bullet}`);
      }
      lines.push("");
    }
  }

  const projectRows = (resume.selected_projects ?? []).filter((row) => clean(row.role_title) && hasItems(row.bullets));
  if (projectRows.length > 0) {
    lines.push("SELECTED PROJECTS");
    for (const row of projectRows) {
      lines.push(clean(row.role_title));
      const orgLine = buildOrgLine(row);
      if (orgLine) lines.push(orgLine);
      for (const bullet of uniqueItems((row.bullets ?? []).map((item) => item.trim()).filter(Boolean))) {
        lines.push(`- ${bullet}`);
      }
      lines.push("");
    }
  }

  const sections = [
    ["Education", resume.off_duty_education ?? []],
    ["Certifications", resume.civilian_certifications ?? []],
    ["Training", resume.additional_training ?? []],
  ] as const;

  const populatedSections = sections.filter(([, items]) => uniqueItems(items).length > 0);
  if (populatedSections.length > 0) {
    lines.push("EDUCATION & PROFESSIONAL DEVELOPMENT");
    for (const [label, items] of populatedSections) {
      lines.push(`${label}:`);
      for (const item of uniqueItems(items)) {
        lines.push(`- ${item}`);
      }
    }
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
  templatePath?: string;
  contact: ResumeContactInfo;
  resume: StructuredTargetedResume;
}) {
  void args.templatePath;

  const paragraphs: Paragraph[] = [];

  if (clean(args.contact.full_name)) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: clean(args.contact.full_name), bold: true, font: "Aptos", size: SIZE.name })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 0 },
      })
    );
  }

  if (clean(args.resume.target_title)) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: clean(args.resume.target_title), italics: true, font: "Aptos", size: SIZE.title })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 0 },
      })
    );
  }

  if (clean(args.resume.tagline)) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: clean(args.resume.tagline).toUpperCase(), bold: true, font: "Aptos", size: SIZE.body })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 20 },
      })
    );
  }

  const contactLines = buildContactLines(args.contact);
  if (contactLines.primary) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: contactLines.primary, font: "Aptos", size: SIZE.body })],
        alignment: AlignmentType.CENTER,
        spacing: { after: contactLines.secondary ? 10 : 60 },
      })
    );
  }

  if (contactLines.secondary) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: contactLines.secondary, font: "Aptos", size: SIZE.body })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
      })
    );
  }

  paragraphs.push(sectionRule());

  if (clean(args.resume.executive_summary)) {
    paragraphs.push(sectionHeading("EXECUTIVE SUMMARY"));
    paragraphs.push(bodyParagraph(args.resume.executive_summary.trim()));
  }

  const coreSkills = uniqueItems((args.resume.core_skills ?? []).map((item) => item.trim()).filter(Boolean));
  if (coreSkills.length > 0) {
    paragraphs.push(sectionRule());
    paragraphs.push(sectionHeading("CORE EXPERTISE"));
    paragraphs.push(bodyParagraph(compactCoreSkills(coreSkills)));
  }

  for (const group of highlightGroups(args.resume)) {
    paragraphs.push(sectionRule());
    paragraphs.push(sectionHeading(group.heading));
    for (const bullet of group.bullets) paragraphs.push(bulletParagraph(bullet));
  }

  const experienceRows = (args.resume.experience ?? []).filter(
    (row) => clean(row.role_title) || clean(row.organization) || clean(row.location) || clean(row.dates) || hasItems(row.bullets)
  );
  if (experienceRows.length > 0) {
    paragraphs.push(sectionRule());
    paragraphs.push(sectionHeading("PROFESSIONAL EXPERIENCE"));
    for (const row of experienceRows) {
      for (const paragraph of experienceHeadingParagraph(row)) {
        paragraphs.push(paragraph);
      }
      for (const bullet of uniqueItems((row.bullets ?? []).map((item) => item.trim()).filter(Boolean))) {
        paragraphs.push(bulletParagraph(bullet));
      }
      paragraphs.push(blankParagraph());
    }
  }

  const projectRows = (args.resume.selected_projects ?? []).filter((row) => clean(row.role_title) && hasItems(row.bullets));
  if (projectRows.length > 0) {
    paragraphs.push(sectionRule());
    paragraphs.push(sectionHeading("SELECTED PROJECTS"));
    for (const row of projectRows) {
      for (const paragraph of experienceHeadingParagraph(row)) {
        paragraphs.push(paragraph);
      }
      for (const bullet of uniqueItems((row.bullets ?? []).map((item) => item.trim()).filter(Boolean))) {
        paragraphs.push(bulletParagraph(bullet));
      }
      paragraphs.push(blankParagraph());
    }
  }

  pushEducationSection(paragraphs, args.resume);

  const footerText = [clean(args.contact.full_name), clean(args.resume.target_title)].filter(Boolean).join(" - ");

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Aptos",
            size: SIZE.body,
          },
          paragraph: {
            spacing: {
              line: 240,
              after: 0,
            },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        footers: footerText
          ? {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [new TextRun({ text: footerText, size: SIZE.body, color: "262626", font: "Aptos" })],
                  }),
                ],
              }),
            }
          : undefined,
        children: paragraphs.length > 0 ? paragraphs : [new Paragraph("")],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
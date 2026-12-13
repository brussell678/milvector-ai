// Fills the official Appendix J (public/forms/appendix-j.pdf) and leaves it
// a form: the member types the EDIPI, can edit every filled field, and signs
// both signature fields with a CAC in Acrobat. Nothing is flattened.
//
// The copy in public/forms is the Manpower download (docs/sources/
// Appendix_J_Retirement_Form.pdf, 12 Dec 2026) saved once without its owner
// password, because pdf-lib cannot write an encrypted file. Its pages, text
// and fields are unchanged; the original allows filling it in.

import { PDFDocument, StandardFonts, type PDFFont } from "pdf-lib";

export const APPENDIX_J_PATH = "/forms/appendix-j.pdf";

export const FIELDS = {
  name: "SNM Name",
  date: "MonthYear",
  reason: "Reason to request retirement",
  // Left for the member: never filled, never asked for.
  edipi: "SNM EDIPI",
  marineDate: "Marine Sign Date",
  coDate: "CO Sign Date",
  marineSignature: "Marine Signature",
  coSignature: "CO Signature",
} as const;

// The reason box: 453 by 47 points, multiline, and it does not scroll, so
// text that does not fit is cut off on paper.
const REASON_BOX = { width: 453, height: 47, padding: 2 };
// Smallest size the reason is set in; anything that needs smaller does not fit.
const REASON_SIZES = [10, 9];
const LINE_HEIGHT = 1.15;

export const REASON_MAX_CHARS = 400;

// The form's own default appearance: Helvetica, auto size, black.
const FORM_DA = "/Helv 0 Tf 0 g";

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) line = next;
      else {
        if (line) lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** The size the reason is set in, or null when it does not fit the box at the smallest size. */
export function reasonSize(text: string, font: PDFFont): number | null {
  const width = REASON_BOX.width - REASON_BOX.padding * 2;
  const height = REASON_BOX.height - REASON_BOX.padding * 2;
  for (const size of REASON_SIZES) {
    const lines = wrap(text.trim(), font, size, width);
    const fitsWidth = lines.every((l) => font.widthOfTextAtSize(l, size) <= width);
    if (fitsWidth && lines.length * size * LINE_HEIGHT <= height) return size;
  }
  return null;
}

let metrics: Promise<PDFFont> | null = null;
/** Helvetica's metrics, the font the form's fields use. */
export function helvetica(): Promise<PDFFont> {
  metrics ??= PDFDocument.create().then((doc) => doc.embedFont(StandardFonts.Helvetica));
  return metrics;
}

/** Whether a reason fits the form's box. */
export async function reasonFits(text: string): Promise<boolean> {
  const t = text.trim();
  return t.length > 0 && t.length <= REASON_MAX_CHARS && reasonSize(t, await helvetica()) !== null;
}

export type AppendixJFill = { name: string; date: string; reason: string };

/** The filled form, still fillable. Throws if the reason does not fit. */
export async function fillAppendixJ(template: ArrayBuffer | Uint8Array, fill: AppendixJFill): Promise<Uint8Array> {
  const doc = await PDFDocument.load(template);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const form = doc.getForm();

  const reason = fill.reason.trim();
  const size = reasonSize(reason, font);
  if (size === null) throw new Error("The reason is too long for the form's box.");

  // Two of the fields carry no font setting of their own, only the form's
  // default; give each the form's default so its size can be set.
  for (const field of [FIELDS.name, FIELDS.date, FIELDS.reason]) form.getTextField(field).acroField.setDefaultAppearance(FORM_DA);

  const name = form.getTextField(FIELDS.name);
  name.setText(fill.name.trim() || undefined);
  // Size 0: the viewer fits a long name to the box.
  name.setFontSize(0);

  const date = form.getTextField(FIELDS.date);
  date.setText(fill.date.trim() || undefined);
  date.setFontSize(8);

  const box = form.getTextField(FIELDS.reason);
  box.setText(reason);
  box.setFontSize(size);

  form.updateFieldAppearances(font);
  return doc.save({ updateFieldAppearances: false });
}

// The tag boxes on Profile (components/ui/chip-input.tsx). A degree such as
// "B.S. Business Administration, UNC (2025)" has a comma in it, and typing that
// comma used to save half the degree as a tag (reported by a member).

import { describe, expect, it } from "vitest";
import { readText } from "@/lib/read-text";
import { splitChipText } from "@/lib/chip-text";

describe("splitChipText", () => {
  it("keeps a degree with a comma in one piece where commas do not separate", () => {
    expect(splitChipText("B.S. Business Administration, UNC (2025)", false)).toEqual(["B.S. Business Administration, UNC (2025)"]);
    expect(splitChipText("B.S. Business, UNC (2025)\nM.A. History, ECU (2027)\n", false)).toEqual(["B.S. Business, UNC (2025)", "M.A. History, ECU (2027)"]);
  });

  it("splits short tags on commas and new lines where commas do separate", () => {
    expect(splitChipText("PMP, CSM,\nSix Sigma Green Belt, PMP", true)).toEqual(["PMP", "CSM", "Six Sigma Green Belt"]);
  });
});

describe("Profile tag boxes", () => {
  it("let a comma stay inside a degree or a training entry", () => {
    const profile = readText("app/app/profile/page.tsx");
    for (const field of ["off_duty_education", "additional_training"]) {
      const box = profile.split("<ChipInput").find((chunk) => chunk.trimStart().startsWith(`value={form.${field}}`));
      expect(box?.slice(0, box.indexOf("/>")), field).toContain("commaSeparates={false}");
    }
  });
});

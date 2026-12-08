import { describe, expect, it } from "vitest";
import { CAREER_STAGE_VALUES, SEPARATION_TYPE_VALUES, isMissingCareerColumn, withoutCareerColumns } from "@/lib/career-stage";
import { readFileSync } from "node:fs";
import path from "node:path";

const migration = readFileSync(path.join(process.cwd(), "supabase", "migrations", "0047_career_stage.sql"), "utf8");

describe("career stage", () => {
  it("matches the values migration 0047 allows", () => {
    for (const value of CAREER_STAGE_VALUES) expect(migration).toContain(`'${value}'`);
    for (const value of SEPARATION_TYPE_VALUES) expect(migration).toContain(`'${value}'`);
  });

  it("recognizes a save rejected because 0047 has not run", () => {
    expect(isMissingCareerColumn({ code: "PGRST204", message: "Could not find the 'career_stage' column of 'profiles' in the schema cache" })).toBe(true);
    expect(isMissingCareerColumn({ code: "42703", message: 'column "separation_type" of relation "profiles" does not exist' })).toBe(true);
  });

  it("does not hide other errors", () => {
    expect(isMissingCareerColumn({ code: "23514", message: "new row violates check constraint" })).toBe(false);
    expect(isMissingCareerColumn({ code: "PGRST204", message: "Could not find the 'phone' column" })).toBe(false);
    expect(isMissingCareerColumn(null)).toBe(false);
  });

  it("drops only the 0047 columns", () => {
    expect(withoutCareerColumns({ id: "x", rank: "Sgt", career_stage: "serving", separation_type: "retire" })).toEqual({ id: "x", rank: "Sgt" });
  });
});

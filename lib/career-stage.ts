// Where a member is in their career, whether they plan to retire or separate,
// and their component. Asked in onboarding and editable in Profile. Stored on
// profiles (career_stage and separation_type from migration 0047; component in
// service_component from 0010).

export const CAREER_STAGES = [
  { value: "serving", label: "3 or more years out", detail: "Building my record while I serve." },
  { value: "within_2_years", label: "1 to 2 years out", detail: "Starting to plan the move." },
  { value: "within_1_year", label: "Under 12 months", detail: "Getting out soon." },
  { value: "out", label: "Already out", detail: "I've separated or retired." },
] as const;

export type CareerStage = (typeof CAREER_STAGES)[number]["value"];
export const CAREER_STAGE_VALUES = CAREER_STAGES.map((stage) => stage.value) as [CareerStage, ...CareerStage[]];

export const SEPARATION_TYPES = [
  { value: "retire", label: "Retiring" },
  { value: "separate", label: "Separating at EAS" },
  { value: "unsure", label: "Not sure yet" },
] as const;

export type SeparationType = (typeof SEPARATION_TYPES)[number]["value"];
export const SEPARATION_TYPE_VALUES = SEPARATION_TYPES.map((type) => type.value) as [SeparationType, ...SeparationType[]];

// ACTIVE_RESERVE is the Marine Corps Active Reserve (AR) program, which has
// its own annual FITREP dates (data/eval-annual-dates.json, "activeReserve").
export const SERVICE_COMPONENTS = [
  { value: "ACTIVE", label: "Active" },
  { value: "RESERVE", label: "Reserve" },
  { value: "ACTIVE_RESERVE", label: "Active Reserve (AR)" },
  { value: "NATIONAL_GUARD", label: "National Guard" },
  { value: "OTHER", label: "Other" },
] as const;

export type ServiceComponent = (typeof SERVICE_COMPONENTS)[number]["value"];
export const SERVICE_COMPONENT_VALUES = SERVICE_COMPONENTS.map((c) => c.value) as [ServiceComponent, ...ServiceComponent[]];

/** Columns added by migration 0047. A save drops them if the migration has not run. */
export const CAREER_COLUMNS = ["career_stage", "separation_type"] as const;

/**
 * True when Supabase rejected a write because a 0047 column does not exist
 * yet (PostgREST reports PGRST204 for an unknown column in the payload).
 */
export function isMissingCareerColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const text = `${error.code ?? ""} ${error.message ?? ""}`;
  return /PGRST204|42703|column/i.test(text) && CAREER_COLUMNS.some((column) => text.includes(column));
}

export function withoutCareerColumns<T extends Record<string, unknown>>(payload: T): T {
  const copy = { ...payload };
  for (const column of CAREER_COLUMNS) delete copy[column];
  return copy;
}

// The reminder email choices, kept apart from lib/reminders.ts so Profile can
// show them without loading the plan code.

export type Frequency = "off" | "monthly" | "weekly";

export const FREQUENCIES: { value: Frequency; label: string; detail: string }[] = [
  { value: "off", label: "Off", detail: "No reminder emails." },
  { value: "monthly", label: "Monthly", detail: "At most once a month, only when something is new." },
  { value: "weekly", label: "Weekly", detail: "At most once a week, only when something is new." },
];

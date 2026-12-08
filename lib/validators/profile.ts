import { z } from "zod";
import { CAREER_STAGE_VALUES, SEPARATION_TYPE_VALUES, SERVICE_COMPONENT_VALUES } from "@/lib/career-stage";

export const ProfileUpsertSchema = z.object({
  full_name: z.string().max(160).optional().nullable(),
  branch: z.string().min(2).default("USMC"),
  mos: z.string().optional().nullable(),
  rank: z.string().optional().nullable(),
  eas_date: z.string().optional().nullable(), // ISO date
  terminal_leave_start: z.string().optional().nullable(),
  ptad_start: z.string().optional().nullable(),
  retirement_ceremony_date: z.string().optional().nullable(),
  career_interests: z.array(z.string()).optional().nullable(),
  location_pref: z.string().optional().nullable(),
  phone_number: z.string().optional().nullable(),
  professional_email: z.string().email().optional().nullable(),
  linkedin_url: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  security_clearance: z.string().optional().nullable(),
  service_component: z.enum(SERVICE_COMPONENT_VALUES).optional().nullable(),
  career_stage: z.enum(CAREER_STAGE_VALUES).optional().nullable(),
  separation_type: z.enum(SEPARATION_TYPE_VALUES).optional().nullable(),
  years_service_at_eas: z.number().min(0).max(50).optional().nullable(),
  off_duty_education: z.array(z.string()).optional().nullable(),
  civilian_certifications: z.array(z.string()).optional().nullable(),
  additional_training: z.array(z.string()).optional().nullable(),
});

export const AuthProfileSyncSchema = z.object({
  branch: z.string().min(2).optional().nullable(),
  eas_date: z.string().optional().nullable(),
  rank: z.string().optional().nullable(),
  mos: z.string().optional().nullable(),
  terminal_leave_start: z.string().optional().nullable(),
  ptad_start: z.string().optional().nullable(),
  retirement_ceremony_date: z.string().optional().nullable(),
  career_stage: z.enum(CAREER_STAGE_VALUES).optional().nullable(),
  separation_type: z.enum(SEPARATION_TYPE_VALUES).optional().nullable(),
  service_component: z.enum(SERVICE_COMPONENT_VALUES).optional().nullable(),
});

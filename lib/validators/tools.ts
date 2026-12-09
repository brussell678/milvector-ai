import { z } from "zod";

export const MosTranslatorInputSchema = z.object({
  mos: z.string().min(2),
  billets: z.array(z.string()).optional().nullable(),
  yearsExp: z.number().int().min(0).max(60).optional().nullable(),
  interests: z.array(z.string()).optional().nullable(),
});

export const JdDecoderInputSchema = z.object({
  jobDescriptionText: z.string().min(100),
  // The link the posting was read from, kept with the job (Phase 3b).
  // Never fails the run: a link that is not one is ignored.
  link: z.string().trim().max(2000).optional().nullable(),
  // The job this is about (Phase 3c), kept on the member's account.
  jobId: z.string().uuid().optional().nullable(),
});

export const LinkedinBuilderInputSchema = z.object({
  workflowStage: z.enum(["resume_analysis", "career_suggestions", "generate_profile", "score_profile", "banner_prompt", "banner_image", "save_document", "update_profile"]),
  masterResumeArtifactId: z.string().uuid().optional(),
  masterResumeDocumentId: z.string().uuid().optional(),
  pastedResumeText: z.string().min(100).optional(),
  analysisContext: z.record(z.string(), z.any()).optional(),
  profileId: z.string().uuid().optional(),
  profileJson: z.record(z.string(), z.any()).optional(),
  targetRole: z.string().min(2).optional().nullable(),
  industry: z.string().min(2).optional().nullable(),
  industryTuning: z.string().optional().nullable(),
  secondaryRoles: z.array(z.string()).optional().nullable(),
  locationPref: z.string().optional().nullable(),
  tone: z.string().optional().nullable(),
  bannerPrompt: z.string().min(20).optional().nullable(),
  versionLabel: z.string().max(120).optional().nullable(),
});

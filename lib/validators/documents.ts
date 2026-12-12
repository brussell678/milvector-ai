import { z } from "zod";

export const DocumentExtractSchema = z.object({
  id: z.string().uuid(),
});

export const FitrepBulletsSchema = z.object({
  // Only the master resume, from the records in My Files (Legacy Bullets and
  // pasted records went with the classic page, AI Tools Phase 7).
  mode: z.literal("master_resume").optional().default("master_resume"),
  targetRole: z.string().optional().nullable(),
  // The member's own answers to an earlier build's gap questions (the chat,
  // AI Tools Phase 6b): a rebuild uses them as a source.
  memberAnswers: z.array(z.object({ question: z.string().max(600), answer: z.string().max(2000) })).max(20).optional(),
});

export const UploadMetaSchema = z.object({
  doc_type: z.enum(["FITREP", "EVAL", "VMET", "JST", "AWARD", "MASTER_RESUME", "RESUME_TEMPLATE", "TARGETED_RESUME", "LINKEDIN_PROFILE", "OTHER"]).default("FITREP"),
});

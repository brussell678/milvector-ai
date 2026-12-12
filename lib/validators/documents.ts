import { z } from "zod";

export const DocumentExtractSchema = z.object({
  id: z.string().uuid(),
});

export const FitrepBulletsSchema = z.object({
  mode: z.enum(["bullets", "master_resume"]).optional().default("bullets"),
  documentId: z.string().uuid().optional(),
  pastedText: z.string().min(50).optional(),
  vmetText: z.string().min(100).max(40000).optional(),
  jstText: z.string().min(50).max(40000).optional(),
  fitrepsText: z.string().min(150).max(120000).optional(),
  awardsText: z.string().min(50).max(60000).optional(),
  targetRole: z.string().optional().nullable(),
  // The member's own answers to an earlier build's gap questions (the chat,
  // AI Tools Phase 6b): a rebuild uses them as a source.
  memberAnswers: z.array(z.object({ question: z.string().max(600), answer: z.string().max(2000) })).max(20).optional(),
});

export const UploadMetaSchema = z.object({
  doc_type: z.enum(["FITREP", "EVAL", "VMET", "JST", "AWARD", "MASTER_RESUME", "RESUME_TEMPLATE", "TARGETED_RESUME", "LINKEDIN_PROFILE", "OTHER"]).default("FITREP"),
});

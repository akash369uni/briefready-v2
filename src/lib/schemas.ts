import { z } from 'zod';

export const PointLabelSchema = z.enum(['confirmed', 'unclear', 'missing']);

export const PointCategorySchema = z.enum([
  'deliverable',
  'features',
  'deadline',
  'content',
  'definition_of_done',
  'budget_constraints',
  'visual_style',
  'responsibilities',
]);

export const AiPointSchema = z.object({
  category: PointCategorySchema,
  title: z.string().min(1).max(120),
  summary: z.string().min(1).max(500),
  label: PointLabelSchema,
  quote: z.string().nullable().optional().default(null),
  vagueTerms: z.array(z.string()).optional().default([]),
  question: z.string().nullable().optional().default(null),
});

export const AiConflictSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().min(1).max(400),
  severity: z.enum(['high', 'medium']).default('high'),
  quoteA: z.string().min(1),
  quoteB: z.string().min(1),
  question: z.string().min(1).max(300),
});

export const AiExtractionResponseSchema = z.object({
  points: z.array(AiPointSchema).min(1).max(12),
  conflicts: z.array(AiConflictSchema).optional().default([]),
});

export type AiExtractionResponse = z.infer<typeof AiExtractionResponseSchema>;

export const MAX_INPUT_CHARS = 8000;

export const AnalyzeRequestSchema = z.object({
  requestText: z
    .string()
    .trim()
    .min(3, 'Please paste a client request (at least 3 characters).')
    .max(MAX_INPUT_CHARS, `Request text must be ${MAX_INPUT_CHARS} characters or fewer.`),
  replyText: z
    .string()
    .trim()
    .max(MAX_INPUT_CHARS, `Reply text must be ${MAX_INPUT_CHARS} characters or fewer.`)
    .optional(),
  previousPoints: z.array(z.any()).optional(),
  previousConflicts: z.array(z.any()).optional(),
  previousTurns: z.array(z.any()).optional(),
  previousScopeCreepAlerts: z.array(z.any()).optional(),
  replyHistory: z.array(z.string().max(MAX_INPUT_CHARS)).max(20).optional(),
});

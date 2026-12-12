import { z } from 'zod'
export const legalVersionSchema = z
  .object({
    version: z.string().regex(/^[a-zA-Z0-9._-]{1,64}$/),
    policy: z.string().trim().min(30).max(30000),
    consent: z.string().trim().min(30).max(15000),
    retentionDays: z.number().int().min(1).max(3650),
  })
  .strict()
export const inquirySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    contact: z.string().trim().min(3).max(200),
    message: z.string().trim().min(5).max(5000),
    consent: z.literal(true),
    version: z.string().min(1).max(64),
    website: z.literal(''),
  })
  .strict()
export const inquiryStatusSchema = z
  .object({ status: z.enum(['NEW', 'IN_PROGRESS', 'CLOSED']) })
  .strict()

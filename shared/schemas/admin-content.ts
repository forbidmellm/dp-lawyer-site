import { z } from 'zod'

const base = z.object({
  slug: z
    .string()
    .min(1)
    .max(160)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(1).max(200),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
})
const mediaPath = z
  .string()
  .regex(
    /^\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  )
  .nullable()
const seo = {
  seoTitle: z.string().max(200).nullable(),
  seoDescription: z.string().max(500).nullable(),
}
export const practiceSchema = base
  .extend({
    description: z.string().max(2000),
    content: z.string().max(100000),
    image: mediaPath,
    sortOrder: z.number().int().min(0).max(100000),
    ...seo,
  })
  .strict()
export const publicationSchema = base
  .extend({
    excerpt: z.string().max(2000),
    content: z.string().max(100000),
    coverImage: mediaPath,
    publishedAt: z.iso.datetime({ offset: true }).nullable(),
    ...seo,
  })
  .strict()
export const caseSchema = base
  .extend({
    situation: z.string().max(20000),
    legalPosition: z.string().max(20000),
    result: z.string().max(20000),
    practiceAreaId: z.number().int().positive().nullable(),
    publishedAt: z.iso.datetime({ offset: true }).nullable(),
  })
  .strict()
export const contentKindSchema = z.enum(['practice', 'publications', 'cases'])

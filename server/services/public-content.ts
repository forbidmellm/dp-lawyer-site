import { richTextNodes } from './rich-text'
import { z } from 'zod'
import { openDatabase } from '../db/database'
import { createPublicContentRepository } from '../repositories/public-content'

const kindSchema = z.enum(['practice', 'publications', 'cases'])
const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
})
const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(160)
let repository: ReturnType<typeof createPublicContentRepository> | undefined
function getRepository() {
  repository ??= createPublicContentRepository(openDatabase().db)
  return repository
}
export function listPublicContent(kind: unknown, query: unknown) {
  const parsedKind = kindSchema.safeParse(kind)
  if (!parsedKind.success)
    throw createError({ statusCode: 404, message: 'Not Found' })
  const parsedQuery = paginationSchema.safeParse(query)
  if (!parsedQuery.success)
    throw createError({ statusCode: 400, message: 'Invalid pagination' })
  return getRepository().list(parsedKind.data, parsedQuery.data)
}
export function findPublicContent(kind: unknown, slug: unknown) {
  const parsedKind = kindSchema.safeParse(kind)
  const parsedSlug = slugSchema.safeParse(slug)
  if (!parsedKind.success || !parsedSlug.success)
    throw createError({ statusCode: 404, message: 'Not Found' })
  const item = getRepository().find(parsedKind.data, parsedSlug.data)
  if (!item) throw createError({ statusCode: 404, message: 'Not Found' })
  if ('content' in item)
    return {
      ...item,
      content: undefined,
      richContent: richTextNodes(item.content),
    }
  return item
}

import { getMediaService } from './media'
import {
  caseSchema,
  contentKindSchema,
  practiceSchema,
  publicationSchema,
} from '../../shared/schemas/admin-content'
import { openDatabase } from '../db/database'
import { createAdminContentRepository } from '../repositories/admin-content'
import { sanitizeRichText } from './rich-text'

let repository: ReturnType<typeof createAdminContentRepository> | undefined
function getRepository() {
  repository ??= createAdminContentRepository(openDatabase().db)
  return repository
}
function parseKind(kind: unknown) {
  const parsed = contentKindSchema.safeParse(kind)
  if (!parsed.success)
    throw createError({ statusCode: 404, message: 'Not Found' })
  return parsed.data
}
function parseId(id: string | undefined): number {
  const value = Number(id)
  if (!Number.isSafeInteger(value) || value <= 0)
    throw createError({ statusCode: 404, message: 'Not Found' })
  return value
}
export function listAdminContent(kind: unknown) {
  return getRepository().list(parseKind(kind))
}
export function findAdminContent(kind: unknown, rawId: string | undefined) {
  const item = getRepository().find(parseKind(kind), parseId(rawId))
  if (!item) throw createError({ statusCode: 404, message: 'Not Found' })
  return item
}
export function saveAdminContent(
  rawKind: unknown,
  input: unknown,
  rawId?: string,
) {
  const kind = parseKind(rawKind)
  const id = rawId === undefined ? undefined : parseId(rawId)
  if (id !== undefined && !getRepository().find(kind, id))
    throw createError({ statusCode: 404, message: 'Not Found' })
  try {
    switch (kind) {
      case 'practice': {
        const parsed = practiceSchema.safeParse(input)
        if (!parsed.success)
          throw createError({
            statusCode: 400,
            message: 'Invalid content',
          })
        if (
          parsed.data.image &&
          !getMediaService().exists(
            parsed.data.image.slice('/api/media/'.length),
          )
        )
          throw createError({ statusCode: 400, message: 'Unknown image' })
        return getRepository().savePractice(
          { ...parsed.data, content: sanitizeRichText(parsed.data.content) },
          id,
        )
      }
      case 'publications': {
        const parsed = publicationSchema.safeParse(input)
        if (!parsed.success)
          throw createError({
            statusCode: 400,
            message: 'Invalid content',
          })
        if (
          parsed.data.coverImage &&
          !getMediaService().exists(
            parsed.data.coverImage.slice('/api/media/'.length),
          )
        )
          throw createError({ statusCode: 400, message: 'Unknown image' })
        const publishedAt =
          parsed.data.status === 'PUBLISHED'
            ? (parsed.data.publishedAt ?? new Date().toISOString())
            : parsed.data.publishedAt
        return getRepository().savePublication(
          {
            ...parsed.data,
            publishedAt,
            content: sanitizeRichText(parsed.data.content),
          },
          id,
        )
      }
      case 'cases': {
        const parsed = caseSchema.safeParse(input)
        if (!parsed.success)
          throw createError({
            statusCode: 400,
            message: 'Invalid content',
          })
        const publishedAt =
          parsed.data.status === 'PUBLISHED'
            ? (parsed.data.publishedAt ?? new Date().toISOString())
            : parsed.data.publishedAt
        return getRepository().saveCase({ ...parsed.data, publishedAt }, id)
      }
    }
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('UNIQUE constraint failed')
    )
      throw createError({
        statusCode: 409,
        message: 'Slug already exists',
      })
    if (
      error instanceof Error &&
      error.message.includes('FOREIGN KEY constraint failed')
    )
      throw createError({
        statusCode: 400,
        message: 'Invalid practice area',
      })
    throw error
  }
}

import {
  inquirySchema,
  inquiryStatusSchema,
  legalVersionSchema,
} from '../../shared/schemas/inquiries'
import { openDatabase } from '../db/database'
import { createInquiryRepository } from '../repositories/inquiries'
let repository: ReturnType<typeof createInquiryRepository> | undefined
let attempts = 0
let windowStart = 0
function getRepository() {
  repository ??= createInquiryRepository(openDatabase().db)
  return repository
}
function idValue(raw: string | undefined) {
  const id = Number(raw)
  if (!Number.isSafeInteger(id) || id <= 0)
    throw createError({ statusCode: 404, message: 'Not Found' })
  return id
}
export function currentLegal() {
  return getRepository().currentLegal() ?? null
}
export function publishLegal(input: unknown) {
  const parsed = legalVersionSchema.safeParse(input)
  if (!parsed.success)
    throw createError({ statusCode: 400, message: 'Invalid document' })
  try {
    return getRepository().addLegal(parsed.data, Date.now())
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('UNIQUE constraint failed')
    )
      throw createError({ statusCode: 409, message: 'Version already exists' })
    throw error
  }
}
export function submitInquiry(input: unknown) {
  const now = Date.now()
  if (now - windowStart >= 60000 || windowStart === 0) {
    windowStart = now
    attempts = 0
  }
  if (attempts >= 10)
    throw createError({ statusCode: 429, message: 'Too many requests' })
  attempts += 1
  const legal = getRepository().currentLegal()
  if (!legal)
    throw createError({ statusCode: 503, message: 'Form unavailable' })
  const parsed = inquirySchema.safeParse(input)
  if (!parsed.success || parsed.data.version !== legal.version)
    throw createError({
      statusCode: 400,
      message: 'Invalid inquiry or consent',
    })
  getRepository().create(parsed.data, legal, now)
  return { accepted: true }
}
export function listInquiries() {
  getRepository().purge(Date.now())
  return getRepository().list()
}
export function updateInquiry(rawId: string | undefined, input: unknown) {
  const parsed = inquiryStatusSchema.safeParse(input)
  if (!parsed.success)
    throw createError({ statusCode: 400, message: 'Invalid status' })
  if (getRepository().update(idValue(rawId), parsed.data.status).length === 0)
    throw createError({ statusCode: 404, message: 'Not Found' })
  return { updated: true }
}
export function deleteInquiry(rawId: string | undefined) {
  if (getRepository().remove(idValue(rawId)).length === 0)
    throw createError({ statusCode: 404, message: 'Not Found' })
  return { deleted: true }
}
export function purgeInquiries() {
  return getRepository().purge(Date.now())
}

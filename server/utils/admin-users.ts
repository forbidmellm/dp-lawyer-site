import {
  AdminConflictError,
  AdminNotFoundError,
  InvalidCredentialsError,
  RateLimitError,
} from '../services/auth-core'
export function mapAdminError(error: unknown): never {
  if (error instanceof RateLimitError)
    throw createError({ statusCode: 429, message: 'Too many attempts' })
  if (error instanceof AdminConflictError)
    throw createError({
      statusCode: 409,
      message: 'Operation conflicts with account state',
    })
  if (error instanceof AdminNotFoundError)
    throw createError({ statusCode: 404, message: 'Administrator not found' })
  if (error instanceof InvalidCredentialsError)
    throw createError({ statusCode: 400, message: 'Invalid credentials' })
  throw error
}
export function parseAdminId(id: string | undefined): number {
  if (!id || !/^[1-9][0-9]*$/.test(id))
    throw createError({ statusCode: 400, message: 'Invalid ID' })
  const value = Number(id)
  if (!Number.isSafeInteger(value))
    throw createError({ statusCode: 400, message: 'Invalid ID' })
  return value
}

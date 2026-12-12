import { openDatabase } from '../db/database'
import { createAuthService } from './auth-core'

let service: ReturnType<typeof createAuthService> | undefined
export function getAuthService() {
  service ??= createAuthService(openDatabase().db)
  return service
}
export const sessionCookie = 'admin_session'
export function applicationOrigin(): string {
  const origin = process.env.APP_ORIGIN
  if (!origin) throw new Error('APP_ORIGIN is required')
  const url = new URL(origin)
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin)
    throw new Error('APP_ORIGIN must be an origin')
  if (
    process.env.NODE_ENV === 'production' &&
    url.protocol !== 'https:' &&
    url.hostname !== 'localhost'
  )
    throw new Error('HTTPS required in production')
  return url.origin
}

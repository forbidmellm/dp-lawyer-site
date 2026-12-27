import { readBoundedJson } from '../../utils/read-bounded-json'
import { RateLimitError } from '../../services/auth-core'
import { z } from 'zod'
import {
  applicationOrigin,
  getAuthService,
  sessionCookie,
} from '../../services/auth'
const schema = z.object({
  username: z.string().min(1).max(64),
  password: z
    .string()
    .min(1)
    .max(72)
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72),
})
export default defineEventHandler(async (event) => {
  const body = schema.safeParse(await readBoundedJson(event, 4096))
  if (!body.success)
    throw createError({ statusCode: 400, message: 'Invalid input' })
  let token: string | null
  try {
    token = await getAuthService().login(body.data.username, body.data.password)
  } catch (error) {
    if (error instanceof RateLimitError)
      throw createError({ statusCode: 429, message: 'Too many attempts' })
    throw error
  }
  if (!token)
    throw createError({ statusCode: 401, message: 'Invalid credentials' })
  setCookie(event, sessionCookie, token, {
    httpOnly: true,
    secure: applicationOrigin().startsWith('https:'),
    sameSite: 'strict',
    path: '/',
    maxAge: 43200,
  })
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return {
    authenticated: true,
    mustChangePassword:
      getAuthService().getSession(token)?.mustChangePassword ?? false,
  }
})

import { adminChangePasswordSchema } from '../../../shared/schemas/admin-users'
import { getAuthService, sessionCookie } from '../../services/auth'
import { readBoundedJson } from '../../utils/read-bounded-json'
import { mapAdminError } from '../../utils/admin-users'
export default defineEventHandler(async (event) => {
  const session = getAuthService().getSession(getCookie(event, sessionCookie))
  if (!session) throw createError({ statusCode: 401, message: 'Unauthorized' })
  const body = adminChangePasswordSchema.safeParse(
    await readBoundedJson(event, 4096),
  )
  if (!body.success)
    throw createError({ statusCode: 400, message: 'Invalid input' })
  try {
    await getAuthService().changePassword(
      session.id,
      body.data.currentPassword,
      body.data.password,
    )
  } catch (error) {
    mapAdminError(error)
  }
  deleteCookie(event, sessionCookie, { path: '/' })
  return { changed: true }
})

import { adminStatusSchema } from '../../../../shared/schemas/admin-users'
import { getAuthService, sessionCookie } from '../../../services/auth'
import { readBoundedJson } from '../../../utils/read-bounded-json'
import { mapAdminError, parseAdminId } from '../../../utils/admin-users'
export default defineEventHandler(async (event) => {
  const id = parseAdminId(getRouterParam(event, 'id'))
  const body = adminStatusSchema.safeParse(await readBoundedJson(event, 4096))
  if (!body.success)
    throw createError({ statusCode: 400, message: 'Invalid input' })
  if (
    !body.data.isActive &&
    getAuthService().getSession(getCookie(event, sessionCookie))?.id === id
  )
    throw createError({
      statusCode: 409,
      message: 'Cannot disable own account',
    })
  try {
    getAuthService().setActive(id, body.data.isActive)
  } catch (error) {
    mapAdminError(error)
  }
  return { updated: true }
})

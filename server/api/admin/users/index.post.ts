import { adminCreateSchema } from '../../../../shared/schemas/admin-users'
import { getAuthService } from '../../../services/auth'
import { readBoundedJson } from '../../../utils/read-bounded-json'
import { mapAdminError } from '../../../utils/admin-users'
export default defineEventHandler(async (event) => {
  const body = adminCreateSchema.safeParse(await readBoundedJson(event, 4096))
  if (!body.success)
    throw createError({ statusCode: 400, message: 'Invalid input' })
  try {
    await getAuthService().createUser(body.data.username, body.data.password)
  } catch (error) {
    mapAdminError(error)
  }
  setResponseStatus(event, 201)
  return { created: true }
})

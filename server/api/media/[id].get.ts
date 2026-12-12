import { z } from 'zod'
import { getMediaService } from '../../services/media'
export default defineEventHandler(async (event) => {
  const id = z.uuid().safeParse(getRouterParam(event, 'id'))
  if (!id.success) throw createError({ statusCode: 404, message: 'Not Found' })
  const data = await getMediaService().read(id.data)
  if (!data) throw createError({ statusCode: 404, message: 'Not Found' })
  setResponseHeader(event, 'Content-Type', 'image/webp')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  setResponseHeader(
    event,
    'Content-Security-Policy',
    "default-src 'none'; sandbox",
  )
  return data
})

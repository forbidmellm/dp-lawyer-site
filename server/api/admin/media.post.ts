import { getMediaService } from '../../services/media'
import { maxImageBytes } from '../../services/media-core'
import { readBoundedBytes } from '../../utils/read-bounded-json'
export default defineEventHandler(async (event) => {
  const bytes = await readBoundedBytes(event, maxImageBytes)
  try {
    return await getMediaService().upload(bytes)
  } catch (error) {
    if (error instanceof Error && error.message === 'Image processing busy')
      throw createError({ statusCode: 503, message: 'Image processing busy' })
    throw createError({ statusCode: 400, message: 'Invalid image' })
  }
})

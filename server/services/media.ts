import { openDatabase } from '../db/database'
import { createMediaService } from './media-core'
let service: ReturnType<typeof createMediaService> | undefined
export function getMediaService() {
  service ??= createMediaService(openDatabase().db)
  return service
}

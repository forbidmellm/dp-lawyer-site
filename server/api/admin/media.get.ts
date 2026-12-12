import { getMediaService } from '../../services/media'
export default defineEventHandler(() => getMediaService().list())

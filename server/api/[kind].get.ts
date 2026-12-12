import { listPublicContent } from '../services/public-content'

export default defineEventHandler((event) =>
  listPublicContent(getRouterParam(event, 'kind'), getQuery(event)),
)

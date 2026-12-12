import { findPublicContent } from '../../services/public-content'

export default defineEventHandler((event) =>
  findPublicContent(
    getRouterParam(event, 'kind'),
    getRouterParam(event, 'slug'),
  ),
)

import { findAdminContent } from '../../../services/admin-content'
export default defineEventHandler((event) =>
  findAdminContent(getRouterParam(event, 'kind'), getRouterParam(event, 'id')),
)

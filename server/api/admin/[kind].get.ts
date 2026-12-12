import { listAdminContent } from '../../services/admin-content'
export default defineEventHandler((event) =>
  listAdminContent(getRouterParam(event, 'kind')),
)

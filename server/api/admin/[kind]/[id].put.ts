import { saveAdminContent } from '../../../services/admin-content'
import { readBoundedJson } from '../../../utils/read-bounded-json'
export default defineEventHandler(async (event) =>
  saveAdminContent(
    getRouterParam(event, 'kind'),
    await readBoundedJson(event, 128000),
    getRouterParam(event, 'id'),
  ),
)

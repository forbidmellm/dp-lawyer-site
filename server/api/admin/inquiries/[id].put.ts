import { updateInquiry } from '../../../services/inquiries'
import { readBoundedJson } from '../../../utils/read-bounded-json'
export default defineEventHandler(async (event) =>
  updateInquiry(
    getRouterParam(event, 'id'),
    await readBoundedJson(event, 1000),
  ),
)

import { publishLegal } from '../../services/inquiries'
import { readBoundedJson } from '../../utils/read-bounded-json'
export default defineEventHandler(async (event) =>
  publishLegal(await readBoundedJson(event, 60000)),
)

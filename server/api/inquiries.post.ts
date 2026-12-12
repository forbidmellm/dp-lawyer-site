import { submitInquiry } from '../services/inquiries'
import { readBoundedJson } from '../utils/read-bounded-json'
export default defineEventHandler(async (event) =>
  submitInquiry(await readBoundedJson(event, 10000)),
)

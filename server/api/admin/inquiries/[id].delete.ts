import { deleteInquiry } from '../../../services/inquiries'
export default defineEventHandler((event) =>
  deleteInquiry(getRouterParam(event, 'id')),
)

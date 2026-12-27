import { getAuthService, sessionCookie } from '../../../services/auth'
export default defineEventHandler((event) => ({
  currentId: getAuthService().getSession(getCookie(event, sessionCookie))?.id,
  users: getAuthService().listUsers(),
}))

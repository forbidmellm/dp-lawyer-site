import { getAuthService, sessionCookie } from '../../services/auth'
export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const session = getAuthService().getSession(getCookie(event, sessionCookie))
  return {
    authenticated: Boolean(session),
    mustChangePassword: session?.mustChangePassword ?? false,
  }
})

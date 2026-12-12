import { getAuthService, sessionCookie } from '../../services/auth'
export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return {
    authenticated: getAuthService().isAuthenticated(
      getCookie(event, sessionCookie),
    ),
  }
})

import { getAuthService, sessionCookie } from '../../services/auth'
export default defineEventHandler((event) => {
  getAuthService().logout(getCookie(event, sessionCookie))
  deleteCookie(event, sessionCookie, { path: '/' })
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { authenticated: false }
})

import {
  applicationOrigin,
  getAuthService,
  sessionCookie,
} from '../services/auth'

export default defineEventHandler((event) => {
  if (
    process.env.APP_ORIGIN?.startsWith('http://') &&
    process.env.NODE_ENV === 'production' &&
    process.env.APP_ORIGIN !== 'http://localhost'
  ) {
    const pathname = decodeURIComponent(
      getRequestURL(event).pathname,
    ).toLowerCase()
    if (
      !['GET', 'HEAD'].includes(event.method) ||
      /^\/(admin|api\/(admin|auth|inquiries))(\/|$)/.test(pathname)
    )
      throw createError({ statusCode: 403 })
  }
  const path = getRequestURL(event).pathname.replace(/\/+$/, '') || '/'
  if (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path === '/api/admin' ||
    path.startsWith('/api/admin/')
  )
    setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  const isAdminApi = path === '/api/admin' || path.startsWith('/api/admin/')
  const isAdminPage =
    path === '/admin' || (path.startsWith('/admin/') && path !== '/admin/login')
  const isAuthApi = path.startsWith('/api/auth/') || path === '/api/inquiries'
  if (
    (isAdminApi || isAuthApi) &&
    !['GET', 'HEAD', 'OPTIONS'].includes(event.method)
  ) {
    if (getRequestHeader(event, 'origin') !== applicationOrigin())
      throw createError({ statusCode: 403, message: 'Forbidden' })
  }
  const isChangePassword = path === '/api/auth/change-password'
  if (!isAdminApi && !isAdminPage && !isChangePassword) return undefined
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const session = getAuthService().getSession(getCookie(event, sessionCookie))
  if (!session) {
    if (isAdminApi || isChangePassword)
      throw createError({ statusCode: 401, message: 'Unauthorized' })
    return sendRedirect(event, '/admin/login', 302)
  }
  if (
    session.mustChangePassword &&
    path !== '/admin/change-password' &&
    !isChangePassword
  ) {
    if (isAdminApi)
      throw createError({
        statusCode: 403,
        message: 'Password change required',
      })
    return sendRedirect(event, '/admin/change-password', 302)
  }
  return undefined
})

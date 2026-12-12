import { siteOrigin } from '../../shared/utils/site-origin'
import { openDatabase } from '../db/database'
import { createInquiryRepository } from '../repositories/inquiries'
import { sitemapPaths, sitemapXml } from '../repositories/sitemap'
let connection: ReturnType<typeof openDatabase> | undefined
export default defineEventHandler((event) => {
  const origin = siteOrigin(useRuntimeConfig(event).public.siteUrl)
  if (!origin)
    throw createError({
      statusCode: 503,
      message: 'Site URL is not configured',
    })
  connection ??= openDatabase()
  const legal = createInquiryRepository(connection.db).currentLegal()
  const paths = sitemapPaths(connection.db, Boolean(legal))
  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  return sitemapXml(origin, paths)
})

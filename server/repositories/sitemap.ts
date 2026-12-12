import { eq } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { courtCases, practiceAreas, publications } from '../db/schema'

const maximumUrls = 50000
export function sitemapPaths(
  db: BetterSQLite3Database,
  hasLegal: boolean,
): string[] {
  const paths = ['/', '/practice', '/publications', '/cases']
  if (hasLegal) paths.push('/privacy', '/consent')
  const add = (kind: string, rows: { slug: string }[]) => {
    if (paths.length + rows.length > maximumUrls)
      throw new Error('Sitemap limit exceeded')
    paths.push(...rows.map((row) => `/${kind}/${encodeURIComponent(row.slug)}`))
  }
  add(
    'practice',
    db
      .select({ slug: practiceAreas.slug })
      .from(practiceAreas)
      .where(eq(practiceAreas.status, 'PUBLISHED'))
      .limit(maximumUrls - paths.length + 1)
      .all(),
  )
  add(
    'publications',
    db
      .select({ slug: publications.slug })
      .from(publications)
      .where(eq(publications.status, 'PUBLISHED'))
      .limit(maximumUrls - paths.length + 1)
      .all(),
  )
  add(
    'cases',
    db
      .select({ slug: courtCases.slug })
      .from(courtCases)
      .where(eq(courtCases.status, 'PUBLISHED'))
      .limit(maximumUrls - paths.length + 1)
      .all(),
  )
  return paths
}
export function sitemapXml(origin: string, paths: string[]): string {
  const escape = (value: string) =>
    value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&apos;')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((path) => `<url><loc>${escape(origin + path)}</loc></url>`).join('')}</urlset>`
}

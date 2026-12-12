import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { applyMigrations, openDatabase } from '../server/db/database.ts'
import { sitemapPaths, sitemapXml } from '../server/repositories/sitemap.ts'
import { canonicalUrl, siteOrigin } from '../shared/utils/site-origin.ts'

test('карта содержит только опубликованные материалы и не доверяет поддельному адресу', () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-map-'))
  const connection = openDatabase(join(directory, 'db.sqlite'))
  try {
    applyMigrations(connection.db)
    const insert = connection.sqlite.prepare(
      'INSERT INTO publications (slug,title,status) VALUES (?,?,?)',
    )
    insert.run('public', 'Public', 'PUBLISHED')
    insert.run('draft', 'Draft', 'DRAFT')
    insert.run('archived', 'Archived', 'ARCHIVED')
    connection.sqlite
      .prepare('INSERT INTO practice_areas (slug,title,status) VALUES (?,?,?)')
      .run('sample', 'Sample', 'PUBLISHED')
    let paths = sitemapPaths(connection.db, false)
    assert.ok(paths.includes('/practice/sample'))
    assert.ok(!paths.includes('/practice'))
    assert.ok(paths.includes('/publications/public'))
    assert.ok(!paths.includes('/publications/draft'))
    assert.ok(!paths.includes('/publications/archived'))
    assert.ok(!paths.includes('/privacy'))
    connection.sqlite
      .prepare('UPDATE publications SET status=? WHERE slug=?')
      .run('ARCHIVED', 'public')
    paths = sitemapPaths(connection.db, true)
    assert.ok(!paths.includes('/publications/public'))
    assert.ok(paths.includes('/privacy'))
    assert.ok(
      sitemapXml('https://example.invalid', paths).includes(
        '<loc>https://example.invalid/</loc>',
      ),
    )
    assert.equal(
      canonicalUrl('https://example.invalid', '/practice'),
      'https://example.invalid/practice',
    )
    assert.equal(
      canonicalUrl('https://example.invalid', '//evil.invalid'),
      null,
    )
    assert.equal(siteOrigin('https://example.invalid/path'), null)
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

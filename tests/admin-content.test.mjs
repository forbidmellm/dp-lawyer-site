import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { applyMigrations, openDatabase } from '../server/db/database.ts'
import { createAdminContentRepository } from '../server/repositories/admin-content.ts'
import { createPublicContentRepository } from '../server/repositories/public-content.ts'
import {
  sanitizeRichText,
  richTextNodes,
} from '../server/services/rich-text.ts'
import {
  practiceSchema,
  publicationSchema,
  caseSchema,
} from '../shared/schemas/admin-content.ts'

test('администратор публикует и архивирует материалы с безопасной разметкой', () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-admin-content-'))
  const connection = openDatabase(join(directory, 'content.db'))
  try {
    applyMigrations(connection.db)
    const admin = createAdminContentRepository(connection.db)
    const publicContent = createPublicContentRepository(connection.db)
    const clean = sanitizeRichText(
      '<p onclick="alert(1)">Текст <strong>жирный</strong><script>alert(1)</script><img src=x onerror=alert(1)></p>',
    )
    assert.equal(clean, '<p>Текст <strong>жирный</strong></p>')
    assert.ok(
      !JSON.stringify(
        richTextNodes('<script>alert(1)</script><p>Безопасно</p>'),
      ).includes('alert'),
    )
    const common = { slug: 'test', title: 'Тест', status: 'PUBLISHED' }
    const practice = practiceSchema.parse({
      ...common,
      description: '',
      content: clean,
      image: null,
      sortOrder: 1,
      seoTitle: null,
      seoDescription: null,
    })
    const publication = publicationSchema.parse({
      ...common,
      excerpt: '',
      content: clean,
      coverImage: null,
      publishedAt: null,
      seoTitle: null,
      seoDescription: null,
    })
    const courtCase = caseSchema.parse({
      ...common,
      situation: '',
      legalPosition: '',
      result: '',
      practiceAreaId: null,
      publishedAt: null,
    })
    const rows = [
      admin.savePractice(practice),
      admin.savePublication(publication),
      admin.saveCase(courtCase),
    ]
    for (const kind of ['practice', 'publications', 'cases'])
      assert.equal(publicContent.find(kind, 'test')?.title, 'Тест')
    assert.throws(() => admin.savePractice(practice))
    assert.equal(
      practiceSchema.safeParse({ ...practice, slug: '../unsafe' }).success,
      false,
    )
    admin.savePractice({ ...practice, status: 'ARCHIVED' }, rows[0].id)
    admin.savePublication({ ...publication, status: 'ARCHIVED' }, rows[1].id)
    admin.saveCase({ ...courtCase, status: 'ARCHIVED' }, rows[2].id)
    for (const kind of ['practice', 'publications', 'cases'])
      assert.equal(publicContent.find(kind, 'test'), undefined)
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

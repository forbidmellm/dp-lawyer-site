import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { applyMigrations, openDatabase } from '../server/db/database.ts'
import { createPublicContentRepository } from '../server/repositories/public-content.ts'

test('публичные запросы скрывают черновики и архивы каждого типа', () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-content-'))
  const connection = openDatabase(join(directory, 'content.db'))
  try {
    applyMigrations(connection.db)
    const tables = [
      ['practice', 'practice_areas'],
      ['publications', 'publications'],
      ['cases', 'court_cases'],
    ]
    const repository = createPublicContentRepository(connection.db)
    for (const [kind, table] of tables) {
      const insert = connection.sqlite.prepare(
        `INSERT INTO ${table} (slug, title, status) VALUES (?, ?, ?)`,
      )
      insert.run('published', 'Published', 'PUBLISHED')
      insert.run('draft', 'Draft', 'DRAFT')
      insert.run('archived', 'Archived', 'ARCHIVED')
      assert.throws(() => insert.run('published', 'Duplicate', 'PUBLISHED'))
      assert.deepEqual(
        repository
          .list(kind, { limit: 20, offset: 0 })
          .map((item) => item.slug),
        ['published'],
      )
      assert.equal(repository.list(kind, { limit: 1, offset: 1 }).length, 0)
      assert.equal(repository.find(kind, 'published')?.title, 'Published')
      assert.equal(repository.find(kind, 'draft'), undefined)
      assert.equal(repository.find(kind, 'archived'), undefined)
      assert.equal(repository.find(kind, 'missing'), undefined)
    }
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

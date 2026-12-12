import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { applyMigrations, openDatabase } from '../server/db/database.ts'

test('миграции повторяемы и данные сохраняются после повторного открытия', () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-db-'))
  const path = join(directory, 'database.db')
  try {
    const first = openDatabase(path)
    applyMigrations(first.db)
    first.sqlite
      .prepare('INSERT INTO app_metadata (key, value) VALUES (?, ?)')
      .run('test', 'value')
    const migrationCount = first.sqlite
      .prepare('SELECT count(*) AS count FROM __drizzle_migrations')
      .get().count
    first.sqlite.close()
    const second = openDatabase(path)
    try {
      applyMigrations(second.db)
      assert.deepEqual(
        second.sqlite
          .prepare('SELECT value FROM app_metadata WHERE key = ?')
          .get('test'),
        { value: 'value' },
      )
      assert.equal(
        second.sqlite
          .prepare('SELECT count(*) AS count FROM __drizzle_migrations')
          .get().count,
        migrationCount,
      )
    } finally {
      second.sqlite.close()
    }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

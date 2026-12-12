import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { applyMigrations, openDatabase } from '../server/db/database.ts'
import { createBackup, restoreBackup } from '../server/services/backup-core.ts'

test('резервирует работающую WAL-базу с медиа и проверяет восстановление', async () => {
  const root = await mkdtemp(join(tmpdir(), 'site-backup-test-'))
  const data = join(root, 'data')
  const backup = join(root, 'backup')
  const restored = join(root, 'restored')
  await mkdir(data)
  await mkdir(join(data, 'uploads'))
  const filename = '12345678-1234-4123-8123-123456789abc.webp'
  await writeFile(join(data, 'uploads', filename), 'image')
  const connection = openDatabase(join(data, 'database.db'))
  try {
    applyMigrations(connection.db)
    connection.sqlite
      .prepare(
        'INSERT INTO media_files (id, filename, size, created_at) VALUES (?, ?, ?, ?)',
      )
      .run('id', filename, 5, '2026-01-01')
    connection.sqlite
      .prepare('INSERT INTO app_metadata (key, value) VALUES (?, ?)')
      .run('wal', 'retained')
    await createBackup(data, backup)
    await restoreBackup(backup, restored)
    const result = openDatabase(join(restored, 'database.db'))
    try {
      assert.deepEqual(
        result.sqlite
          .prepare('SELECT value FROM app_metadata WHERE key = ?')
          .get('wal'),
        { value: 'retained' },
      )
      assert.equal(
        await readFile(join(restored, 'uploads', filename), 'utf8'),
        'image',
      )
    } finally {
      result.sqlite.close()
    }
    await assert.rejects(restoreBackup(backup, restored))
    await unlink(join(backup, 'uploads', filename))
    await assert.rejects(restoreBackup(backup, join(root, 'missing')))
    await assert.rejects(readFile(join(root, 'missing', 'database.db')))
  } finally {
    connection.sqlite.close()
  }
})

import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { applyMigrations, openDatabase } from '../server/db/database.ts'
import { createAuthService } from '../server/services/auth-core.ts'

test('администратор, сессия, отзыв и ограничение попыток', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-auth-'))
  const connection = openDatabase(join(directory, 'db.sqlite'))
  let time = 1700000000000
  try {
    applyMigrations(connection.db)
    const auth = createAuthService(connection.db, () => time)
    await auth.createAdministrator('admin', 'test-password-123')
    const row = connection.sqlite
      .prepare('SELECT password_hash FROM admin_users')
      .get()
    assert.notEqual(row.password_hash, 'test-password-123')
    await assert.rejects(
      auth.createAdministrator('another', 'test-password-456'),
    )
    assert.equal(await auth.login('admin', 'wrong-password'), null)
    const token = await auth.login('admin', 'test-password-123')
    assert.ok(token)
    assert.equal(auth.isAuthenticated(token), true)
    assert.notEqual(
      connection.sqlite.prepare('SELECT token_hash FROM admin_sessions').get()
        .token_hash,
      token,
    )
    auth.logout(token)
    assert.equal(auth.isAuthenticated(token), false)
    const expired = await auth.login('admin', 'test-password-123')
    time += 12 * 60 * 60 * 1000
    assert.equal(auth.isAuthenticated(expired), false)
    for (let i = 0; i < 5; i++)
      assert.equal(await auth.login('admin', 'bad'), null)
    await assert.rejects(
      auth.login('admin', 'test-password-123'),
      /Rate limited/,
    )
    time += 15 * 60 * 1000
    assert.ok(await auth.login('admin', 'test-password-123'))
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
}, 30000)

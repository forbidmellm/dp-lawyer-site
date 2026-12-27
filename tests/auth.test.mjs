import assert from 'node:assert/strict'
import {
  mkdtempSync,
  rmSync,
  cpSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { eq } from 'drizzle-orm'
import { hash } from 'bcryptjs'
import { createHash } from 'node:crypto'
import { applyMigrations, openDatabase } from '../server/db/database.ts'
import { adminUsers } from '../server/db/schema.ts'
import { createAuthService } from '../server/services/auth-core.ts'

test('персональные учётные записи, ограничения и отзыв сессий', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-auth-'))
  const connection = openDatabase(join(directory, 'db.sqlite'))
  let time = 1700000000000
  try {
    applyMigrations(connection.db)
    const auth = createAuthService(connection.db, () => time)
    await auth.createAdministrator('admin', 'test-password-123')
    await assert.rejects(
      auth.createAdministrator('another', 'test-password-456'),
    )
    await auth.createUser('another', 'test-password-456')
    await assert.rejects(auth.createUser('another', 'test-password-456'))
    const users = auth.listUsers()
    assert.deepEqual(
      users.map((u) => u.username),
      ['admin', 'another'],
    )
    assert.equal('passwordHash' in users[0], false)
    assert.equal(users[0].mustChangePassword, false)
    assert.equal(users[1].mustChangePassword, true)
    const userId = users[1].id
    const one = await auth.login('admin', 'test-password-123')
    const two = await auth.login('another', 'test-password-456')
    assert.ok(one && two)
    assert.equal(auth.getSession(two)?.id, userId)
    assert.equal(auth.getSession(two)?.mustChangePassword, true)
    await assert.rejects(
      auth.changePassword(userId, 'wrong-password', 'new-test-password'),
    )
    await auth.changePassword(userId, 'test-password-456', 'new-test-password')
    assert.equal(auth.isAuthenticated(two), false)
    const changed = await auth.login('another', 'new-test-password')
    assert.equal(auth.getSession(changed)?.mustChangePassword, false)
    await auth.resetPassword(userId, 'reset-password-123')
    assert.equal(auth.isAuthenticated(changed), false)
    assert.equal(await auth.login('another', 'new-test-password'), null)
    const reset = await auth.login('another', 'reset-password-123')
    assert.equal(auth.getSession(reset)?.mustChangePassword, true)
    auth.setActive(userId, false)
    assert.equal(auth.isAuthenticated(reset), false)
    assert.equal(await auth.login('another', 'reset-password-123'), null)
    assert.throws(() => auth.setActive(users[0].id, false))
    auth.setActive(userId, true)
    assert.ok(await auth.login('another', 'reset-password-123'))
    assert.ok(auth.isAuthenticated(one))
    auth.logout(one)
    assert.equal(auth.isAuthenticated(one), false)
    for (let i = 0; i < 5; i++)
      assert.equal(await auth.login('admin', 'wrong'), null)
    await assert.rejects(
      auth.login('admin', 'test-password-123'),
      /Rate limited/,
    )
    assert.ok(await auth.login('another', 'reset-password-123'))
    time += 15 * 60 * 1000
    assert.ok(await auth.login('admin', 'test-password-123'))
    time += 12 * 60 * 60 * 1000
    assert.equal(auth.isAuthenticated(reset), false)
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
}, 30000)

test('миграция сохраняет существующего администратора и его сессию', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-auth-migration-'))
  const migrations = join(directory, 'migrations')
  cpSync('server/db/migrations', migrations, { recursive: true })
  const journalPath = join(migrations, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8'))
  journal.entries = journal.entries.filter((entry) => entry.idx <= 5)
  writeFileSync(journalPath, JSON.stringify(journal))
  const connection = openDatabase(join(directory, 'db.sqlite'))
  try {
    applyMigrations(connection.db, migrations)
    const oldHash = await hash('legacy123', 12)
    const oldToken = 'a'.repeat(43)
    const oldTokenHash = createHash('sha256').update(oldToken).digest('hex')
    connection.sqlite
      .prepare(
        'INSERT INTO admin_users (id, username, password_hash) VALUES (1, ?, ?)',
      )
      .run('legacy', oldHash)
    connection.sqlite
      .prepare(
        'INSERT INTO admin_sessions (token_hash, user_id, expires_at) VALUES (?, 1, ?)',
      )
      .run(oldTokenHash, 2000000000000)
    applyMigrations(connection.db)
    const user = connection.db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.id, 1))
      .get()
    assert.equal(user?.username, 'legacy')
    assert.equal(user?.passwordHash, oldHash)
    const auth = createAuthService(connection.db)
    assert.equal(auth.isAuthenticated(oldToken), true)
    assert.ok(await auth.login('legacy', 'legacy123'))
    assert.equal(user?.isActive, true)
    assert.equal(user?.mustChangePassword, false)
    assert.equal(
      connection.sqlite.prepare('SELECT user_id FROM admin_sessions').get()
        .user_id,
      1,
    )
    assert.throws(() =>
      connection.sqlite
        .prepare(
          'INSERT INTO admin_users (username, password_hash) VALUES (?, ?)',
        )
        .run('legacy', 'hash'),
    )
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

test('восстановление атомарно отзывает сессии и разблокирует пользователя', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-auth-recovery-'))
  const connection = openDatabase(join(directory, 'db.sqlite'))
  try {
    applyMigrations(connection.db)
    const auth = createAuthService(connection.db)
    await auth.createAdministrator('admin', 'test-password-123')
    await auth.createUser('other', 'test-password-456')
    const id = auth.listUsers()[1].id
    const token = await auth.login('other', 'test-password-456')
    assert.ok(token)
    connection.sqlite
      .prepare(
        'UPDATE admin_users SET is_active = 0, must_change_password = 0 WHERE id = ?',
      )
      .run(id)
    const before = connection.sqlite
      .prepare(
        'SELECT password_hash, is_active, must_change_password FROM admin_users WHERE id = ?',
      )
      .get(id)
    connection.sqlite
      .exec(`CREATE TRIGGER reject_recovery BEFORE DELETE ON admin_sessions
      BEGIN SELECT RAISE(ABORT, 'recovery failure'); END`)
    await assert.rejects(auth.recoverAdministrator('other', 'new-password-123'))
    assert.deepEqual(
      connection.sqlite
        .prepare(
          'SELECT password_hash, is_active, must_change_password FROM admin_users WHERE id = ?',
        )
        .get(id),
      before,
    )
    assert.equal(
      connection.sqlite
        .prepare(
          'SELECT count(*) AS count FROM admin_sessions WHERE user_id = ?',
        )
        .get(id).count,
      1,
    )
    assert.equal(await auth.login('other', 'new-password-123'), null)
    connection.sqlite.exec('DROP TRIGGER reject_recovery')
    await auth.recoverAdministrator('other', 'new-password-123')
    assert.equal(auth.isAuthenticated(token), false)
    const recovered = await auth.login('other', 'new-password-123')
    assert.equal(auth.getSession(recovered)?.mustChangePassword, true)
    auth.setActive(id, false)
    await auth.recoverAdministrator('other', 'next-password-123')
    assert.ok(await auth.login('other', 'next-password-123'))
    await assert.rejects(
      auth.recoverAdministrator('unknown', 'next-password-123'),
    )
    await assert.rejects(auth.recoverAdministrator('other', 'short'))
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
}, 30000)

test('лимиты входа и смены пароля независимы и обновляются по времени', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-auth-limits-'))
  const connection = openDatabase(join(directory, 'db.sqlite'))
  let time = 1700000000000
  try {
    applyMigrations(connection.db)
    const auth = createAuthService(connection.db, () => time)
    await auth.createAdministrator('admin', 'test-password-123')
    const id = auth.listUsers()[0].id
    for (let i = 0; i < 5; i++)
      await assert.rejects(
        auth.changePassword(id, 'wrong', 'new-test-password'),
      )
    await assert.rejects(
      auth.changePassword(id, 'test-password-123', 'new-test-password'),
      /Rate limited/,
    )
    assert.ok(await auth.login('admin', 'test-password-123'))
    time += 15 * 60 * 1000
    await auth.changePassword(id, 'test-password-123', 'new-test-password')
    assert.ok(await auth.login('admin', 'new-test-password'))
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
}, 30000)

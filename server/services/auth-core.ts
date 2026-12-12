import { createHash, randomBytes } from 'node:crypto'
import { compare, hash } from 'bcryptjs'
import { and, eq, gt, lte } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { adminSessions, adminUsers } from '../db/schema.ts'

export class RateLimitError extends Error {}

const sessionDurationMs = 12 * 60 * 60 * 1000
const attemptWindowMs = 15 * 60 * 1000
const maxAttempts = 5
const dummyHash = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5v/4sNOXm7h..W.bVhUlqOe1/OVM.4K'

function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function createAuthService(
  db: BetterSQLite3Database,
  now: () => number = Date.now,
) {
  let attemptCount = 0
  let windowStarted = 0
  async function createAdministrator(
    username: string,
    password: string,
  ): Promise<void> {
    if (
      !/^[a-zA-Z0-9._-]{3,64}$/.test(username) ||
      Buffer.byteLength(password, 'utf8') < 12 ||
      Buffer.byteLength(password, 'utf8') > 72
    )
      throw new Error('Invalid credentials')
    const passwordHash = await hash(password, 12)
    db.insert(adminUsers).values({ id: 1, username, passwordHash }).run()
  }
  async function login(
    username: string,
    password: string,
  ): Promise<string | null> {
    const current = now()
    if (current - windowStarted >= attemptWindowMs || windowStarted === 0) {
      windowStarted = current
      attemptCount = 0
    }
    if (attemptCount >= maxAttempts) throw new RateLimitError('Rate limited')
    attemptCount += 1
    const user = db.select().from(adminUsers).where(eq(adminUsers.id, 1)).get()
    const valid = await compare(password, user?.passwordHash ?? dummyHash)
    if (!user || user.username !== username || !valid) return null
    attemptCount = 0
    const token = randomBytes(32).toString('base64url')
    db.delete(adminSessions).where(lte(adminSessions.expiresAt, current)).run()
    db.insert(adminSessions)
      .values({
        tokenHash: tokenHash(token),
        userId: user.id,
        expiresAt: current + sessionDurationMs,
      })
      .run()
    return token
  }
  function isAuthenticated(token: string | undefined): boolean {
    if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) return false
    return Boolean(
      db
        .select({ tokenHash: adminSessions.tokenHash })
        .from(adminSessions)
        .where(
          and(
            eq(adminSessions.tokenHash, tokenHash(token)),
            gt(adminSessions.expiresAt, now()),
          ),
        )
        .get(),
    )
  }
  function logout(token: string | undefined): void {
    if (token)
      db.delete(adminSessions)
        .where(eq(adminSessions.tokenHash, tokenHash(token)))
        .run()
  }
  return { createAdministrator, login, isAuthenticated, logout }
}
